# 2. Dress them: close-fitting leathers over every body, creased once by a cloth simulation.
import bpy,sys,time,pickle,bmesh; sys.path.insert(0,'work'); from view import sheet
import numpy as np
A=pickle.load(open('work/shapes.pkl','rb')); ME=A['mesh']; W=ME['W']; bones=ME['bones']; bi={n:i for i,n in enumerate(bones)}; X0=A['m']['rest']; n=len(X0)
s=lambda f: sum((W[:,bi[b]] for b in bones if f(b)),np.zeros(n,'f'))
head=s(lambda b:b=='head'); hand=s(lambda b:b[:-2]=='hand' or b.split('_')[0] in('index','middle','ring','pinky','thumb')); z=X0[:,2]
kill=ME['off']; masks=dict(suit=~kill&(hand<.6),glove=(hand>.25)&~kill)
def topo(mask): # biggest island only: eyes and lashes are loose
    F=[f for f in ME['faces'] if all(mask[i] for i in f)]; par=list(range(n))
    def find(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    for f in F:
        for k in f[1:]: par[find(k)]=find(f[0])
    used=sorted({i for f in F for i in f}); r={}
    for i in used: r.setdefault(find(i),[]).append(i)
    big=max(len(v) for v in r.values()); keep=sorted(i for v in r.values() if len(v)>=big*.5 for i in v); ks=set(keep); U=[u for f,u in zip(ME['faces'],ME['uv']) if all(mask[i] for i in f) and f[0] in ks]; F=[f for f in F if f[0] in ks]
    return np.array(keep),F,U
def edges(F,ix):
    m={v:k for k,v in enumerate(ix)}; F=[tuple(m[i] for i in f) for f in F]; E={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): k=(min(a,b),max(a,b)); E[k]=E.get(k,0)+1
    ed=np.array(list(E)); bd=np.zeros(len(ix),bool)
    for k,c in E.items():
        if c==1: bd[list(k)]=True
    T=np.array([t for f in F for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]); return F,ed,bd,T
def smooth(P,ed,bd,k,w,back=-.62):
    deg=np.bincount(ed.ravel(),minlength=len(P))[:,None]; w=np.where(bd,0,w)[:,None]
    for _ in range(k):
        for lam in(.6,back):
            Q=np.zeros_like(P); np.add.at(Q,ed[:,0],P[ed[:,1]]); np.add.at(Q,ed[:,1],P[ed[:,0]]); P=P+(Q/deg-P)*lam*w
    return P
def normals(P,T):
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P)
    for k in range(3): np.add.at(N,T[:,k],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
R=dict(mesh=dict(bones=bones)); 
for part,mask in masks.items():
    ix,F0,U0=topo(mask); F,ed,bd,T=edges(F0,ix); r=X0[ix]; x=np.abs(r[:,0]); zz=r[:,2]
    out=dict(ix=ix,F=F,uv=U0,T=T,rest=r,W=W[ix],shapes={})
    # a hide lies over what is small: chest front, navel, groin and the cleft behind get more of it
    front=np.clip((.24-x)/.05,0,1)*np.clip((zz-.74)/.06,0,1)*np.clip((1.40-zz)/.06,0,1); cleft=np.clip((.07-x)/.03,0,1)*np.clip((1.0-zz)/.05,0,1)*np.clip((zz-.70)/.05,0,1)
    thick=.0055-.0035*np.clip((zz-1.40)/.05,0,1)*(x<.12) if part=='suit' else np.full(len(ix),.0032)
    for name in A:
        if name=='mesh': continue
        for tag in('ride','stand'):
            P=A[name][tag][ix].astype('d'); P=smooth(P,ed,bd,2,np.full(len(P),.7))
            if part=='suit': P=smooth(P,ed,bd,{'m':5,'m_mus':5,'m_thin':5,'m_fat':14}.get(name,14),front,-.62 if name in('m','m_mus','m_thin') else -.38); P=smooth(P,ed,bd,26,cleft,-.12)
            P=P+normals(P,T)*thick[:,None]; P=smooth(P,ed,bd,2,np.full(len(P),.5)); out['shapes'][name,tag]=P.astype('f')
    R[part]=out; print(part,len(ix),'verts',len(T),'tris')
pickle.dump(R,open('work/suit.pkl','wb'))
bpy.ops.wm.read_homefile(use_empty=True)
def mk(name,P,F,part=None):
    me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],F); me.update();
    if part: me.uv_layers.new(name='uv').data.foreach_set('uv',np.array([c for f in part['uv'] for u in f for c in u],'f'))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if part:
        a=me.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',part['rest'].ravel()); a=me.attributes.new('id','FLOAT_VECTOR','POINT')
        for j,b in enumerate(bones):
            w=part['W'][:,j]; k=np.nonzero(w>1e-4)[0]
            if len(k):
                g=o.vertex_groups.new(name=b)
                for i in k: g.add([int(i)],float(w[i]),'REPLACE')
    return o
su=R['suit']; body=mk('body',A['m']['ride'],[f for f in ME['faces']]); suit=mk('suit',su['shapes']['m','ride'],su['F'],su); glove=mk('glove',R['glove']['shapes']['m','ride'],R['glove']['F'],R['glove'])
for q in(suit,glove,body): q.data.polygons.foreach_set('use_smooth',np.ones(len(q.data.polygons),bool))
hi=suit.copy(); hi.data=suit.data.copy(); hi.name='hi'; bpy.context.collection.objects.link(hi); bpy.context.view_layer.objects.active=hi
m=hi.modifiers.new('s','SUBSURF'); m.levels=1; bpy.ops.object.modifier_apply(modifier='s')
bm=bmesh.new(); bm.from_mesh(hi.data); bnd=[v.index for v in bm.verts if v.is_boundary]; bm.free(); pg=hi.vertex_groups.new(name='pin'); pg.add(bnd,1.0,'REPLACE')
# the simulated hide lies on the body as it was before the leathers were cut
body.modifiers.new('c','COLLISION'); body.collision.thickness_outer=.002; body.collision.cloth_friction=12
c=hi.modifiers.new('cl','CLOTH'); cs=c.settings; cs.quality=5; cs.mass=.5; cs.tension_stiffness=45; cs.compression_stiffness=30; cs.shear_stiffness=25; cs.bending_stiffness=5; cs.tension_damping=20; cs.compression_damping=20; cs.shear_damping=15; cs.bending_damping=2; cs.shrink_min=-.028; cs.vertex_group_mass='pin'
c.collision_settings.distance_min=.002; c.collision_settings.collision_quality=2; c.collision_settings.use_self_collision=False
sc=bpy.context.scene; sc.gravity=(0,0,-5); c.point_cache.frame_end=60; t=time.time()
for f in range(1,25): sc.frame_set(f)
bpy.ops.object.modifier_apply(modifier='cl'); print('cloth',round(time.time()-t,1),'s',len(hi.data.vertices))
def co(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
nl=len(suit.data.vertices); dv=(co(hi)[:nl]-co(suit)); print('creases max/mean mm',round(float(np.linalg.norm(dv,axis=1).max())*1000,1),round(float(np.linalg.norm(dv,axis=1).mean())*1000,1))
# keep a crease to what leather this thick does: 6 mm up, 3 down
act=bpy.context.view_layer.objects; ref=suit.copy(); ref.data=suit.data.copy(); bpy.context.collection.objects.link(ref); act.active=ref; m=ref.modifiers.new('s','SUBSURF'); m.levels=1; bpy.ops.object.modifier_apply(modifier='s')
Pr=co(ref); Ph=co(hi); Nr=np.empty(len(Pr)*3,'f'); ref.data.vertices.foreach_get('normal',Nr); Nr=Nr.reshape(-1,3); d=np.einsum('ij,ij->i',Ph-Pr,Nr); d=d-np.median(d); eh=np.empty(len(ref.data.edges)*2,'i'); ref.data.edges.foreach_get('vertices',eh); eh=eh.reshape(-1,2); dg=np.maximum(np.bincount(eh.ravel(),minlength=len(d)),1)
for _ in range(10): q_=np.bincount(eh[:,0],d[eh[:,1]],len(d))+np.bincount(eh[:,1],d[eh[:,0]],len(d)); d=.5*d+.5*q_/dg # a fine mesh buckles into scales; leather folds wider than that
d=d*1.5; up=6e-3*np.tanh(d/6e-3); dn=3e-3*np.tanh(d/3e-3); d=np.where(d>0,up,dn); hi.data.vertices.foreach_set('co',(Pr+Nr*d[:,None]).astype('f').ravel()); hi.data.update(); bpy.data.objects.remove(ref)
for q in(body,suit): q.hide_render=True
hi.color=(.35,.33,.3,1); glove.color=(.1,.1,.1,1); sheet('work/dress_hi',views=((0,-4,.6),(4,0,0),(0,4,.8)),tgt=(0,0,.92),res=560,scale=1.25); hi.hide_render=True; suit.hide_render=False; suit.color=(.35,.33,.3,1); sheet('work/dress_low',views=((0,-4,.6),(4,0,0),(0,4,.8)),tgt=(0,0,.92),res=560,scale=1.25)
bpy.ops.wm.save_as_mainfile(filepath='work/suit.blend')
