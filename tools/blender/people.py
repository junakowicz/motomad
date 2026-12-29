# 1b. The same eight people again, this time as bodies of the MHR model: everybody's joints stay where step 1 put them
# (the riding pose, the helmets and every strap depend on them), only the flesh on the bones is new. Rewrites work/shapes.pkl
# in the form step 2 reads. Run with Blender: blender -b --python work/people.py
import sys,pickle,math,bpy,bmesh; sys.path.insert(0,'work'); from mhr import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A=pickle.load(open('work/shapes.pkl','rb')); OLD=A['mesh']
# who they are: weights of the first shapes of the model. 0 heavy, 1 woman's build, 20 big headed. mus: how much of the old model's muscles to put on
WHO=dict(m=dict(c0=-1.5,c1=-1.7),m_mus=dict(c0=-1.2,c1=-2.1,mus=1.),m_fat=dict(c0=.9,c1=-1.7),m_thin=dict(c0=-2.6,c1=-1.3),
         f=dict(c0=-1.6,c1=1.3,c20=-1.2),f_mus=dict(c0=-1.3,c1=.7,c20=-1.,mus=1.),f_fat=dict(c0=.75,c1=1.5,c20=-.6),f_thin=dict(c0=-2.4,c1=1.1,c20=-1.2))
FI=[(f'{f}_0{i}',f'{f}{i}') for f in('index','middle','ring','pinky','thumb') for i in(1,2,3)]
MAP=dict(upperarm='uparm',lowerarm='lowarm',hand='wrist',calf='lowleg',foot='foot',ball='ball',**dict(FI))
Gm=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]]) # Blender's axes to theirs
cm=lambda v:np.array([v[0],v[2],-v[1]])*100
back=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)/100
def gT(T): M=(Gm@np.asarray(T,'d')@Gm.T).copy(); M[:3,3]*=100; return M
SC=[PI[k] for k in('scale_spine_length','scale_neck_length','scale_shoulder_width','scale_uparms','scale_lowarms','scale_uplegs','scale_lowlegs','scale_foot_length','scale_ankle_height')]
UP=2.6 # their shoulder joint lies this much higher under the same skin
CARRY={'l_upleg':'pelvis','r_upleg':'pelvis','c_spine0':'pelvis','c_spine1':'spine_01','c_spine2':'spine_02','c_spine3':'spine_03','l_clavicle':'clavicle_l','r_clavicle':'clavicle_r','c_neck':'spine_03','c_head':'neck_01','c_head_null':'head','r_eye':'head','l_eye':'head'} # which bone of ours takes each joint of theirs along
for s in 'lr':
    for a,b in MAP.items(): CARRY[f'{s}_{b}']={'upperarm':'clavicle','lowerarm':'upperarm','hand':'lowerarm','calf':'thigh','foot':'calf','ball':'foot','index_01':'hand','middle_01':'hand','ring_01':'hand','pinky_01':'hand','thumb_01':'hand'}.get(a,a[:-1]+str(int(a[-1])-1) if '_0' in a else '')+'_'+s
TURN=[('root','pelvis',4.),('c_spine1','spine_01',2.),('c_spine2','spine_02',2.),('c_spine3','spine_03',4.),('c_neck','neck_01',3.),('c_head','head',8.)]+[(f'{s}_{j}',f'{b}_{s}',w) for s in 'lr' for j,b,w in (('clavicle','clavicle',3.),('uparm','upperarm',5.),('lowarm','lowerarm',5.),('wrist','hand',5.),('upleg','thigh',6.),('lowleg','calf',6.),('foot','foot',5.))]
BQ=fk(np.zeros(204))[1][0]; look=lambda j,v:qrot(BQ[JI[j]]*np.array([-1,-1,-1,1.]),np.array(v,'d')) # a direction of the plain figure, as that joint sees it
def fit(a):
    Jr=a['Jrest']; g={}
    for s in 'lr':
        for q,b in MAP.items(): g[f'{s}_{b}']=(*cm(Jr[f'{q}_{s}'][0]),{'ball':.5}.get(q,.25 if '_0' in q else 1))
        h=cm(Jr['thigh_'+s][0]); g[s+'_upleg']=(h[0]*.84,h[1],h[2],.5); u=g[s+'_uparm']; g[s+'_uparm']=(u[0]*.98,u[1]+UP,u[2],1.)
    g['c_head_null']=(*cm(Jr['head'][1]),1.)
    reg={PN[i]:6. for i in range(6,24)}; reg.update({PN[i]:2.5 for i in range(24,30)}); reg.update({PN[i]:2. for i in SC}); reg.update(scale_neck_length=1.2,scale_spine_length=1.2,root_rx=0,root_ry=0,root_rz=0)
    level=[('c_head',look('c_head',(0,0,1)),(0,.03,1),25.)]+[(s+'_ball',look(s+'_ball',(0,1,0)),(0,1,0),6.) for s in 'lr']
    par,_,e=solve(g,free=sorted([i for i in FREE if i not in(3,4,5)]+SC),reg=reg,face=level,it=60); T0,Q0,_,_=[x[0].copy() for x in fk(par)]; out=dict(rest=par); err=dict(rest=e.max())
    for pose in('ride','stand'):
        T=a['T'+pose]; G={}
        for j,b in CARRY.items(): G[j]=(*(gT(T[b])@np.r_[T0[JI[j]],1])[:3],.5 if j[2:-1] in('index','middle','ring','pinky','thumb') else {'ball':.5,'clavicle':.2,'c_spine1':.3,'c_spine2':.3}.get(j[2:] if j[0] in 'lr' else j,1))
        for s in 'lr': # hips go where the pelvis is; arms and legs end exactly where ours do
            for q,b in MAP.items():
                if '_0' not in q: p=cm(a['J'+pose][f'{q}_{s}'][0])+(gT(T['clavicle_'+s])[:3,:3]@np.array([0,UP,0]) if q=='upperarm' else 0); G[f'{s}_{b}']=(*p,.6 if q=='ball' else 1.5)
        rg={PN[i]:.8 for i in range(6,30)}; rg.update({PN[i]:0. for i in range(6)}); rg.update({PN[i]:.15 for i in range(68,122)}); st=par.copy()
        if pose=='ride': st[[PI['l_upleg_rz'],PI['r_upleg_rz']]]=-.9; st[[PI['l_knee_bend'],PI['r_knee_bend'],PI['l_elbow_bend'],PI['r_elbow_bend']]]=1.2
        turn=[(j,qrot(Q0[JI[j]]*np.array([-1,-1,-1,1.]),np.eye(3)[k]),gT(T[b])[:3,k],w) for j,b,w in TURN for k in range(3)]; best=None # and every joint turns as its bone does, so that the skin does not slide round the limb
        for tr in range(3):
            q=st.copy(); q[6:136]+=np.random.default_rng(tr).normal(0,.12*tr+1e-9,130)*np.isin(np.arange(6,136),FREE); r=solve(G,par0=q,reg=rg,face=turn,it=80)
            if best is None or r[1]<best[1]: best=r
        out[pose]=best[0]; err[pose]={k:round(float(v),1) for k,v in zip(G,best[2]) if k in('l_uparm','l_lowarm','l_wrist','l_lowleg','l_foot','c_head_null')}
    return out,err
class Lay: # a point of the new skin on the old one, in the pose both were modelled in
    def __init__(s,P,F): s.P=P; s.T=[t for f in F for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]; s.b=BVHTree.FromPolygons([Vector(p) for p in P.tolist()],s.T)
    def __call__(s,Q):
        I=np.empty((len(Q),3),int); B=np.empty((len(Q),3))
        for k,q in enumerate(Q):
            hit,_,f,_=s.b.find_nearest(Vector(q)); a,b,c=[s.P[i] for i in s.T[f]]; v0,v1,v2=b-a,c-a,np.array(hit)-a; d=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; m=d[0]*d[2]-d[1]**2 or 1e-12; v=(d[2]*d[3]-d[1]*d[4])/m; w=(d[0]*d[4]-d[1]*d[3])/m; I[k]=s.T[f]; B[k]=1-v-w,v,w
        return I,B
def carried(a,W,bones): # the riding skin stood up by our bones alone, as the game would do it
    M=np.stack([np.array(a['Tstand'][b])@np.linalg.inv(np.array(a['Tride'][b])) for b in bones]); A=np.einsum('nk,kij->nij',W/np.maximum(W.sum(1),1e-9)[:,None],M); return np.einsum('nij,nj->ni',A,np.c_[a['ride'].astype('d'),np.ones(len(W))])[:,:3]
def slide(S,F,X0,free,it=60): # Their skin twists along a limb and ours turns with one bone. So the standing skin is let slip over itself, without leaving its surface, to where ours would have it: straps and pads follow our bones
    T=[t for f in F for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]; tree=BVHTree.FromPolygons([Vector(p) for p in S.tolist()],T); E=np.array(sorted({(min(a,b),max(a,b)) for t in T for a,b in zip(t,t[1:]+t[:1])})); deg=np.maximum(np.bincount(E.ravel(),minlength=len(S)),1)[:,None]; X=S.copy(); N=np.zeros_like(X); ix=np.nonzero(free)[0]
    def on(P):
        for i in ix: h,n,_,_=tree.find_nearest(Vector(P[i])); X[i]=h; N[i]=n
    on(S)
    for k in range(it):
        t=X0-X; t-=N*np.einsum('ij,ij->i',N,t)[:,None]; l=np.linalg.norm(t,axis=1)[:,None]; t*=np.minimum(1,.02/np.maximum(l,1e-9)); t[~free]=0
        for _ in range(30): q=np.zeros_like(t); np.add.at(q,E[:,0],t[E[:,1]]); np.add.at(q,E[:,1],t[E[:,0]]); t=.4*t+.6*q/deg; t[~free]=0
        on(X+t*.6)
    return X
def quads(P,F,uv): # their triangles are quads cut in two: put them together again, or every seam and rib comes out in zigzag
    me=bpy.data.meshes.new('q'); me.from_pydata(P.tolist(),[],F); me.uv_layers.new(name='uv').data.foreach_set('uv',np.array([c for f in uv for u in f for c in u],'f')); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.join_triangles(bm,faces=bm.faces[:],cmp_uvs=True,angle_face_threshold=math.radians(60),angle_shape_threshold=math.radians(60)); l=bm.loops.layers.uv[0]
    return [tuple(q.vert.index for q in f.loops) for f in bm.faces],[[tuple(q[l].uv) for q in f.loops] for f in bm.faces]
if __name__=='__main__':
    assert len(OLD['W'])<14000,'run shapes.py first'
    L=lod(1); F=[tuple(int(i) for i in f) for f in L['faces']]; tc,tf=L['texcoords'],L['texcoord_faces']; new=dict(); keep={}
    for who,c in WHO.items():
        s=np.zeros(45); mus=c.pop('mus',0); [s.__setitem__(int(k[1:]),v) for k,v in c.items()]; par,err=fit(A[who]); keep[who]=(s,par); o=dict(A[who])
        for pose in('rest','ride','stand'): o[pose]=back(skin(1,par[pose],s)[0]).astype('f')
        if who in('m','f'): lay=Lay(A[who]['rest'].astype('d'),[f for f in OLD['faces'] if max(f)<13380]); I,B=lay(o['rest'].astype('d')); X=(I,B)
        if mus: # what training adds, carried over from the old figure
            av,(I,B)=A[who[0]],X
            for pose in('rest','ride','stand'): o[pose]=(o[pose]+mus*np.einsum('ni,nij->nj',B,(A[who][pose]-av[pose]).astype('d')[I])).astype('f')
        if who=='m': W=np.einsum('ni,nij->nj',B,OLD['W'][I]).astype('f')
        new[who]=o; print(who,err,flush=True)
    # boots are made to one size: from under the knee down everybody has the average man's calf, narrow enough to go into them
    M=new['m']['rest'].astype('d').copy(); b_=np.clip((.42-M[:,2])/.09,0,1)[:,None]; JR=A['m']['Jrest']
    for sd,m in(('l',M[:,0]>0),('r',M[:,0]<0)): a_,z_=[np.array(q,'d') for q in JR['calf_'+sd][:2]]; d=(z_-a_)/np.linalg.norm(z_-a_); c_=a_+np.outer((M-a_)@d,d); R_=M-c_; l=np.linalg.norm(R_,axis=1); s_=np.clip((.37-M[:,2])/.05,0,1); k_=np.where(l>.055,(.055+(l-.055)*.45)/np.maximum(l,1e-6),1.); M=np.where(m[:,None],c_+R_*(1+(k_-1)*s_)[:,None],M)
    for who in WHO:
        o=new[who]; Q=np.zeros_like(M)
        for sd,m in(('l',M[:,0]>0),('r',M[:,0]<=0)): a_,z_=[np.array(q,'d') for q in JR['calf_'+sd][:2]]; a2,z2=[np.array(q,'d') for q in A[who]['Jrest']['calf_'+sd][:2]]; d=(z_-a_)/np.linalg.norm(z_-a_); q=M-a_; Q[m]=(a2+q+np.outer(q@d,d)*(np.linalg.norm(z2-a2)/np.linalg.norm(z_-a_)-1))[m]
        for pose in('rest','ride','stand'):
            P=Q.copy()
            if pose!='rest':
                for sd,m in(('l',M[:,0]>0),('r',M[:,0]<=0)): X=np.array(A[who]['T'+pose]['calf_'+sd]); P[m]=(Q@X[:3,:3].T+X[:3,3])[m]
            o[pose]=(o[pose]*(1-b_)+P*b_).astype('f')
    hand=sum(W[:,i] for i,b in enumerate(OLD['bones']) if b[:-2] in('hand','foot','ball') or b=='head' or b.split('_')[0] in('index','middle','ring','pinky','thumb')); z=new['m']['rest'][:,2]; free=(hand<.5)&(z<1.56)&(z>.36)
    for who in 'mf':
        X0=carried(new[who],W.astype('d'),OLD['bones']); S=new[who]['stand'].astype('d'); X=slide(S,F,X0,free); f=lambda P:round(float(np.linalg.norm(P-X0,axis=1)[free].mean())*1000,1); print(who,'stand, mm from where the bones take it: was',f(S),'is',f(X)); new[who]['stand']=X.astype('f')
    Q,U=quads(new['m']['rest'],F,[[tuple(float(x) for x in tc[i]) for i in t] for t in tf]); print('faces',len(F),'->',len(Q),'quads',sum(len(q)==4 for q in Q))
    # the neck ends inside every helmet, in one level rim: drawn up to there, a woman's further than a man's
    plain=new['m']['rest'].copy(); hd,z=W[:,OLD['bones'].index('head')],plain[:,2]; off=(hd>.5)|(z>1.545)|(z<.27); edge=np.zeros(len(W),bool)
    for f in Q:
        if any(off[i] for i in f): edge[[i for i in f if not off[i]]]=True
    for who in WHO:
        J=[np.array(q,'d') for q in A[who]['Jrest']['neck_01'][:2]]; up=(J[1]-J[0])/np.linalg.norm(J[1]-J[0]); q=new[who]['rest']-J[0]; h=q@up; r=q-np.outer(h,up); az=np.arctan2(r[:,0],-r[:,1]); rim=edge&(h>-.02)&(np.linalg.norm(r,axis=1)<.12)&(np.abs(q[:,0])<.1)&(z>1.3)
        C=lambda a:np.c_[np.ones_like(a),np.cos(a),np.sin(a)]; k=np.linalg.lstsq(C(az[rim]),h[rim],rcond=None)[0]; now=C(az)@k; want=(.071 if who[0]=='f' else .053)+.009*np.cos(az); t=np.clip((h+.03)/(now+.03),0,1); by=np.where(z>1.3,(want-now)*t*t*(3-2*t),0.); by[rim]=(want-h)[rim]; by[np.linalg.norm(r,axis=1)>.16]=0
        for pose in('rest','ride','stand'): X=np.eye(4) if pose=='rest' else np.array(A[who]['T'+pose]['neck_01']); u=up if pose=='rest' else X[:3,:3]@up; new[who][pose]=(new[who][pose]+by[:,None]*u).astype('f')
        print(who,'neck rim',int(rim.sum()),'corners, was',np.round(h[rim].min()*1000),'to',np.round(h[rim].max()*1000),'mm, moved',np.round(by[rim].min()*1000),'to',np.round(by[rim].max()*1000))
    new['mesh']=dict(bones=OLD['bones'],off=off,plain=plain,W=W,faces=Q,uv=U)
    pickle.dump(new,open('work/shapes.pkl','wb')); pickle.dump(keep,open('work/people.pkl','wb')); print('done',len(W),'corners')
