# The riders' heads: the approved faces of hero.py's man and woman with their necks, small enough for a game, on the game's bones.
# Run after riders.py, in the same folder, with head-m.bin and head-f.bin of `hero.py -- x<m|f> <m|f> none` beside work/:
# blender -b --python hero/heads.py -- <out> [triangles]      writes heads.bin
# Every corner is kept twice, as it lies in the crouch the riders are modelled in and as it has to lie there to be right when they stand up.
# A neck is never as bent on a bike as in that crouch, so above the collar both are the standing one; at the collar each goes with the suit
import bpy,bmesh,sys,struct,json,pickle; import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
ARG=sys.argv[sys.argv.index('--')+1:]; OUT=ARG[0]; MOST=int(ARG[1]) if len(ARG)>1 else 2500; FAC=float(ARG[2]) if len(ARG)>2 else 1.
H=pickle.load(open('work/heroes.pkl','rb')); O=pickle.load(open('work/shapes0.pkl','rb')); bones=O['mesh']['bones']; bi={b:i for i,b in enumerate(bones)}; KEEP=['spine_03','neck_01','head','clavicle_l','clavicle_r','upperarm_l','upperarm_r']
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def raw(who): # hero.py's own dump of the head: x, up, forward; eyes; lips, ears, scalp
    b=open('head-%s.bin'%who,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); o=4+n; k=h['n']; f=lambda c:np.frombuffer(b,'<f4',k*c,o_[0]).reshape(k,c); o_=[o]; P=f(3); o_[0]+=k*12; e=f(1)[:,0]; o_[0]+=k*4; m=f(3); return np.stack([P[:,0],-P[:,2],P[:,1]],1),e,m
def bary(P,T,Q):
    t=BVHTree.FromPolygons([V(p) for p in P.tolist()],T.tolist()); I=np.empty((len(Q),3),int); B=np.empty((len(Q),3))
    for k,q in enumerate(Q): h,_,f,_=t.find_nearest(V(q)); x,y,z=[P[i] for i in T[f]]; v0,v1,v2=y-x,z-x,np.array(h)-x; d=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; m=d[0]*d[2]-d[1]**2 or 1e-12; v=(d[2]*d[3]-d[1]*d[4])/m; w=(d[0]*d[4]-d[1]*d[3])/m; I[k]=T[f]; B[k]=1-v-w,v,w
    return I,B
blob=b''; people={}
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return o
for who in 'mf':
    h=H[who]; fine=h['fine']; st=fine['stand'].astype('d'); rd=fine['ride'].astype('d'); F=np.array(h['F']); s=h['scale']; J={p:{b:np.array(h['J'+p][b][0],'d') for b in KEEP} for p in('ride','stand')}; nk,hd=J['stand']['neck_01'],J['stand']['head']; ax=(hd-nk)/np.linalg.norm(hd-nk)
    # which of the fine corners are what
    RP,re,rm=raw(who); kd=KDTree(len(RP)); [kd.insert(V(p),i) for i,p in enumerate(RP.tolist())]; kd.balance(); n0=len(st); t=(st-nk)@ax; r=np.linalg.norm(st-nk-np.outer(t,ax),axis=1); near=np.where((t>-.045)&(np.abs(st[:,0])<.125)&(r<.2))[0]
    eye=np.zeros(n0); mk=np.zeros((n0,3)); far=0
    for i in near: _,j,d=kd.find(V(fine['T'][i])); eye[i]=re[j]; mk[i]=rm[j]; far=max(far,d)
    W=np.zeros((n0,len(bones))); cw=O['mesh']['W']; W[:len(cw)]=cw # those of the coarse corners; the ones between them are found below
    ok=np.zeros(n0,bool); ok[near]=True; ok&=(t>-.036)&((r<.112)|(t>.06)); skin=F[ok[F].all(1)&(eye[F]<.5).all(1)]
    # what nobody can see: the inside of the mouth, the backs of the lids
    all_=F[ok[F].all(1)]; tri=np.concatenate([all_[:,[0,1,2]],all_[:,[0,2,3]]]); tree=BVHTree.FromPolygons([V(p) for p in st.tolist()],tri.tolist()); rng=np.random.default_rng(3); D=rng.normal(size=(40,3)); D/=np.linalg.norm(D,axis=1)[:,None]; c=st[skin].mean(1); fn=np.cross(st[skin[:,2]]-st[skin[:,0]],st[skin[:,3]]-st[skin[:,1]]); fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-12)[:,None]; seen=np.zeros(len(skin),bool)
    for k in range(len(skin)):
        free=0
        for d in D:
            if d@fn[k]<.08: continue
            if tree.ray_cast(V(c[k]+fn[k]*2e-4),V(d),.35)[0] is None: free+=1
            if free>3: seen[k]=True; break
    skin=skin[seen]; use=np.unique(skin); m=-np.ones(n0,int); m[use]=np.arange(len(use)); Q=st[use]; TT=np.concatenate([skin[:,[0,1,2]],skin[:,[0,2,3]]]); print(who,'nearest mark',round(far*1000,2),'mm; skin',len(use),'corners',len(TT),'triangles')
    # thin it out: the face keeps its corners, the crown and the nape do not need them
    me=bpy.data.meshes.new('h'); me.from_pydata(Q.tolist(),[],m[skin].tolist()); me.validate(); o=bpy.data.objects.new('h',me); bpy.context.collection.objects.link(o); ec=st[near][eye[near]>.5].mean(0); q=Q-ec
    face=ss(.0,.03,-(Q[:,1]-hd[1]))*ss(-.135*s,-.105*s,q[:,2])*ss(.062,.035,q[:,2]); fea=np.maximum.reduce([np.exp(-((np.abs(q[:,0])-.031*s)/.024)**2-(q[:,2]/.017)**2),np.exp(-(q[:,0]/.03)**2-((q[:,2]+.075*s)/.019)**2),np.exp(-(q[:,0]/.021)**2-((q[:,2]+.04*s)/.021)**2)])*ss(.0,.03,-(Q[:,1]-hd[1])); ear=mk[use][:,1]; keep=np.clip(.10+.35*face+.75*fea+.12*ear,0,1)
    vg=o.vertex_groups.new(name='less'); [vg.add([i],float(max(.06,1-.94*k)),'REPLACE') for i,k in enumerate(keep)]; d=o.modifiers.new('d','DECIMATE'); d.vertex_group='less'; d.vertex_group_factor=FAC; d.use_symmetry=True; d.symmetry_axis='X'
    x0,x1=0.,.2 # the weights hold it back: look for the ratio that comes out right
    for _ in range(9):
        d.ratio=(x0+x1)/2; lo=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); lo.calc_loop_triangles(); c_=len(lo.loop_triangles)
        if abs(c_-MOST)<40: break
        x0,x1=(x0,d.ratio) if c_>MOST else (d.ratio,x1)
    print('  ratio',d.ratio,c_)
    P=np.array([v.co for v in lo.vertices]); T=np.array([x.vertices[:] for x in lo.loop_triangles]); print('  thinned to',len(P),'corners',len(T),'triangles')
    I,B=bary(st,TT,P); at=lambda a:np.einsum('ni,nij->nj',B,a[I]); S=at(st); R=at(rd); M=at(mk)
    full=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); fnn=np.cross(st[full[:,1]]-st[full[:,0]],st[full[:,2]]-st[full[:,0]]); N=np.zeros_like(st); [np.add.at(N,full[:,k],fnn) for k in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]; NS=at(N); NS/=np.linalg.norm(NS,axis=1)[:,None]
    # whose bones: read off the coarse skin
    CF=O['mesh']['faces']; cn=len(cw); cs=st[:cn]; CT=np.array([t_ for f in CF if max(f)<cn and all(ok[i] or r[i]<.2 and t[i]>-.06 for i in f) and max(eye[i] for i in f)<.5 for t_ in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]); I2,B2=bary(cs,CT,S); w=np.einsum('ni,nij->nj',B2,cw[I2]); w=np.stack([w[:,bi[b]] for b in KEEP],1); 
    tt=(S-nk)@ax; L=(hd-nk)@ax; k=ss(L*.35,L*1.02,tt); w=w*(1-k)[:,None]; w[:,2]+=k; w/=w.sum(1)[:,None] # the skull is one piece
    top=np.argsort(-w,1)[:,:4]; q4=np.take_along_axis(w,top,1); q4/=q4.sum(1)[:,None]; w=np.zeros_like(w); np.put_along_axis(w,top,q4,1)
    # what the bones do between the crouch and standing; the skull stays level in both
    X=[]
    for b in KEEP:
        a=np.array(h['Tstand'][b])@np.linalg.inv(np.array(h['Tride'][b]))
        if b=='head': a=np.eye(4)
        a=a.copy(); a[:3,3]=J['stand'][b]-a[:3,:3]@J['ride'][b]; X.append(a)
    MM=np.einsum('nk,kij->nij',w,np.stack(X)); inv=np.linalg.inv(MM); up=np.einsum('nij,nj->ni',inv,np.c_[S,np.ones(len(S))])[:,:3]; NB=np.einsum('nji,nj->ni',MM[:,:3,:3],NS); NB/=np.linalg.norm(NB,axis=1)[:,None]
    k=ss(.012,.05,tt)[:,None]; ride=R*(1-k)+up*k; print('  neck length mm',round(L*1000),'ride and standing differ mm',np.round(np.linalg.norm(ride-up,axis=1).max()*1000,1),'at the collar')
    # the eyes: a white, an iris and a pupil, each with an edge of its own
    EP=[];EN=[];EK=[];ET=[]; ed=near[eye[near]>.5]
    for sg in(1,-1):
        E=st[ed[st[ed][:,0]*sg>0]]; lo_,hi=E.min(0),E.max(0); c=(lo_+hi)/2; rr=(hi-lo_)[2]/2; b0=len(EP); front=c[1]-lo_[1]; print('  eye',np.round(c,4),'radius',round(rr*1000,1),'depth',round(front*1000,1)); SEG=12; ring=[(0.,3),(.22,3),(.22,2),(.5,2),(.5,1),(1.15,1)] # angle from straight ahead, what it is
        for a,kd_ in ring:
            for g in range(SEG if a else 1): an=2*np.pi*g/SEG; d=np.array([np.sin(a)*np.cos(an),-np.cos(a),np.sin(a)*np.sin(an)]); EP.append(c+d*np.array([rr,front,rr])); EN.append(d); EK.append(kd_)
        for g in range(SEG):
            j=(g+1)%SEG; ET.append((b0,b0+1+g,b0+1+j)) # pupil
            for z in(1,3): a=b0+1+SEG*z+g; b=b0+1+SEG*z+j; e=a+SEG; f_=b+SEG; ET+= [(a,e,b),(b,e,f_)]
    EP=np.array(EP); EN=np.array(EN); ET=np.array(ET)+len(P); x=np.cross(EP[ET[:,1]-len(P)]-EP[ET[:,0]-len(P)],EP[ET[:,2]-len(P)]-EP[ET[:,0]-len(P)]); flip=(x*EN[ET[:,0]-len(P)]).sum(1)<0; ET[flip]=ET[flip][:,::-1]; eb=EP-J['stand']['head']+J['ride']['head']
    nn=len(P)+len(EP); g3=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); jh=J['ride']['head']; q16=lambda a:np.round(np.clip(g3(a-jh)/.3,-1,1)*32767).astype('<i2'); si=np.zeros((nn,4),'u1'); sw=np.zeros((nn,4),'u1'); si[:len(P)]=top; wq=np.floor(np.take_along_axis(w,top,1)*255).astype(int); wq[:,0]+=255-wq.sum(1); sw[:len(P)]=wq; si[len(P):,0]=2; sw[len(P):,0]=255
    kind=np.zeros((nn,4),'u1'); kind[:len(P),:3]=np.round(np.clip(M,0,1)*255); kind[len(P):,3]=EK
    allT=np.concatenate([T,ET]).astype('<u2'); eyeC=[0,(ec-J['stand']['head']+jh)[2],-(ec-J['stand']['head']+jh)[1]]
    people[who]=dict(n=nn,t=len(allT),pos=put(q16(np.r_[ride,eb])),up=put(q16(np.r_[up,eb])),nor=put(np.round(g3(np.r_[NB,EN])*127).astype('i1')),kind=put(kind),si=put(si),sw=put(sw),ix=put(allT),eye=[round(float(v),5) for v in eyeC],top=round(float(S[:,2].max()-J['stand']['head'][2]+jh[2]),5),head=[round(float(v),5) for v in g3(jh[None])[0]],neck=[round(float(v),5) for v in g3(J['ride']['neck_01'][None])[0]]); print('  ',nn,'corners',len(allT),'triangles')
hdr=json.dumps(dict(size=.3,bones=KEEP,people=people)).encode(); hdr+=b' '*((4-(len(hdr)+4)%4)%4); open(OUT,'wb').write(struct.pack('<I',len(hdr))+hdr+blob); print('heads.bin',len(hdr)+len(blob),'bytes')
