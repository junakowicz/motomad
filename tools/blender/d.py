import bpy,sys,time,json,struct; sys.path.insert(0,'work'); from pose import *; from view import sheet
import numpy as np
RES=1024; OUT=sys.argv[-1]; T0=time.time()
bpy.ops.wm.open_mainfile(filepath='work/cB.blend')
rig=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; hi,suit,glove=[bpy.data.objects[n] for n in('hi','suit','glove')]
def act(o,*sel):
    bpy.ops.object.select_all(action='DESELECT')
    for q in (*sel,o): q.hide_set(False); q.select_set(True)
    bpy.context.view_layer.objects.active=o
def vec(o,name,n='vector'): a=np.empty(len(o.data.vertices)*3,'f'); o.data.attributes[name].data.foreach_get(n,a); return a.reshape(-1,3)
def fl(o,name,v): a=o.data.attributes.new(name,'FLOAT','POINT'); a.data.foreach_set('value',v.astype('f'))
hg=glove.copy(); hg.data=glove.data.copy(); bpy.context.collection.objects.link(hg)
for o in (hi,hg):
    act(o); m=o.modifiers.new('s','SUBSURF'); m.levels=2; bpy.ops.object.modifier_apply(modifier='s')
def field(o,isg):
    p=vec(o,'rest'); x=np.abs(p[:,0]); y=p[:,1]; z=p[:,2]; n=len(p); J=lambda *a:np.array(a,'f')
    S,E,Wr=J(.197,-.018,1.379),J(.362,-.016,1.19),J(.496,-.207,1.062); q=np.stack([x,y,z],1)
    big=np.full(n,9.,'f')
    if isg:
        kn=np.linalg.norm(q-J(.545,-.285,1.012),axis=1); fl(o,'acc',big); fl(o,'dark',np.full(n,-9.)); fl(o,'pip',big); fl(o,'seam',np.abs(np.linalg.norm(q-J(.5,-.22,1.055),axis=1)-.045)); fl(o,'rib',np.zeros(n)); return
    def seg(a,b,out):
        d=b-a; L=np.linalg.norm(d); d=d/L; r=q-a; t=r@d; out=out-d*(out@d); out/=np.linalg.norm(out); sd=np.cross(d,out); u=r@out; v=r@sd; return t/L,np.arctan2(v,u)*np.hypot(u,v),np.hypot(u,v)
    tu,su,ru=seg(S,E,J(1,0,1)); tl,sl,rl=seg(E,Wr,J(1,.5,.2)); ang_el=np.linalg.norm(q-E,axis=1)
    armn=np.where((x>.215)&(z<1.5)&(x+ (1.42-z)*.0>.215)&((z>1.02)&(x>.19+np.clip(1.3-z,0,1)*.55)),1,0).astype(bool)
    up=armn&(tu<1); lo=armn&~up; K=J(.149,-.027,.507); H=J(.108,.007,.923); A=J(.198,-.015,.071)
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
    fl(o,'acc',acc); fl(o,'dark',dark); fl(o,'pip',pip); fl(o,'seam',seam); fl(o,'rib',np.clip(rib,0,1)*np.sin(z*2*np.pi/.017))
field(hi,False); field(hg,True)
# --- low meshes
def deci(o,ratio):
    act(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; m.use_symmetry=True; m.symmetry_axis='X'; bpy.ops.object.modifier_apply(modifier='d')
def low(rs,rg,name):
    a=suit.copy(); a.data=suit.data.copy(); b=glove.copy(); b.data=glove.data.copy()
    for o,k in((a,0),(b,1)): bpy.context.collection.objects.link(o); at=o.data.attributes.new('part','FLOAT','POINT'); at.data.foreach_set('value',np.full(len(o.data.vertices),k,'f'))
    deci(a,rs); deci(b,rg); act(a,b); bpy.ops.object.join(); a.name=name; m=a.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth(); return a
L0=low(.72,.36,'L0')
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
hgt=mth('ADD',mth('ADD',mth('MULTIPLY',groove,.0022),mth('MULTIPLY',mth('MULTIPLY',st,dash),.0009)),mth('ADD',mth('MULTIPLY',attr('rib'),.0032),mth('ADD',mth('MULTIPLY',vo.outputs['Distance'],.0004),mth('MULTIPLY',no.outputs['Fac'],.0016))))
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
BN={b.name:rig.matrix_world@rig.pose.bones[b.name].matrix@b.matrix_local.inverted() for b in rig.data.bones}
def unfold(o):
    me=o.data; n=len(me.vertices); P=np.empty(n*3,'f'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); A=np.zeros((n,4,4)); tot=np.zeros(n); gi={g.index:np.array(BN[g.name]) for g in o.vertex_groups if g.name in BN}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gi: A[v.index]+=gi[g.group]*g.weight; tot[v.index]+=g.weight
    A/=np.maximum(tot,1e-6)[:,None,None]; Q=np.einsum('nij,nj->ni',np.linalg.inv(A),np.c_[P,np.ones(n)])[:,:3]; me.vertices.foreach_set('co',Q.astype('f').ravel()); me.update(); return P
def fold(o,P): o.data.vertices.foreach_set('co',P.ravel()); o.data.update()
ao=bake('AO',16); keepP=[(o,unfold(o)) for o in(hi,hg,L0)]; bk.cage_extrusion=.008; bk.max_ray_distance=.02
nr=bake('NORMAL',1); Lk(em.outputs[0],out.inputs[0]); mk=bake('EMIT',4)
for o,P_ in keepP: fold(o,P_)
def save(name,a): im=bpy.data.images.new(name,RES,RES); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(a.astype('f').ravel()); im.filepath_raw=OUT+'/'+name+'.webp'; im.file_format='WEBP'; im.save(quality=100 if name=='rider-n' else 92)
k=np.clip((nr[...,2]-.55)/.25,0,1)*np.clip((ao[...,0]-.12)/.35,0,1); nr[...,0]=.5+(nr[...,0]-.5)*k; nr[...,1]=.5+(nr[...,1]-.5)*k; miss=(nr[...,2]<.35); nr[miss,0]=.5; nr[miss,1]=.5; nr[...,2]=ao[...,0]; nr[...,3]=1; mk[...,3]=1; save('rider-n',nr); save('rider-m',mk)
# --- export
keep=['pelvis','spine_01','spine_02','spine_03','neck_01']+[b+s for s in('_l','_r') for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
P=rig.pose.bones; g=lambda v:[round(v.x,5),round(v.z,5),round(-v.y,5)]; joints={n:g(P[n].head) for n in keep}; joints['head']=g(P['head'].head); joints['headTop']=g(P['head'].tail); joints['ball_l']=g(P['ball_l'].head); joints['ball_r']=g(P['ball_r'].head); joints['knuckle_l']=g(P['middle_01_l'].head); joints['knuckle_r']=g(P['middle_01_r'].head)
parent={n:(rig.data.bones[n].parent.name if rig.data.bones[n].parent.name in keep else None) for n in keep}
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
bn={b.name for b in rig.data.bones}
for o in(L0,L1):
    me=o.data; uv=me.uv_layers.active.data; gi={x.index:x.name for x in o.vertex_groups if x.name in bn}; part=np.empty(len(me.vertices),'f'); me.attributes['part'].data.foreach_get('value',part)
    vm={}; PO=[];NO=[];UV=[];JI=[];WE=[];PA=[];IX=[]; sk=[]
    for v in me.vertices:
        d={}
        for x in v.groups:
            if x.group in gi: k=keep.index(home(gi[x.group])); d[k]=d.get(k,0)+x.weight
        t=sorted(d.items(),key=lambda e:-e[1])[:4] or [(0,1)]; sm_=sum(e[1] for e in t) or 1; w=[int(round(255*e[1]/sm_)) for e in t]; w[0]+=255-sum(w); sk.append(([e[0] for e in t]+[0]*4)[:4]); WE.append((w+[0]*4)[:4])
    WV=WE; WE=[]
    for pl in me.polygons:
        for li in pl.loop_indices:
            vi=me.loops[li].vertex_index; u=uv[li].uv; k=(vi,round(u.x*8192),round(u.y*8192))
            if k not in vm:
                vm[k]=len(PO); c=me.vertices[vi].co; n=me.vertices[vi].normal; PO.append((c.x,c.z,-c.y)); NO.append((n.x,n.z,-n.y)); UV.append((u.x,u.y)); JI.append(sk[vi]); WE.append(WV[vi]); PA.append(int(part[vi]>.5)*255)
            IX.append(vm[k])
    f=lambda a,s,t:np.round(np.clip(np.array(a,'f'),-1,1)*s).astype(t); n4=np.concatenate([np.array(NO,'f'),np.array(PA,'f')[:,None]/255],1)
    lods.append(dict(n=len(PO),i=len(IX),pos=pushb(np.concatenate([f(np.array(PO)/2,32767,'<i2'),np.zeros((len(PO),1),'<i2')],1)),nor=pushb(f(n4,127,'i1')),uv=pushb(f(UV,65535,'<u2')),ji=pushb(np.array(JI,'u1')),we=pushb(np.array(WE,'u1')),ix=pushb(np.array(IX,'<u2'))))
hd=json.dumps(dict(bones=keep,parent=parent,joints=joints,lods=lods)).encode(); hd+=b' '*((4-(len(hd)+4)%4)%4)
open(OUT+'/rider.bin','wb').write(struct.pack('<I',len(hd))+hd+blob); print('verts',[l['n'] for l in lods],'bytes',len(hd)+len(blob),round(time.time()-T0,1)); print(json.dumps(joints))
bpy.ops.wm.save_as_mainfile(filepath='work/d.blend')
