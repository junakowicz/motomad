# A second skin: the heroes' leathers, cut on the very corners the ordinary people's have (so that everything the game knows about a
# body holds for them too), 2.5 mm off the muscles, with panels drawn along them. Run after riders.py, in the same folder:
# blender -b --python hero/leather.py -- <out> [bake]      reads work/heroes.pkl, shapes.pkl, suit.pkl, pack.blend
# writes hero.bin, and with `bake` hero-m-n.webp, hero-f-n.webp (relief and shade), hero-m-m.webp, hero-f-m.webp (what is cut from what)
import bpy,sys,os,time,json,struct,pickle,math; import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import muscles
ARG=sys.argv[sys.argv.index('--')+1:]; OUT=ARG[0]; BAKE='bake' in ARG; RES=1024; T0=time.time(); THICK=.0025
A=pickle.load(open('work/shapes.pkl','rb')); H=pickle.load(open('work/heroes.pkl','rb')); R=pickle.load(open('work/suit.pkl','rb')); NAMES=list(H); bones=R['mesh']['bones']; bi={b:i for i,b in enumerate(bones)}
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def edges(F):
    E={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): k=(min(a,b),max(a,b)); E[k]=E.get(k,0)+1
    return np.array(list(E)),{i for k,c in E.items() if c==1 for i in k}
def smooth(P,ed,w,k,back=-.62):
    deg=np.maximum(np.bincount(ed.ravel(),minlength=len(P)),1)[:,None]
    for _ in range(k):
        for lam in(.6,back): Q=np.zeros_like(P); np.add.at(Q,ed[:,0],P[ed[:,1]]); np.add.at(Q,ed[:,1],P[ed[:,0]]); P=P+(Q/deg-P)*lam*w[:,None]
    return P
def normals(P,T):
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P); [np.add.at(N,T[:,k],fn) for k in range(3)]; return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
SU,GL=R['suit'],R['glove']; RIMS={}; [RIMS.__setitem__(k,RIMS.get(k,0)+1) for f in SU['F'] for a,b in zip(f,f[1:]+f[:1]) for k in [(min(a,b),max(a,b))]]; ED,BD=edges(SU['F']); BD=np.isin(np.arange(len(SU['ix'])),list(BD)); X0=SU['rest']; ax=np.abs(X0[:,0]); z0=X0[:,2]; W=SU['W']; hand=sum(W[:,bi[b]] for b in bones if b[:4]=='hand' or b.split('_')[0] in('index','middle','ring','pinky','thumb'))
STANDS=('m','f'); RIM=BD&(z0>1.3)&(ax<.1); LEVEL=.018; BASE=-.05 # the suit ends this far up the neck; from BASE on what was made for a longer neck is drawn together
def dress(who):
    h,a=H[who],A[who]; sx=who[0]; D={}; ix=SU['ix']
    # the suit ends low, in a plane square to the neck: its corners slide down over the hero's own neck, and take on what bones the skin there goes with
    J=[np.array(q,'d') for q in h['Jrest']['neck_01'][:2]]; up=(J[1]-J[0])/np.linalg.norm(J[1]-J[0]); q=h['rest'][ix].astype('d')-J[0]; t=q@up; r=q-np.outer(t,up); l=np.linalg.norm(r,axis=1); az=np.arctan2(r[:,0],-r[:,1]); C=lambda g:np.c_[np.ones_like(g),np.cos(g),np.sin(g),np.cos(2*g)]; k=np.linalg.lstsq(C(az[RIM]),t[RIM],rcond=None)[0]; now=C(az)@k
    near=(z0>1.25)&(l<.2)&(ax<.16); f=np.clip((t-BASE)/(now-BASE),0,1); down=np.where(near,(LEVEL-now)*f**1.5*np.clip((.17-l)/.05,0,1),0); down[RIM]=(LEVEL-t)[RIM]; t2=t+down; move=np.nonzero(down<-1e-4)[0]
    T3=np.array([t_ for f_ in h['F'] for t_ in ([(f_[0],f_[1],f_[2])]+([(f_[0],f_[2],f_[3])] if len(f_)>3 else []))])
    # where each of them comes to lie is found once, in the rest pose, and is then the same place on the skin in every other
    S0=h['fine']['rest'].astype('d'); tr0=BVHTree.FromPolygons([V(p_) for p_ in S0.tolist()],T3.tolist()); P0=h['rest'][ix].astype('d').copy(); mv=np.zeros(len(P0)); mv[move]=1; f_=ss(-.02,.004,t2)*mv
    def rays(P,o,u,tr,w): # onto the skin, square out from the middle of the neck
        for i in np.nonzero(w>0)[0]:
            c_=o+u*((P[i]-o)@u); d_=P[i]-c_; d_/=np.linalg.norm(d_)+1e-9; hit=tr.ray_cast(V(c_),V(d_),.16)[0]
            if hit is not None: P[i]=P[i]*(1-w[i])+np.array(hit)*w[i]
        return P
    P0[move]+=down[move,None]*up; P0=rays(P0,J[0],up,tr0,f_); inner=mv*(1-RIM)
    for _ in range(6): P0=smooth(P0,ED,inner*.6,1,0.); P0[move]=[np.array(tr0.find_nearest(V(P0[i]))[0]) for i in move]
    rim_=np.nonzero(RIM)[0]; P0[rim_]-=np.outer((P0[rim_]-J[0])@up-LEVEL,up); P0=rays(P0,J[0],up,tr0,RIM*1.); at0=[]
    for i in move: q_,_,g_,_=tr0.find_nearest(V(P0[i])); a_,b_,c_=S0[T3[g_]]; v0,v1,v2=b_-a_,c_-a_,np.array(q_)-a_; d_=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; q2=max(d_[0]*d_[2]-d_[1]**2,1e-14); v_=(d_[2]*d_[3]-d_[1]*d_[4])/q2; w_=(d_[0]*d_[4]-d_[1]*d_[3])/q2; at0.append((g_,1-v_-w_,v_,w_))
    gf=np.array([a_[0] for a_ in at0]); gb=np.array([a_[1:] for a_ in at0])
    calf=ss(0,1,(.385-z0)/.07); fist=ss(.05,.45,hand); cleft=np.clip((.075-ax)/.03,0,1)*np.clip((1.05-z0)/.05,0,1)*np.clip((z0-.70)/.05,0,1); tail=np.exp(-((ax/.05)**2+((z0-.99)/.05)**2))*(X0[:,1]>.03); groin=np.clip((.10-ax)/.04,0,1)*np.exp(-((z0-.86)/.06)**2)*(X0[:,1]<.02); breast=np.exp(-((ax/.045)**2+((z0-1.27)/.07)**2))*(X0[:,1]<0)*(sx=='f')
    T=SU['T']
    for pose in('rest','ride','stand'):
        P=h[pose][ix].astype('d'); O=a[pose][ix].astype('d'); K=np.eye(4) if pose=='rest' else np.array(h['T'+pose]['neck_01']); u=K[:3,:3]@up; o=(K@np.r_[J[0],1])[:3]
        if pose=='stand': # what is out of sight in the boot goes where the shin goes: the body it was made on stood with its feet wider apart, and the boot goes along with it
            o_=np.c_[a['ride'][ix].astype('d'),np.ones(len(ix))]; go=np.stack([np.array(h['Tstand'][b],'d')@np.linalg.inv(np.array(h['Tride'][b],'d')) for b in bones]); O=np.einsum('nk,kij,nj->ni',W.astype('d')/np.maximum(W.sum(1),1e-9)[:,None],go,o_)[:,:3]
        S_=h['fine'][pose].astype('d'); P=P.copy(); P[move]=np.einsum('ni,nij->nj',gb,S_[T3[gf]]); tr=BVHTree.FromPolygons([V(p_) for p_ in S_.tolist()],T3.tolist())
        tilt=((P-o)@u)[rim_]; print(who,pose,'rim off its plane mm',np.round((tilt.min()-LEVEL)*1000,1),np.round((tilt.max()-LEVEL)*1000,1)); P[rim_]-=np.outer(tilt-LEVEL,u); P=rays(P,o,u,tr,RIM*1.); P=smooth(P,ED,inner*.5,4,-.2); P=P*(1-calf[:,None])+O*calf[:,None]
        free=np.where(BD,0,1.); P=smooth(P,ED,free*.35,1); P=smooth(P,ED,free*np.maximum(cleft*.8,tail),14,-.1); P=smooth(P,ED,free*groin,12,-.2); P=smooth(P,ED,free*breast*.8,8,-.2) # hide lies over what is small, and spans the hollows
        if pose=='ride' and sx=='f': P=press(P,h,who)
        N_=normals(P,T); flat=RIM*1.; [flat:=np.maximum(flat,np.isin(np.arange(len(P)),ED[(flat[ED]>0).any(1)])*(1-q_)) for q_ in(.35,.7)]; N_-=np.outer(N_@u,u)*flat[:,None]; P=P+N_/np.maximum(np.linalg.norm(N_,axis=1),1e-9)[:,None]*THICK; P[rim_]=circle(P[rim_]-o,u)+o; P=P*(1-fist[:,None])+O_glove(a,pose,ix)*fist[:,None]; D[pose]=P
    from mathutils.kdtree import KDTree
    kd=KDTree(len(ix)); [kd.insert(V(p_),i) for i,p_ in enumerate(h['rest'][ix].tolist())]; kd.balance(); W2=W.astype('d').copy(); new=P0
    for i in move: a_=kd.find_n(V(new[i]),6); w_=np.array([1/(d_+.004) for _,_,d_ in a_]); W2[i]=(w_[:,None]*W[[j_ for _,j_,_ in a_]]).sum(0)/w_.sum()
    WEIGHT[who]=(move,W2); return D
WEIGHT={}
def circle(q,u): # the edge itself: in its plane, and round without a dent
    e1=np.array([1.,0,0])-u*u[0]; e1/=np.linalg.norm(e1); e2=np.cross(u,e1); x,y=q@e1,q@e2; c=np.array([(x.max()+x.min())/2,(y.max()+y.min())/2]); x,y=x-c[0],y-c[1]; a=np.arctan2(y,x); r=np.hypot(x,y); M=np.stack([np.ones_like(a)]+[f(k*a) for k in range(1,6) for f in(np.cos,np.sin)],1); r=M@np.linalg.lstsq(M.T@M+np.eye(11)*.02,M.T@r,rcond=None)[0]; return np.outer(np.cos(a)*r+c[0],e1)+np.outer(np.sin(a)*r+c[1],e2)+LEVEL*u
def O_glove(a,pose,ix): return a[pose][ix].astype('d')
def press(P,h,who): # what lies on the tank gives way: out of the chest, everything past a line is squeezed together
    o=np.array(h['Jride']['spine_03'][0]); u=np.array(h['Jride']['neck_01'][0])-o; u/=np.linalg.norm(u); f=np.cross([1,0,0],u); f=f if f[2]<0 else -f; d=(P-o)@f; lim=.105; over=np.maximum(d-lim,0)*(P[:,2]>0); w=np.clip((W[:,bi['spine_02']]+W[:,bi['spine_03']]+W[:,bi['spine_01']]),0,1); return P-np.outer(over*(1-1/(1+over/.02))*w,f)
SHAPE={who:dress(who) for who in NAMES}
# ---- the two sizes of the game's mesh, as pack.py cut them, with where on the full one each corner sits
bpy.ops.wm.open_mainfile(filepath='work/pack.blend'); L0,L1=bpy.data.objects['L0'],bpy.data.objects['L1']
keep=['pelvis','spine_01','spine_02','spine_03','neck_01']+[b+s for s in('_l','_r') for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
TREE=[]
for part in(SU,GL): P=part['shapes']['m','ride']; TREE.append((BVHTree.FromPolygons([V(p) for p in P.tolist()],[tuple(int(i) for i in t) for t in part['T']]),P,part['T']))
def spot(k,co): t,P,T=TREE[k]; hit,_,f,_=t.find_nearest(V(co)); a,b,c=[P[i] for i in T[f]]; v0,v1,v2=b-a,c-a,np.array(hit)-a; d=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; q=d[0]*d[2]-d[1]**2 or 1e-12; v=(d[2]*d[3]-d[1]*d[4])/q; w=(d[0]*d[4]-d[1]*d[3])/q; return T[f],(1-v-w,v,w)
def order(o,vm=None,src=None): # the order in which pack.py wrote its corners, and its triangles in them
    me=o.data; uv=me.uv_layers.active.data; vm={} if vm is None else vm; src=[] if src is None else src; T=[]
    for pl in me.polygons:
        for li in pl.loop_indices:
            vi=me.loops[li].vertex_index; u=uv[li].uv; k=(vi,round(u.x*8192),round(u.y*8192))
            if k not in vm: vm[k]=len(src); src.append(vi)
            T.append(vm[k])
    return vm,src,np.array(T).reshape(-1,3)
def getv0(me): a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); return a.reshape(-1,3)
def refine(o): # the towns' mesh is thin over the chest, where the riders have most to show: long edges there are halved, twice over
    import bmesh
    for go in range(3):
        n=len(o.data.vertices); part=np.empty(n,'f'); o.data.attributes['part'].data.foreach_get('value',part); s_=[spot(int(part[v.index]>.5),v.co) for v in o.data.vertices]; I=np.array([q[0] for q in s_]); B=np.array([q[1] for q in s_]); I=np.minimum(I,len(X0)-1); on=lambda P:np.einsum('ni,nij->nj',B,P[I].astype('d'))
        X=on(X0); arm=on(np.repeat(sum(W[:,bi[b]] for b in bones if b[:8] in('upperarm','lowerarm','clavicle'))[:,None],3,1))[:,0]; F_=on(SHAPE['f']['stand']); M_=on(SHAPE['m']['stand']); fr=on(SHAPE['f']['rest']); chest=(part<.5)&(X[:,2]>1.12)&(X[:,2]<1.40)&(fr[:,1]<.03)&(np.abs(X[:,0])<.2)&(arm<.5)
        bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); l=lambda P,e:np.linalg.norm(P[e.verts[0].index]-P[e.verts[1].index]); uvl=bm.loops.layers.uv.active
        whole=lambda e:len(e.link_loops)==2 and all((e.link_loops[0][uvl].uv-e.link_loops[1].link_loop_next[uvl].uv).length<1e-5 and (e.link_loops[0].link_loop_next[uvl].uv-e.link_loops[1][uvl].uv).length<1e-5 for _ in(0,))
        nf={f.index:(lambda n:n/max(np.linalg.norm(n),1e-9))(np.cross(F_[f.verts[1].index]-F_[f.verts[0].index],F_[f.verts[2].index]-F_[f.verts[0].index])) for f in bm.faces}; fold=lambda e:float(nf[e.link_faces[0].index]@nf[e.link_faces[1].index]) if len(e.link_faces)==2 else 1. # and where hers turns under, or its lower edge has corners
        cut=[e for e in bm.edges if chest[e.verts[0].index] and chest[e.verts[1].index] and whole(e) and (max(l(F_,e),l(fr,e),l(M_,e)*.8)>(.040,.036,.034)[go] or l(F_,e)>(.022,.017,.014)[go] and fold(e)<(.92,.95,.965)[go])]
        old=getv0(o.data); bmesh.ops.subdivide_edges(bm,edges=cut,cuts=1,use_grid_fill=False,use_single_edge=True); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3],quad_method='SHORT_EDGE',ngon_method='BEAUTY'); bm.verts.index_update(); bm.to_mesh(o.data); bm.free(); o.data.update(); assert np.abs(getv0(o.data)[:n]-old).max()<1e-6; print('finer',go,len(cut),'edges ->',len(o.data.vertices),'corners',len(o.data.polygons),'triangles',flush=True)
SP={}
def brim(o): # what is at the edge of the neck stays on that edge, on a coarser mesh as well
    P=SU['shapes']['m','ride'].astype('d'); E=np.array([k for k,c in RIMS.items() if c==1 and RIM[k[0]] and RIM[k[1]]]); a,b=P[E[:,0]],P[E[:,1]]; me=o.data; n={}
    for f in me.polygons:
        for k in f.edge_keys: n[k]=n.get(k,0)+1
    I,B,_=SP[o.name]; mid=P[RIM].mean(0)
    for i in {i for k,c in n.items() if c==1 for i in k}:
        c=np.array(me.vertices[i].co)
        if np.linalg.norm(c-mid)>.12: continue
        s=np.clip(((c-a)*(b-a)).sum(1)/np.maximum(((b-a)**2).sum(1),1e-12),0,1); j=np.linalg.norm(a+(b-a)*s[:,None]-c,axis=1).argmin(); I[i]=(E[j,0],E[j,1],E[j,1]); B[i]=(1-s[j],s[j],0)
WAS={'L0':order(L0),'L1':order(L1)}; refine(L0)
for o in(L0,L1): me=o.data; part=np.empty(len(me.vertices),'f'); me.attributes['part'].data.foreach_get('value',part); s=[spot(int(part[v.index]>.5),v.co) for v in me.vertices]; SP[o.name]=(np.array([q[0] for q in s]),np.array([q[1] for q in s]),part>.5); brim(o)
def at(o,who,pose): # the corners of one of the two, as that person
    I,B,g=SP[o.name]; s=SHAPE[who][pose]; gl=(GL['shapes'][who,pose] if pose!='rest' else A[who]['rest'][GL['ix']]).astype('d'); return np.where(g[:,None],np.einsum('ni,nij->nj',B,gl[np.minimum(I,len(gl)-1)]),np.einsum('ni,nij->nj',B,s[np.minimum(I,len(s)-1)]))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'panels.py')).read()) if BAKE else None
# ---- export: the man on his bike, then what everybody else, and everybody standing, adds to him
game=lambda P:np.stack([P[:,0],P[:,2],-P[:,1]],1); g3=lambda v:[round(float(v[0]),5),round(float(v[2]),5),round(-float(v[1]),5)]
def joints(who):
    P=H[who]['Jride']; j={n:g3(P[n][0]) for n in keep}; j['head']=g3(P['head'][0]); j['headTop']=g3(P['head'][1])
    for s in 'lr': j['ball_'+s]=g3(P['ball_'+s][0]); j['knuckle_'+s]=g3(P['middle_01_'+s][0])
    return j
blob=b''; lods=[]; ix_=SU['ix']
def pushb(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return o
def home(n):
    if n in keep: return n
    s=n[-2:]; b=n.split('_')[0]; return 'hand'+s if b in('index','middle','ring','pinky','thumb') else 'foot'+s if b=='ball' else 'neck_01' if n=='head' else 'pelvis'
bn=set(bones)
for o in(L0,L1):
    me=o.data; uv=me.uv_layers.active.data; gi={x.index:x.name for x in o.vertex_groups if x.name in bn}; vm={}; src=[]; WE=np.zeros((len(me.vertices),len(keep)))
    for v in me.vertices:
        d={}
        for x in v.groups:
            if x.group in gi: k=keep.index(home(gi[x.group])); d[k]=d.get(k,0)+x.weight
        t=sorted(d.items(),key=lambda e:-e[1])[:4] or [(0,1)]; q=sum(e[1] for e in t)
        for k,w in t: WE[v.index,k]=w/q
    vm,src,T_old=WAS[o.name]; n0=len(src); vm,src,T_new=order(o,dict(vm),list(src)); kept={tuple(t) for t in T_new.tolist()}; gone=np.array([i for i,t in enumerate(T_old.tolist()) if tuple(t) not in kept],int); olds={tuple(t) for t in T_old.tolist()}; more_t=np.array([t for t in T_new.tolist() if tuple(t) not in olds],int).reshape(-1,3); assert len(T_old)-len(gone)+len(more_t)==len(T_new)
    src=np.array(src); mv,W2=WEIGHT['m']; I_,B_,g_=SP[o.name]; ch=np.nonzero(~g_&np.isin(np.minimum(I_,len(ix_)-1),mv).any(1))[0]; home_=np.array([keep.index(home(b)) for b in bones])
    for i in ch:
        w=np.zeros(len(keep)); np.add.at(w,home_,np.einsum('n,nb->b',B_[i],W2[I_[i]])); t=np.argsort(-w)[:4]; WE[i]=0; WE[i,t]=w[t]/w[t].sum()
    neck=np.nonzero(np.isin(src,ch))[0]; bw=[]
    for i in neck: t=np.argsort(-WE[src[i]])[:4]; q=np.round(WE[src[i]][t]*255).astype(int); q[0]+=255-q.sum(); bw.append([*t,*q])
    fine=None
    if len(src)>n0: # corners the towns' mesh does not have, and which of its triangles make way for which
        uvs={}; [uvs.setdefault(vm[(me.loops[li].vertex_index,round(uv[li].uv.x*8192),round(uv[li].uv.y*8192))],uv[li].uv[:]) for pl in me.polygons for li in pl.loop_indices]; nw=[]
        for i in range(n0,len(src)): t=np.argsort(-WE[src[i]])[:4]; q=np.round(WE[src[i]][t]*255).astype(int); q[0]+=255-q.sum(); nw.append([*t,*q])
        fine=[n0,pushb(np.round(np.array([uvs[i] for i in range(n0,len(src))])*65535).astype('<u2')),pushb(np.array(nw,'u1')),len(gone),pushb(gone.astype('<u2')),len(more_t),pushb(more_t.astype('<u2'))]
    base=at(o,'m','ride')[src]; more={}; gl=SP[o.name][2][src]
    for who in NAMES:
        if who!='m': more[who]=game(at(o,who,'ride')[src]-base)
        T={b:np.array(H[who]['Tstand'][b])@np.linalg.inv(np.array(H[who]['Tride'][b])) for b in keep}; M=np.einsum('nk,kij->nij',WE[src],np.stack([T[b] for b in keep])); S_=at(o,who,'stand')[src]; r_=at(o,who,'ride')[src]; d=np.einsum('nij,nj->ni',np.linalg.inv(M),np.c_[S_,np.ones(len(S_))])[:,:3]-r_; d[gl]=0; hw=WE[src][:,[keep.index('hand_l'),keep.index('hand_r')]].sum(1); d*=(1-ss(.04,.3,hw))[:,None]; l=np.linalg.norm(d,axis=1) # hw: a sleeve's end, out of sight in the glove, goes with the bones as the glove does. Between a forearm and a hand turned hard against it the way back cannot be worked out; d*=np.minimum(1,.12/np.maximum(l,1e-6))[:,None]
        if who in STANDS: more['stand_'+who]=game(d); print('stand',who,o.name,'mm mean',round(l.mean()*1000,1),'max',round(l.max()*1000,1))
    dl={}
    for k,d in more.items(): s=max(1e-3,float(np.abs(d).max())); dl[k]=[pushb(np.round(d/s*32767).astype('<i2')),round(s,6)]
    lods.append(dict(**({'fine':fine} if fine else {}),neck=[len(neck),pushb(neck.astype('<u2')),pushb(np.array(bw,'u1'))],n=len(src),pos=pushb(np.round(np.clip(game(base)/2,-1,1)*32767).astype('<i2')),more=dl))
# how each bone is turned between the bike and standing: the shading of somebody standing is worked out on the figure as it stands
def turned(who):
    C=np.array([[1,0,0],[0,0,1],[0,-1,0]],'d'); o={}
    for b in keep: M=(np.array(H[who]['Tstand'][b])@np.linalg.inv(np.array(H[who]['Tride'][b])))[:3,:3]; o[b]=[round(float(v),5) for v in (C@M@C.T).ravel()]
    return o
hd=json.dumps(dict(turn={k:turned(k) for k in STANDS if k in H},joints=joints('m'),people={k:joints(k) for k in NAMES if k!='m'},lods=lods)).encode(); hd+=b' '*((4-(len(hd)+4)%4)%4); open(OUT+'/hero.bin','wb').write(struct.pack('<I',len(hd))+hd+blob); print('verts',[l['n'] for l in lods],'bytes',len(hd)+len(blob),round(time.time()-T0,1),'s')
