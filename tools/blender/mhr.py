# The MHR body (Meta, Apache 2.0) in plain numpy: rig, shapes, pose correctives, and a solver that puts its joints where ours are.
import numpy as np
import os
D=os.environ.get('MHR','mhr')+'/' # rig.npz and lod1.npz of the release, unpacked
RIG=dict(np.load(D+'rig.npz',allow_pickle=False)); NM=[str(n) for n in RIG['joint_names']]; JI={n:i for i,n in enumerate(NM)}; PN=[str(n) for n in RIG['parameter_names']]; PI={n:i for i,n in enumerate(PN)}
PT=RIG['parameter_transform'].astype('d'); PAR=RIG['joint_parents']; OFF=RIG['joint_offsets'].astype('d'); PRE=RIG['joint_prerotations'].astype('d'); IB=RIG['inverse_bind_pose'].astype('d'); NJ=len(NM)
LODS={}
def lod(n,corr=False):
    k=(n,corr)
    if k not in LODS:
        z=np.load(D+'lod%d.npz'%n,allow_pickle=False); LODS[k]={q:z[q] for q in z.files if corr or q!='corrective_blendshapes'}
    return LODS[k]
def qmul(a,b):
    x1,y1,z1,w1=np.moveaxis(a,-1,0); x2,y2,z2,w2=np.moveaxis(b,-1,0)
    return np.stack([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2],-1)
def qrot(q,v): u=q[...,:3]; w=q[...,3:]; t=2*np.cross(u,v); return v+w*t+np.cross(u,t)
def euler(e):
    r,p,y=np.moveaxis(e*.5,-1,0); cr,sr,cp,sp,cy,sy=np.cos(r),np.sin(r),np.cos(p),np.sin(p),np.cos(y),np.sin(y)
    return np.stack([sr*cp*cy-cr*sp*sy,cr*sp*cy+sr*cp*sy,cr*cp*sy-sr*sp*cy,cr*cp*cy+sr*sp*sy],-1)
def fk(par): # par: (b, 204) -> t (b,127,3), q (b,127,4), s (b,127)
    par=np.atleast_2d(par); jp=(par@PT[:,:par.shape[1]].T).reshape(len(par),NJ,7); lt=jp[...,:3]+OFF; lq=qmul(np.broadcast_to(PRE,lt.shape[:2]+(4,)),euler(jp[...,3:6])); ls=2.0**jp[...,6]
    T=np.empty_like(lt); Q=np.empty_like(lq); Sc=np.empty_like(ls)
    for j in range(NJ):
        p=PAR[j]
        if p<0: T[:,j],Q[:,j],Sc[:,j]=lt[:,j],lq[:,j],ls[:,j]; continue
        T[:,j]=T[:,p]+Sc[:,p,None]*qrot(Q[:,p],lt[:,j]); Q[:,j]=qmul(Q[:,p],lq[:,j]); Sc[:,j]=Sc[:,p]*ls[:,j]
    return T,Q,Sc,jp
def act(jp): # how far each of the 3000 correctives is on
    r=jp[2:,3:6]; c,s=np.cos(r),np.sin(r); cx,cy,cz,sx,sy,sz=c[:,0],c[:,1],c[:,2],s[:,0],s[:,1],s[:,2]
    f=np.stack([cy*cz-1,cy*sz,-sy,-cx*sz+sx*sy*cz,cx*cz+sx*sy*sz-1,sx*cy],1).ravel(); W=np.zeros((3000,750)); i=RIG['0.sparse_indices']; W[i[0],i[1]]=RIG['0.sparse_weight']; return np.maximum(W@f,0)
def skin(n,par,shape,corr=True): # one person in one pose, cm, y up, z ahead
    L=lod(n,corr); P=L['base_shape'].astype('d')+np.tensordot(shape,L['shape_vectors'][:len(shape)].astype('d'),1); T,Q,Sc,jp=fk(par); T,Q,Sc,jp=T[0],Q[0],Sc[0],jp[0]
    if corr: a=act(jp).astype('f'); k=np.nonzero(a>1e-6)[0]; P=P+np.tensordot(a[k],L['corrective_blendshapes'][k],1)
    q=qmul(Q,IB[:,3:7]); s=Sc*IB[:,7]; t=T+Sc[:,None]*qrot(Q,IB[:,:3]); si,sw=L['skin_indices'],L['skin_weights'].astype('d'); O=np.zeros_like(P)
    for c in range(si.shape[1]):
        w=sw[:,c]; m=w>1e-5; j=si[m,c]; O[m]+=w[m,None]*(t[j]+s[j,None]*qrot(q[j],P[m]))
    return O,T,Q
FREE=[i for i in range(204) if not PN[i].endswith('_flexible') and not PN[i].startswith('scale')]
def solve(goal,par0=None,free=None,reg=None,face=(),it=40): # goal: {joint: (x,y,z cm, weight)}; face: [(joint, local axis, world direction, weight)]
    par=np.zeros(204) if par0 is None else par0.copy(); base=par.copy(); free=FREE if free is None else free; js=[JI[k] for k in goal]; G=np.array([v[:3] for v in goal.values()],'d'); Wt=np.array([v[3] for v in goal.values()],'d')[:,None]; R=np.array([(reg or {}).get(PN[i],.6 if i>5 else 0) for i in free]); lam=1.
    lim={int(i):(a,b) for i,a,b in zip(RIG['limit_parameter_index'],RIG['limit_min'],RIG['limit_max'])}
    def res(P):
        T,Q,_,_=fk(P); r=[((T[:,js]-G)*Wt).reshape(len(P),-1)]
        for j,ax,di,w in face: r.append((qrot(Q[:,JI[j]],np.asarray(ax,'d')*np.ones((len(P),3)))-np.asarray(di,'d'))*w)
        r.append((P[:,free]-base[free])*R); r.append(np.stack([np.clip(P[:,i]-lim[i][1],0,None)*30+np.clip(lim[i][0]-P[:,i],0,None)*30 for i in free if i in lim],1)); return np.concatenate(r,1)
    e=res(par[None])[0]; c=e@e
    for k in range(it):
        B=np.repeat(par[None],len(free)+1,0); h=1e-4
        for a,i in enumerate(free): B[a+1,i]+=h
        E=res(B); J=((E[1:]-E[0])/h).T; A=J.T@J; g=J.T@E[0]
        for _ in range(8):
            d=np.linalg.solve(A+lam*np.diag(np.diag(A)+1e-6),-g); p=par.copy(); p[free]+=d; n=res(p[None])[0]
            if n@n<c: par,lam=p,max(lam*.3,1e-7); break
            lam*=4
        else: break
        was,c=c,n@n
        if was-c<1e-7*was: break
    T,_,_,_=fk(par); return par,c,np.linalg.norm(T[0][js]-G,axis=1)
