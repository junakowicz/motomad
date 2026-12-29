# The heroes on the bones of the game: hero.py's eight figures, muscles and all, put on the joints every rider already has, crouched
# on a bike and standing up, and then read off corner by corner onto the very skin the ordinary people wear (people.py).
# Run in the folder of step 1b, with shapes.py's own result kept as work/shapes0.pkl: blender -b --python hero/riders.py [-- m,f,...]
# writes work/heroes.pkl: for each who: rest, ride, stand (corners of that skin), Jrest, Jride, Jstand, and the fine surface under it
import bpy,sys,os,pickle,math; import numpy as np
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import hero,spec,muscles,outline
SHOULDER=dict(m=.155,f=.137) # how far out the shoulder joint sits, metres at rest: the one joint of theirs that moves
IN=dict(m=.022,f=0.) # how much closer in the elbows hang when they stand
def rot(a,b): return np.array(V(a).rotation_difference(V(b)).to_matrix())
nrm=lambda v:v/max(np.linalg.norm(v),1e-12)
KID=dict(pelvis='spine_01',spine_01='spine_02',spine_02='spine_03',spine_03='neck_01',neck_01='head',clavicle='upperarm',upperarm='lowerarm',lowerarm='hand',thigh='calf',calf='foot',foot='ball')
def kid(b): s=b[-2:] if b[-2:] in('_l','_r') else ''; k=KID.get(b[:-2] if s else b); return k and k+s
def aff(R,a,b): X=np.eye(4); X[:3,:3]=R; X[:3,3]=b-R@a; return X
def linear(P,W,X): return np.einsum('nij,nj->ni',np.einsum('nk,kij->nij',W,X)[:,:3],np.c_[P,np.ones(len(P))])
def dual(P,W,X): # the kind of skinning that keeps a joint's volume
    q=np.array([list(M(x[:3,:3].tolist()).to_quaternion()) for x in X]); t=X[:,:3,3]; q*=np.where(q@q[0]<0,-1,1)[:,None]
    mul=lambda a,b:np.stack([a[...,0]*b[...,0]-a[...,1]*b[...,1]-a[...,2]*b[...,2]-a[...,3]*b[...,3],a[...,0]*b[...,1]+a[...,1]*b[...,0]+a[...,2]*b[...,3]-a[...,3]*b[...,2],a[...,0]*b[...,2]-a[...,1]*b[...,3]+a[...,2]*b[...,0]+a[...,3]*b[...,1],a[...,0]*b[...,3]+a[...,1]*b[...,2]-a[...,2]*b[...,1]+a[...,3]*b[...,0]],-1)
    d=.5*mul(np.c_[np.zeros(len(t)),t],q); top=W.argmax(1); sg=np.sign(np.einsum('kj,nj->nk',q,q[top])); sg[sg==0]=1; w=W*sg; r=w@q; e=w@d; l=np.linalg.norm(r,axis=1)[:,None]; r/=l; e/=l; c=r*np.array([1,-1,-1,-1]); p=mul(mul(r,np.c_[np.zeros(len(P)),P]),c)[:,1:]; return p+2*mul(e,c)[:,1:]
class Fine: # the smooth surface over a coarse one, and what the muscles add to it, as each corner of it sees that
    def __init__(s,o):
        s.o=o; m=o.modifiers.new('s','SUBSURF'); m.levels=2; o.data.materials.clear(); s.n=len(o.data.vertices); s.has={}
    def keep(s,**k): # numbers of the coarse corners to be read on the fine ones as well
        for n,v in k.items(): a=s.o.data.attributes.new(n,'FLOAT','POINT'); a.data.foreach_set('value',v.astype('f')); s.has[n]=None
    def normals(s,P): s.o.data.vertices.foreach_set('co',P.astype('f').ravel()); s.o.data.update(); N=np.empty(s.n*3,'f'); s.o.data.vertices.foreach_get('normal',N); return N.reshape(-1,3).astype('d')
    def edges(s): E=np.empty(len(s.o.data.edges)*2,'i'); s.o.data.edges.foreach_get('vertices',E); return E.reshape(-1,2)
    def __call__(s,P):
        s.o.data.vertices.foreach_set('co',P.astype('f').ravel()); s.o.data.update(); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(s.o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n=len(me.vertices)
        Q=np.empty(n*3,'f'); me.vertices.foreach_get('co',Q); N=np.empty(n*3,'f'); me.vertices.foreach_get('normal',N)
        if not hasattr(s,'E'): E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); s.E=E.reshape(-1,2); s.F=[tuple(p.vertices) for p in me.polygons]; e=np.empty(n,'f'); me.attributes['eye'].data.foreach_get('value',e); s.eye=e
        for k,v in s.has.items():
            if v is None: e=np.empty(n,'f'); me.attributes[k].data.foreach_get('value',e); s.has[k]=e
        bpy.data.meshes.remove(me); return Q.reshape(-1,3).astype('d'),N.reshape(-1,3).astype('d')
if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; NAMES=(a[0] if a else 'm,m_mus,m_fat,m_thin,f,f_mus,f_fat,f_thin').split(',')
    A=pickle.load(open('work/shapes.pkl','rb')); O=pickle.load(open('work/shapes0.pkl','rb')); bones=O['mesh']['bones']; bi={b:i for i,b in enumerate(bones)}; out=dict(); from collections import defaultdict
    def place(who): # corners of the people's skin on the first model's, in the pose both were made in
        P=O[who]['rest'].astype('d'); T=[t for f in O['mesh']['faces'] for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]; return near(P,T,A[who]['rest'].astype('d'))
    def near(P,T,Q):
        b=BVHTree.FromPolygons([V(p) for p in P.tolist()],T); I=np.empty((len(Q),3),int); B=np.empty((len(Q),3))
        for k,q in enumerate(Q): h,_,f,_=b.find_nearest(V(q)); x,y,z=[P[i] for i in T[f]]; v0,v1,v2=y-x,z-x,np.array(h)-x; d=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; m=d[0]*d[2]-d[1]**2 or 1e-12; v=(d[2]*d[3]-d[1]*d[4])/m; w=(d[0]*d[4]-d[1]*d[3])/m; I[k]=T[f]; B[k]=1-v-w,v,w
        return I,B
    PL={w:place(w) for w in set(n[0] for n in NAMES)}
    for who in NAMES:
        bpy.ops.wm.read_homefile(use_empty=True); sx=who[0]; o,J=hero.make(who); R=hero.REST[who]; n=len(o.data.vertices); PT=np.empty(n*3,'f'); o.data.vertices.foreach_get('co',PT); PT=PT.reshape(-1,3).astype('d')
        W=np.zeros((n,len(bones))); W[:len(O['mesh']['W'])]=O['mesh']['W']; W[len(O['mesh']['W']):,bi['head']]=1; W/=np.maximum(W.sum(1),1e-9)[:,None]
        X=np.stack([R[b][2] for b in bones]); MM=np.einsum('nk,kij->nij',W,X); rest=np.einsum('nij,nj->ni',np.linalg.inv(MM),np.c_[PT,np.ones(n)])[:,:3]
        # muscles, in the T they were drawn for
        fine=Fine(o); P0,N0=fine(PT); P1=P0.copy(); N1=N0.copy(); chest=[]; D=muscles.lay(P1,N1,fine.E,fine.F,J,who,spec.WHO[who]['much'],chest)*(fine.eye<.5); print(who,'muscles up to mm',round(D.max()*1000,1))
        # his bones -> the game's, at rest
        G={b:[np.array(q,'d') for q in A[who]['Jrest'][b][:2]] for b in bones}; H={b:(R[b][0],R[b][1]) for b in bones}; top=lambda P:P[:,2].max()-P[:,2].min(); s=top(O[who]['rest'])/top(rest)
        for sd,k in(('l',1),('r',-1)): G['upperarm_'+sd][0]=G['upperarm_'+sd][0]+np.array([k*(SHOULDER[sx]*(1+(H['upperarm_l'][0][0]*s/(SHOULDER[sx])-1)*.6)-abs(G['upperarm_'+sd][0][0])),0,0])
        def ends(D_,b): k=kid(b); return D_[b][0],(D_[k][0] if k else D_[b][1])
        FIT=[]
        for b in bones:
            (a0,a1),(b0,b1)=ends(H,b),ends(G,b); u=nrm(a1-a0); k=np.linalg.norm(b1-b0)/np.linalg.norm(a1-a0) if kid(b) and b[:4]!='foot' else s
            if b in('pelvis','spine_01','spine_02','spine_03'): k=1/np.linalg.norm(H['neck_01'][0]-H['pelvis'][0])*np.linalg.norm(G['neck_01'][0]-G['pelvis'][0])
            FIT.append(aff(rot(u,nrm(b1-b0))@(s*np.eye(3)+(k-s)*np.outer(u,u)),a0,b0))
        long={}; slip={}; TX={}; base=linear(rest,W,np.stack(FIT)); res=dict(rest=base); JN=dict(rest={b:tuple(np.array(q) for q in G[b]) for b in bones})
        for pose in('ride','stand'):
            T=A[who]['T'+pose]; Jp={b:(np.array(A[who]['J'+pose][b][0],'d'),np.array(A[who]['J'+pose][b][1],'d')) for b in bones}; P=base.copy(); XX=[]
            for sd in 'lr': u='upperarm_'+sd; Jp[u]=((np.array(T['clavicle_'+sd])@np.r_[G[u][0],1])[:3],Jp[u][1])
            for b in bones:
                Q=np.array(T[b],'d')
                if b[:8]=='upperarm': # from where the shoulder is now to where the elbow always was
                    e0,e1=G[b][0],G['lowerarm'+b[-2:]][0]; f0,f1=Jp[b][0],Jp['lowerarm'+b[-2:]][0]; was=f1; f1=f1-np.array([np.sign(f1[0])*IN[sx]*(pose=='stand'),0,0]); u=nrm(e1-e0); k=np.linalg.norm(f1-f0)/np.linalg.norm(e1-e0)
                    if pose=='ride': long[b]=k
                    else: f1=f0+(f1-f0)*long[b]/k; slip[b[-2:]]=f1-was; k=long[b] # the game has one length for an arm: the one it has on the bike
                    P+=(W[:,bi[b]]*(k-1)*((base-e0)@u))[:,None]*u; Rr=rot(nrm(Q[:3,:3]@(e1-e0)),nrm(f1-f0))@Q[:3,:3]; Q=aff(Rr,e0,f0); print('  ',pose,b,'length x%.3f'%k,'joint',np.round(f0,3))
                elif b[-2:] in slip and b.split('_')[0] in('lowerarm','hand','index','middle','ring','pinky','thumb'): Q[:3,3]+=slip[b[-2:]]; Jp[b]=tuple(q+slip[b[-2:]] for q in Jp[b])
                XX.append(Q)
            XX=np.stack(XX); TX[pose]=dict(zip(bones,XX)); res[pose]=.5*linear(P,W,XX)+.5*dual(P,W,XX); JN[pose]=Jp
        if sx=='f': outline.fit(res,JN,TX,W,bones,fine,lambda Q,N:Q+N*(D*s)[:,None],who)
        if sx=='m': outline.slope(res,TX,W,bones,fine,lambda Q,N:Q+N*(D*s)[:,None],who)
        if sx=='f': Q,N=fine(res['stand']); D=outline.ironed(Q,N,D*s,fine.has)/s
        o_={'J'+k:v for k,v in JN.items()}; det={}
        
        for pose,P in res.items():
            Q,N=fine(P); [muscles.iron(Q,N,c) for c in chest]; det[pose]=Q+N*(D*s)[:,None]
        I,B=PL[sx]; P=np.einsum('ni,nij->nj',B,res['rest'][I]); TT=[t for f in fine.F for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]; I2,B2=near(det['rest'],TT,P)
        for pose in det: o_[pose]=np.einsum('ni,nij->nj',B2,det[pose][I2]).astype('f')
        o_['scale']=s; o_['Tride'],o_['Tstand']=TX['ride'],TX['stand']; o_['fine']={**{p:q.astype('f') for p,q in det.items()},'T':(P1+N1*D[:,None]).astype('f')}; o_['JT']={b:(tuple(q),tuple(r)) for b,(q,r) in J.items()}; o_['F']=fine.F; o_['lay']=(I2,B2.astype('f')); out[who]=o_; print(who,'scale %.3f'%s,'height %.3f'%top(det['rest']),flush=True)
    pickle.dump(out,open('work/heroes.pkl','wb')); print('done')
