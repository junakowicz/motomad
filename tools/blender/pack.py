# 3. Two low meshes, their textures, and every other body as a difference from the first.
import bpy,sys,time,json,struct,pickle; sys.path.insert(0,'work'); from view import sheet
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
RES=1024; OUT=sys.argv[-1]; T0=time.time(); SPP=16
A=pickle.load(open('work/shapes.pkl','rb')); R=pickle.load(open('work/suit.pkl','rb')); JR=A['m']['Jrest']; NAMES=[k for k in A if k!='mesh']
bpy.ops.wm.open_mainfile(filepath='work/suit.blend')
hi,suit,glove=[bpy.data.objects[n] for n in('hi','suit','glove')]
def act(o,*sel):
    bpy.ops.object.select_all(action='DESELECT')
    for q in (*sel,o): q.hide_set(False); q.select_set(True)
    bpy.context.view_layer.objects.active=o
def vec(o,name,n='vector'): a=np.empty(len(o.data.vertices)*3,'f'); o.data.attributes[name].data.foreach_get(n,a); return a.reshape(-1,3)
def fl(o,name,v): a=o.data.attributes.new(name,'FLOAT','POINT'); a.data.foreach_set('value',v.astype('f'))
hg=glove.copy(); hg.data=glove.data.copy(); bpy.context.collection.objects.link(hg)
for o,k in ((hi,2),(hg,2)): # fine enough to carry a seam three millimetres wide
    act(o); m=o.modifiers.new('s','SUBSURF'); m.levels=k; bpy.ops.object.modifier_apply(modifier='s')
def field(o,isg):
    p=vec(o,'rest'); x=np.abs(p[:,0]); y=p[:,1]; z=p[:,2]; n=len(p); J=lambda *a:np.array(a,'f')
    S,E,Wr,K,H,A,KN=[J(*JR[b][0]) for b in('upperarm_l','lowerarm_l','hand_l','calf_l','thigh_l','foot_l','middle_01_l')]; q=np.stack([x,y,z],1)
    big=np.full(n,9.,'f')
    if isg:
        kn=np.linalg.norm(q-KN,axis=1); fl(o,'acc',big); fl(o,'dark',np.full(n,-9.)); fl(o,'pip',big); fl(o,'seam',np.abs(np.linalg.norm(q-(Wr+(KN-Wr)*.06),axis=1)-.045)); fl(o,'rib',np.zeros(n)); return
    def seg(a,b,out):
        d=b-a; L=np.linalg.norm(d); d=d/L; r=q-a; t=r@d; out=out-d*(out@d); out/=np.linalg.norm(out); sd=np.cross(d,out); u=r@out; v=r@sd; return t/L,np.arctan2(v,u)*np.hypot(u,v),np.hypot(u,v)
    tu,su,ru=seg(S,E,J(1,0,1)); tl,sl,rl=seg(E,Wr,J(1,.5,.2)); ang_el=np.linalg.norm(q-E,axis=1)
    armn=np.where((x>.215)&(z<1.5)&(x+ (1.42-z)*.0>.215)&((z>1.02)&(x>.19+np.clip(1.3-z,0,1)*.55)),1,0).astype(bool)
    up=armn&(tu<1); lo=armn&~up; 
    leg=~armn&(z<.90); tor=~armn&~leg
    f=np.clip((.923-z)/.416,0,1); g=np.clip((.507-z)/.436,0,1); axx=H[0]+(K[0]-H[0])*f+(A[0]-K[0])*g; axy=H[1]+(K[1]-H[1])*f+(A[1]-K[1])*g; outer=(x>axx)
    acc=big.copy(); w=.016+.03*np.clip(f,0,1); acc=np.where(leg&outer,np.maximum(np.abs(y-axy-.01*(1-f))-w,.50-z),acc)
    acc=np.where(up,np.abs(su)-.021-.012*np.clip(tu,0,1),acc); acc=np.where(lo,np.maximum(np.abs(sl)-.033,(tl-.45)*.26),acc)
    band=np.abs(z-1.318-x*.42)-.021; acc=np.where(tor,np.minimum(acc,band),acc)
    dark=big.copy(); dark=np.where(leg,np.minimum(np.maximum(x-axx+.030,-(z-.40)),np.maximum(axy+.034-y,np.abs(z-.50)-.085)),dark)
    dark=np.where(tor,np.maximum(.128-x+np.clip(z-1.2,0,1)*.3,z-1.30),dark); dark=np.where(up,np.abs(np.abs(su)-9)-0,dark)
    inner=np.where(up,.052-np.abs(su),np.where(lo,.052-np.abs(sl),9)); dark=np.minimum(dark,np.where(armn,inner,9))
    pip=np.where(acc<8,np.abs(acc-.006)-.0025,9)
    lines=[np.abs(acc),np.abs(dark),np.where(tor&(y<0),np.abs(x),9),np.where(tor,np.abs(z-1.0+y*.25),9),np.where(leg,np.abs(z-.70-.05*np.sign(.0)),9),np.where(armn,np.abs(tu*.25-.018),9),np.where(up,np.abs(tu-.55)*.25,9),np.where(lo,np.abs(tl-.55)*.26,9),np.where(leg,np.abs(z-.38),9)]
    seam=np.min(np.stack(lines),0)
    R=lambda c,w:np.clip((w-np.abs(c))/.012,0,1)
    rib=np.where(leg&(y<axy-.03),R(z-.615,.05),0)+np.where(tor&(y>.03),R(z-1.07,.055)*R(x,.10),0)+np.where(up,R((tu-.86)*.25,.028)*(np.abs(su)<.055),0)+np.where(leg&(y>axy+.02),R(z-.50,.07),0)
    fl(o,'acc',acc); fl(o,'dark',dark); fl(o,'pip',pip); fl(o,'seam',seam); fl(o,'rib',np.clip(rib,0,1))
field(hi,False); field(hg,True)
def deci(o,ratio):
    act(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; m.use_symmetry=True; m.symmetry_axis='X'; bpy.ops.object.modifier_apply(modifier='d')
def low(rs,rg,name):
    a=suit.copy(); a.data=suit.data.copy(); b=glove.copy(); b.data=glove.data.copy()
    for o,k in((a,0),(b,1)): bpy.context.collection.objects.link(o); at=o.data.attributes.new('part','FLOAT','POINT'); at.data.foreach_set('value',np.full(len(o.data.vertices),k,'f'))
    deci(a,rs); deci(b,rg); act(a,b); bpy.ops.object.join(); a.name=name; m=a.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth(); return a
L0=low(5250/len(R['suit']['T']),2210/len(R['glove']['T']),'L0')
act(L0); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.006,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
L1=L0.copy(); L1.data=L0.data.copy(); L1.name='L1'; bpy.context.collection.objects.link(L1); deci(L1,.27)
print('tris',len(L0.data.polygons),len(L1.data.polygons),'hi',len(hi.data.vertices))
# --- bake material on the high meshes
mt=bpy.data.materials.new('hi'); mt.use_nodes=True; nt=mt.node_tree; N=nt.nodes; Lk=nt.links.new; bs=N['Principled BSDF']; out=N['Material Output']
def attr(n): a=N.new('ShaderNodeAttribute'); a.attribute_name=n; return a.outputs['Fac']
def mth(op,a,b=None,c=None):
    m=N.new('ShaderNodeMath'); m.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: Lk(v,m.inputs[i])
    return m.outputs[0]
def ss(v,a,b): m=N.new('ShaderNodeMapRange'); m.interpolation_type='SMOOTHSTEP'; Lk(v,m.inputs[0]); m.inputs[1].default_value=a; m.inputs[2].default_value=b; return m.outputs[0]
sm=attr('seam'); groove=ss(sm,.0012,.0055); st=mth('SUBTRACT',1,ss(mth('ABSOLUTE',mth('SUBTRACT',sm,.0085)),.0008,.0022))
pa=N.new('ShaderNodeAttribute'); pa.attribute_name='rest'; sx=N.new('ShaderNodeSeparateXYZ'); Lk(pa.outputs['Vector'],sx.inputs[0]); dash=ss(mth('SINE',mth('MULTIPLY',mth('ADD',mth('ADD',sx.outputs[0],sx.outputs[1]),sx.outputs[2]),900)),-.2,.3)
vo=N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=420; Lk(pa.outputs['Vector'],vo.inputs['Vector'])
no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=55; no.inputs['Detail'].default_value=6; Lk(pa.outputs['Vector'],no.inputs['Vector'])
hgt=mth('ADD',mth('ADD',mth('MULTIPLY',groove,.0022),mth('MULTIPLY',mth('MULTIPLY',st,dash),.0009)),mth('ADD',mth('MULTIPLY',mth('MULTIPLY',attr('rib'),mth('SINE',mth('MULTIPLY',sx.outputs[2],2*np.pi/.017))),.0032),mth('ADD',mth('MULTIPLY',vo.outputs['Distance'],.0004),mth('MULTIPLY',no.outputs['Fac'],.0016))))
bu=N.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=1.0; Lk(hgt,bu.inputs['Height']); Lk(bu.outputs[0],bs.inputs['Normal'])
cm=N.new('ShaderNodeCombineColor'); edge=lambda v:mth('SUBTRACT',1,ss(v,-.0006,.0006))
Lk(edge(attr('acc')),cm.inputs[0]); Lk(edge(attr('dark')),cm.inputs[1]); Lk(mth('MAXIMUM',edge(attr('pip')),mth('MULTIPLY',mth('MULTIPLY',st,dash),.6)),cm.inputs[2])
em=N.new('ShaderNodeEmission'); Lk(cm.outputs[0],em.inputs[0])
for o in(hi,hg): o.data.materials.clear(); o.data.materials.append(mt); o.hide_render=False
lm=bpy.data.materials.new('lo'); lm.use_nodes=True; L0.data.materials.clear(); L0.data.materials.append(lm); L0.hide_render=False; L1.hide_render=True
for n in('suit','glove','body'): bpy.data.objects[n].hide_render=True
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.use_denoising=False; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.010; bk.max_ray_distance=.028; bk.margin=8
def bake(kind,spp):
    im=bpy.data.images.new(kind,RES,RES,float_buffer=False); im.colorspace_settings.name='Non-Color'; t=lm.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; lm.node_tree.nodes.active=t
    sc.cycles.samples=spp; act(L0,hi,hg); bpy.ops.object.bake(type=kind); a=np.empty(RES*RES*4,'f'); im.pixels.foreach_get(a); print(kind,round(time.time()-T0,1)); return a.reshape(RES,RES,4)
# creases: open the pose out flat (inverse skinning) so opposite faces part
BN=A['m']['Tride']
def unfold(o):
    me=o.data; n=len(me.vertices); P=np.empty(n*3,'f'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); AA=np.zeros((n,4,4)); tot=np.zeros(n); gi={g.index:np.array(BN[g.name]) for g in o.vertex_groups if g.name in BN}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: AA[v.index]+=gi[g.group]*g.weight; tot[v.index]+=g.weight
    AA/=np.maximum(tot,1e-6)[:,None,None]; Q=np.einsum('nij,nj->ni',np.linalg.inv(AA),np.c_[P,np.ones(n)])[:,:3]; me.vertices.foreach_set('co',Q.astype('f').ravel()); me.update(); return P
def fold(o,P): o.data.vertices.foreach_set('co',P.ravel()); o.data.update()
# where skin folds right up between two bones, no detail survives: how much is lost there
def folds(o):
    me=o.data; n=len(me.vertices); AA=np.zeros((n,3,3)); tot=np.zeros(n); gi={g.index:np.array(BN[g.name])[:3,:3] for g in o.vertex_groups if g.name in BN}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: AA[v.index]+=gi[g.group]*g.weight; tot[v.index]+=g.weight
    AA/=np.maximum(tot,1e-6)[:,None,None]; fl(o,'fold',np.clip((.93-np.linalg.det(AA))/.28,0,1))
folds(hi); folds(hg)
ao=bake('AO',SPP); keepP=[(o,unfold(o)) for o in(hi,hg,L0)]; ao=ao*.45+bake('AO',SPP)*.55 # half the shade of the crouch, half of the open pose: it has to be right for both
bk.cage_extrusion=.012; bk.max_ray_distance=.03
nr=bake('NORMAL',1); Lk(em.outputs[0],out.inputs[0]); mk=bake('EMIT',4); Lk(attr('fold'),em.inputs[0]); fo=bake('EMIT',2)[...,0]
for o,P_ in keepP: fold(o,P_)
def save(name,a): im=bpy.data.images.new(name,RES,RES); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(a.astype('f').ravel()); im.filepath_raw=OUT+'/'+name+'.webp'; im.file_format='WEBP'; im.save(quality=95 if name=='rider-n' else 92)
k=np.clip((nr[...,2]-.55)/.25,0,1)*np.clip((ao[...,0]-.12)/.35,0,1)*(1-fo); ao=np.maximum(ao,fo[...,None]*.62); nr[...,0]=.5+(nr[...,0]-.5)*k; nr[...,1]=.5+(nr[...,1]-.5)*k; miss=(nr[...,2]<.35); nr[miss,0]=.5; nr[miss,1]=.5; nr[...,2]=ao[...,0]; nr[...,3]=1; mk[...,3]=1; save('rider-n',nr); save('rider-m',mk)
# --- export: joints and skin of the average man on his bike, then what everybody else, and everybody standing, adds to it
keep=['pelvis','spine_01','spine_02','spine_03','neck_01']+[b+s for s in('_l','_r') for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
g=lambda v:[round(float(v[0]),5),round(float(v[2]),5),round(-float(v[1]),5)]
def joints(who,pose):
    P=A[who]['J'+pose]; j={n:g(P[n][0]) for n in keep}; j['head']=g(P['head'][0]); j['headTop']=g(P['head'][1])
    for s in('l','r'): j['ball_'+s]=g(P['ball_'+s][0]); j['knuckle_'+s]=g(P['middle_01_'+s][0])
    return j
def home(n):
    if n in keep: return n
    s=n[-2:]; b=n.split('_')[0]
    if b in('index','middle','ring','pinky','thumb'): return 'hand'+s
    if b=='ball': return 'foot'+s
    return 'neck_01' if n=='head' else 'pelvis'
blob=b''; lods=[]
def pushb(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return o
bn=set(R['mesh']['bones']); game=lambda P:np.stack([P[:,0],P[:,2],-P[:,1]],1)
TREE=[]; NRM={}
def surf(who,pose,part): # smooth normals of a full mesh
    k=(who,pose,part)
    if k not in NRM:
        P=R[part]['shapes'][who,pose].astype('d'); T=R[part]['T']; fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P)
        for c in range(3): np.add.at(N,T[:,c],fn)
        NRM[k]=N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
    return NRM[k]
for part in('suit','glove'):
    P=R[part]['shapes']['m','ride']; T=R[part]['T']; TREE.append((BVHTree.FromPolygons([Vector(p) for p in P.tolist()],[tuple(int(i) for i in t) for t in T]),P,T))
def spot(k,co): # which triangle of the full mesh a low vertex sits on, and where in it
    t,P,T=TREE[k]; hit,_,f,_=t.find_nearest(Vector(co)); a,b,c=[P[i] for i in T[f]]; v0,v1,v2=b-a,c-a,np.array(hit)-a; d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; q=d00*d11-d01*d01 or 1e-12; v=(d11*d20-d01*d21)/q; w=(d00*d21-d01*d20)/q; return T[f],(1-v-w,v,w)
def cb(P): return game(P)
Gm=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]])
for o in(L0,L1):
    me=o.data; uv=me.uv_layers.active.data; gi={x.index:x.name for x in o.vertex_groups if x.name in bn}; part=np.empty(len(me.vertices),'f'); me.attributes['part'].data.foreach_get('value',part)
    vm={}; PO=[];NO=[];UV=[];JI=[];WE=[];PA=[];IX=[]; sk=[]; WV=[]; SP=[]
    for v in me.vertices:
        d={}
        for x in v.groups:
            if x.group in gi: k=keep.index(home(gi[x.group])); d[k]=d.get(k,0)+x.weight
        t=sorted(d.items(),key=lambda e:-e[1])[:4] or [(0,1)]; sm_=sum(e[1] for e in t) or 1; w=[int(round(255*e[1]/sm_)) for e in t]; w[0]+=255-sum(w); sk.append(([e[0] for e in t]+[0]*4)[:4]); WV.append((w+[0]*4)[:4]); SP.append(spot(int(part[v.index]>.5),v.co))
    src=[]
    for pl in me.polygons:
        for li in pl.loop_indices:
            vi=me.loops[li].vertex_index; u=uv[li].uv; k=(vi,round(u.x*8192),round(u.y*8192))
            if k not in vm:
                vm[k]=len(PO); c=me.vertices[vi].co; n=me.vertices[vi].normal; PO.append((c.x,c.z,-c.y)); NO.append((n.x,n.z,-n.y)); UV.append((u.x,u.y)); JI.append(sk[vi]); WE.append(WV[vi]); PA.append(int(part[vi]>.5)*255); src.append(vi)
            IX.append(vm[k])
    f=lambda a,s,t:np.round(np.clip(np.array(a,'f'),-1,1)*s).astype(t); n4=np.concatenate([np.array(NO,'f'),np.array(PA,'f')[:,None]/255],1); PO=np.array(PO,'f')
    at=lambda who,pose:np.array([sum(b*R[('suit','glove')[int(part[vi]>.5)]]['shapes'][who,pose][i] for i,b in zip(*SP[vi])) for vi in src],'d')
    ups=lambda who:np.array([sum(b*surf(who,'stand',('suit','glove')[int(part[vi]>.5)])[i] for i,b in zip(*SP[vi])) for vi in src],'d')
    base=at('m','ride'); isg=np.array(PA)>0; D={}; UPN={}
    for who in NAMES:
        if who!='m': D[who]=game(at(who,'ride')-base)
    for who in('m','f'): # standing: carried back through the bones, so that the same skinning brings it out right
        T={b:np.array(A[who]['Tstand'][b])@np.linalg.inv(np.array(A[who]['Tride'][b])) for b in keep}; TT=np.stack([T[b] for b in keep]); M=np.einsum('nk,nkij->nij',np.array(WE,'d')/255,TT[np.array(JI)])
        S_=at(who,'stand'); r_=at(who,'ride'); back=np.einsum('nij,nj->ni',np.linalg.inv(M),np.c_[S_,np.ones(len(S_))])[:,:3]; d=back-r_; d[isg]=0; l=np.linalg.norm(d,axis=1); print('stand',who,'mm mean',round(l.mean()*1000,1),'max',round(l.max()*1000,1),'over 8 cm',int((l>.08).sum()),'smallest det',round(float(np.linalg.det(M[:,:3,:3]).min()),3))
        d*=np.minimum(1,.11/np.maximum(l,1e-6))[:,None]; D['stand_'+who]=game(d)
        q=np.einsum('nij,nj->ni',np.linalg.inv(M[:,:3,:3]),ups(who)); q/=np.linalg.norm(q,axis=1)[:,None]; q=game(q); q[isg]=0; UPN[who]=pushb(np.round(np.c_[q,np.zeros(len(q))]*127).astype('i1')) # and shaded right, for the bones bend normals less well than corners
    dl={}
    for k,d in D.items(): s=max(1e-3,float(np.abs(d).max())); dl[k]=[pushb(np.round(d/s*32767).astype('<i2')),round(s,6)]
    lods.append(dict(n=len(PO),i=len(IX),pos=pushb(np.concatenate([f(PO/2,32767,'<i2'),np.zeros((len(PO),1),'<i2')],1)),nor=pushb(f(n4,127,'i1')),uv=pushb(f(UV,65535,'<u2')),ji=pushb(np.array(JI,'u1')),we=pushb(np.array(WE,'u1')),ix=pushb(np.array(IX,'<u2')),more=dl,up=UPN))
hd=json.dumps(dict(bones=keep,joints=joints('m','ride'),lods=lods,people={k:joints(k,'ride') for k in NAMES if k!='m'})).encode(); hd+=b' '*((4-(len(hd)+4)%4)%4)
open(OUT+'/rider.bin','wb').write(struct.pack('<I',len(hd))+hd+blob); print('verts',[l['n'] for l in lods],'bytes',len(hd)+len(blob),round(time.time()-T0,1)); json.dump(dict(ride=joints('m','ride'),stand=joints('m','stand'),fstand=joints('f','stand')),open('work/joints.json','w'))
bpy.ops.wm.save_as_mainfile(filepath='work/pack.blend')
