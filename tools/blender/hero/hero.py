# The base figures of the riders, man and woman, standing in a T, to be looked at before anything is built on them.
# blender -b --python hero.py -- <out name> [m,f,m_mus,...] [views] [size] ; numbers in spec.py
import bpy,sys,math,os,importlib; import numpy as np
from mathutils import Vector as V, Matrix as M
sys.path.insert(0,os.path.dirname(__file__)); import spec,muscles
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService as TS
REST={} # everybody's bones as they were before they stood in a T, and what was done to each since
def make(who):
    sc=bpy.context.scene; S=spec.WHO[who]; d=TS.get_default_macro_info_dict(); d.update(S['macro']); d['race']=dict(african=0.,asian=0.,caucasian=1.)
    h=HumanService.create_human(macro_detail_dict=d); h.name=who
    for q in h.data.shape_keys.key_blocks: # the bust alone, without the ribs and the back that a tape round it would bring along
        if 'bust' in S and 'cup' in q.name: q.slider_max=4.; q.value*=S['bust']; print('bust',q.name,round(q.value,2))
    for k,v in S['shape'].items():
        names=[k] if not k.startswith('lr-') else ['l-'+k[3:],'r-'+k[3:]]
        for n in names:
            p=TS.target_full_path(n); assert p,n; TS.load_target(h,p,weight=min(v,1.),name=n); kb=h.data.shape_keys.key_blocks; q=[y for y in kb if y.name==n or n in y.name][-1]; q.slider_max=max(1.,v); q.value=v
    r=HumanService.add_builtin_rig(h,'game_engine'); bpy.context.view_layer.update(); B=r.data.bones; P=r.pose.bones
    def turn(n,R): # in the room's axes, about the joint, on top of what its parents did
        b=P[n]; m=b.matrix.copy(); o=m.translation.copy(); b.matrix=M.Translation(o)@(R@m.to_3x3()).to_4x4(); bpy.context.view_layer.update()
    aim=lambda n,to: turn(n,(P[n].tail-P[n].head).rotation_difference(V(to)).to_matrix())
    for n,a in S.get('spine',{}).items(): turn(n,M.Rotation(math.radians(a),3,'X')) # + leans forward
    for s,k in (('l',1),('r',-1)):
        turn('clavicle_'+s,M.Rotation(math.radians(-k*S.get('shrug',6)),3,'Y'))
        for n in('upperarm_','lowerarm_','hand_'): aim(n+s,(k,.0,S.get('arm',0)))
        for n in('thigh_','calf_'): aim(n+s,(k*S.get('stance',.06),.0 if n=='thigh_' else .02,-1))
    for q in h.modifiers:
        if q.type=='MASK': q.show_viewport=False
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(h.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); g={v.name:v.index for v in h.vertex_groups}
    o=bpy.data.objects.new(who+'_T',me); sc.collection.objects.link(o)
    for n in g: o.vertex_groups.new(name=n)
    J={b.name:(P[b.name].head.copy(),P[b.name].tail.copy()) for b in B}; REST[who]={b.name:(np.array(b.head_local),np.array(b.tail_local),np.array(P[b.name].matrix@b.matrix_local.inverted())) for b in B}
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); dl=bm.verts.layers.deform.active; body=g.get('body'); keep=[g[q] for q in g if q=='body' or q.endswith('-eye') and 'helper' in q]; eye=set(keep)-{body}; bmesh.ops.delete(bm,geom=[v for v in bm.verts if not any(q in v[dl] for q in keep)],context='VERTS'); bm.verts.ensure_lookup_table()
    # nothing stands out on a chest under a suit: relax the skin there
    for s in(1,-1):
        c=[v for v in bm.verts if v.co.x*s>0 and any(q in g and g[q] in v[dl] for q in('nipple','nippleTip'))]; m=sum((v.co for v in c),V())/len(c); R=S.get('plain',.036); bm.normal_update()
        ring=[v for v in bm.verts if R*.9<(v.co-m).length<R*1.7 and body in v[dl]]; nn=sum((v.normal for v in ring),V()).normalized(); ring=[v for v in ring if v.normal.dot(nn)>.45]; e1=nn.orthogonal().normalized(); e2=nn.cross(e1) # a plain curve through what lies around it
        lo=lambda v:((v.co-m).dot(e1),(v.co-m).dot(e2),(v.co-m).dot(nn)); Q=np.array([lo(v) for v in ring]); B_=lambda q:np.stack([np.ones(len(q)),q[:,0],q[:,1],q[:,0]**2,q[:,0]*q[:,1],q[:,1]**2],1); co=np.linalg.lstsq(B_(Q),Q[:,2],rcond=None)[0]
        near=[v for v in bm.verts if (v.co-m).length<R*1.3 and body in v[dl] and v.normal.dot(nn)>-.5]; q=np.array([lo(v) for v in near]); want=B_(q)@co; rr=np.clip((np.hypot(q[:,0],q[:,1])/R-.8)/.5,0,1); w=1-rr**2*(3-2*rr)
        for v,z0,z1,k in zip(near,q[:,2],want,w): v.co+=nn*float((z1-z0)*k)
        for _ in range(S.get('relax',6)): bmesh.ops.smooth_vert(bm,verts=near,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    body_=[v for v in bm.verts if body in v[dl]]; bm.normal_update(); ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(min(1.,max(0.,(x-a)/(b-a))))
    if 'thigh' in S: # thighs this much of what they were all the way round, from under the hip to over the knee
        for sd,k in(('l',1),('r',-1)):
            a,b=J['thigh_'+sd][0],J['calf_'+sd][0]; L=(b-a).length; u=(b-a)/L; leg=[(v,(v.co-a).dot(u)/L) for v in body_ if v.co.x*k>-.004 and -.25<(v.co-a).dot(u)/L<1.15 and (v.co-a-u*(v.co-a).dot(u)).length<.17]
            mid=lambda t:sum((v.co for v,q in t),V())/len(t); c0,c1=mid([q for q in leg if .28<q[1]<.4]),mid([q for q in leg if .72<q[1]<.84]); ax=(c1-c0).normalized() # through the middle of the flesh, not of the bone
            for v,t in leg: d=v.co-c0; d-=ax*d.dot(ax); v.co-=d*((1-S['thigh'])*ss(-.02,.2,t)*(1-ss(.84,1.04,t)))
    if 'trap' in S: # from the neck to the shoulder in a level line: this many metres lower where it stood highest, nothing at the shoulder itself
        sh=J['upperarm_l'][0]; nk=J['neck_01'][0]; X=sh.x
        for v in body_:
            x=abs(v.co.x)/X; up=ss(-.1,.45,v.normal.z)*ss(sh.z-.02,sh.z+.03,v.co.z)*(1-ss(nk.z+.035,nk.z+.075,v.co.z)); v.co.z-=S['trap']*up*ss(.22,.46,x)*(1-ss(.62,1.06,x))
    ly=bm.verts.layers.float.new('eye')
    for v in bm.verts: v[ly]=float(any(q in v[dl] for q in eye) and body not in v[dl])
    bm.to_mesh(me); bm.free(); r.hide_render=True; h.hide_render=True; h.hide_set(True)
    for p in me.polygons: p.use_smooth=True
    return o,J
def measure(o,J):
    P=np.array([v.co for v in o.data.vertices]); lo,hi=P[:,2].min(),P[:,2].max(); H=hi-lo; core=np.abs(P[:,0])<J['upperarm_l'][0].x*1.0
    w=lambda z,c=True:(lambda q:(q[:,0].max()-q[:,0].min(),q[:,1].max()-q[:,1].min()))(P[(np.abs(P[:,2]-z)<.012)&(core if c else np.abs(P[:,0])<.5)])
    hip,neck=J['thigh_l'][0].z,J['neck_01'][0].z; zs=np.linspace(hip+.04,J['spine_03'][0].z+.05,24); wa=min(zs,key=lambda z:w(z)[0]); hz=max(np.linspace(hip-.1,hip+.1,16),key=lambda z:w(z,0)[0]); chest=max(np.linspace(wa,J['upperarm_l'][0].z-.05,16),key=lambda z:w(z)[1])
    crot=[z for z in np.linspace(hip-.16,hip+.02,40) if ((np.abs(P[:,2]-z)<.008)&(np.abs(P[:,0])<.008)).any()]; face=P[(np.abs(P[:,0])<.01)&(P[:,2]>J['head'][0].z-.05)]
    sh=2*J['upperarm_l'][0].x; print(o.name,'height %.3f'%H,'shoulder joints %.3f'%(sh/H),'waist %.3f'%(w(wa)[0]/H),'hips %.3f'%(w(hz,0)[0]/H),'waist/hips %.2f'%(w(wa)[0]/w(hz,0)[0]),'chest wide %.3f deep %.3f'%(w(chest)[0]/H,w(chest)[1]/H),'waist deep %.3f'%(w(wa)[1]/H),'waist at %.2f'%((hi-wa)/H),'crotch at %.2f'%((hi-min(crot))/H if crot else 0),'neck joint y %.3f head %.3f chest %.3f hip %.3f'%tuple(J[n][0].y for n in('neck_01','head','spine_03','thigh_l')))
def paint(o,J,who):
    s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; n=len(me.vertices)
    P=np.empty(n*3,'f'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3).astype('d'); N=np.empty(n*3,'f'); me.vertices.foreach_get('normal',N); N=N.reshape(-1,3).astype('d'); E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2)
    eye=np.empty(n,'f'); me.attributes['eye'].data.foreach_get('value',eye); hw=muscles.Body(P,[tuple(p.vertices) for p in me.polygons],J)
    if spec.WHO[who].get('much'):
        D=muscles.lay(P,N,E,[tuple(p.vertices) for p in me.polygons],J,who,spec.WHO[who]['much'])*(eye<.5); P+=N*D[:,None]; me.vertices.foreach_set('co',P.astype('f').ravel()); me.update()
    hip,wz,nz,sh=J['thigh_l'][0].z,J['spine_01'][0].z,J['neck_01'][0].z,J['upperarm_l'][0]; x=np.abs(P[:,0]); z=P[:,2]
    low=np.minimum(np.minimum(wz-.03-z,z+.4*np.maximum(x-.1,0)-hip+.115),.4-x); top=np.minimum(np.minimum(z-wz+.04,sh.x*.84+np.maximum(sh.z-.13-z,0)*1.6-x),nz+.012-z); sd=np.maximum(low,top) if who[0]=='f' else low; sd[eye>.5]=-1
    for nm,q in(('sd',sd),('ey',eye)): at=me.attributes.new(nm,'FLOAT','POINT'); at.data.foreach_set('value',q.astype('f'))
    m=bpy.data.materials.new('clay'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.46; new=nt.nodes.new
    def attr(n): a=new('ShaderNodeAttribute'); a.attribute_name=n; return a.outputs['Fac']
    mr=new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.0008; mr.inputs[2].default_value=.0008; nt.links.new(attr('sd'),mr.inputs[0])
    mix=new('ShaderNodeMix'); mix.data_type='RGBA'; mix.inputs[6].default_value=(.36,.33,.3,1); mix.inputs[7].default_value=(.045,.05,.06,1); nt.links.new(mr.outputs[0],mix.inputs[0]); mx=new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[7].default_value=(.6,.6,.6,1); nt.links.new(mix.outputs[2],mx.inputs[6]); nt.links.new(attr('ey'),mx.inputs[0]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    me.materials.clear(); me.materials.append(m)
    for p in me.polygons: p.use_smooth=True; p.material_index=0
def light():
    sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.2,.21,.23,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
CAM={'front':0,'l34':38,'side':90,'back':180,'b34':142}
def shoot(o,name,view,tgt,scale,res):
    sc=bpy.context.scene; a=math.radians(CAM[view]); D=lambda q,e:V((math.sin(math.radians(q))*math.cos(math.radians(e)),-math.cos(math.radians(q))*math.cos(math.radians(e)),math.sin(math.radians(e))))
    for l in [x for x in sc.objects if x.type in('LIGHT','CAMERA')]: bpy.data.objects.remove(l)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co; c.type='ORTHO'; c.ortho_scale=scale; co.location=V(tgt)+D(CAM[view],2)*5; co.rotation_euler=(V(tgt)-co.location).to_track_quat('-Z','Y').to_euler()
    for q,e,en,sz in((-58,48,210,.9),(75,20,60,1.6),(165,40,170,1.),(-120,10,60,1.2)):
        l=bpy.data.lights.new('l','AREA'); l.energy=en; l.size=sz; lo=bpy.data.objects.new('l',l); sc.collection.objects.link(lo); lo.location=V((0,0,1.1))+D(CAM[view]+q,e)*3.2; lo.rotation_euler=(V((0,0,1.1))-lo.location).to_track_quat('-Z','Y').to_euler()
    sc.render.resolution_x,sc.render.resolution_y=res; sc.render.filepath='%s_%s_%s.png'%(OUT,name,view); bpy.ops.render.render(write_still=True)
def dump(o,J,w):
    me=o.data; n=len(me.vertices); P=np.empty(n*3,'f'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); eye=np.empty(n,'f'); me.attributes['eye'].data.foreach_get('value',eye)
    keep=(P[:,2]>J['upperarm_l'][0].z-.24)&(np.abs(P[:,0])<.36); F=[p.vertices[:] for p in me.polygons]; F=[f for f in F if all(keep[i] for i in f)]; use=np.unique(np.array([i for f in F for i in f])); m=-np.ones(n,int); m[use]=np.arange(len(use))
    T=np.array([[m[f[0]],m[f[k]],m[f[k+1]]] for f in F for k in range(1,len(f)-1)],'u4'); Q=P[use]; Q=np.stack([Q[:,0],Q[:,2],-Q[:,1]],1).astype('f4')
    ex=np.zeros((n,3),'f4')
    for c,nm in enumerate(('lips','ears','scalp')):
        gi={g.index for g in o.vertex_groups if g.name.split('.')[0]==nm}
        for v in me.vertices:
            for q in v.groups:
                if q.group in gi: ex[v.index,c]=max(ex[v.index,c],q.weight)
    print('marked',(ex[use]>.5).sum(0))
    import json; hd=json.dumps(dict(n=len(use),t=len(T),J={k:[J[k][0].x,J[k][0].z,-J[k][0].y] for k in('head','neck_01','upperarm_l')},top=float(P[:,2].max()),low=float(P[:,2].min()))).encode(); hd+=b' '*((4-len(hd)%4)%4)
    open('head-%s.bin'%w,'wb').write(np.uint32(len(hd)).tobytes()+hd+Q.tobytes()+eye[use].astype('f4').tobytes()+ex[use].tobytes()+T.tobytes()); print(w,len(use),'corners',len(T),'triangles')
if __name__=='__main__':
    A=sys.argv[sys.argv.index('--')+1:]; OUT=A[0]; WHO=(A[1] if len(A)>1 else 'm,f').split(','); VIEWS=(A[2] if len(A)>2 else 'l34,front,side,back').split(','); SIZE=int(A[3]) if len(A)>3 else 1000
    bpy.ops.wm.read_homefile(use_empty=True); sc=bpy.context.scene
    light(); sc.render.engine='CYCLES'; sc.cycles.samples=32; sc.cycles.use_denoising=True; sc.view_settings.view_transform='AgX'
    try:
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(q,'use',q.type=='METAL') for q in p.devices]; sc.cycles.device='GPU'
    except Exception as e: print('cpu',e)
    objs={}
    for w in WHO: objs[w]=make(w)
    import pickle; pickle.dump({w:dict(P=np.array([v.co for v in o.data.vertices]),F=[tuple(p.vertices) for p in o.data.polygons],J={k:(tuple(a),tuple(b)) for k,(a,b) in J.items()}) for w,(o,J) in objs.items()},open(OUT+'.pkl','wb'))
    for w,(o,J) in objs.items(): measure(o,J); paint(o,J,w); dump(o,J,w)
    if VIEWS==['none']: sys.exit()
    for w,(o,J) in objs.items():
        for q,_ in objs.values(): q.hide_render=q is not o
        H=max(v.co.z for v in o.data.vertices); lo=min(v.co.z for v in o.data.vertices)
        for v in VIEWS:
            if v=='head': shoot(o,'head','side',(0,J['head'][0].y,J['head'][0].z+.02),.62,(520,520)); os.replace('%s_head_side.png'%OUT,'%s_%s_headside.png'%(OUT,w)); shoot(o,'head','l34',(0,J['head'][0].y,J['head'][0].z+.02),.62,(520,520)); os.replace('%s_head_l34.png'%OUT,'%s_%s_head34.png'%(OUT,w)); shoot(o,'head','front',(0,J['head'][0].y,J['head'][0].z+.02),.62,(520,520)); os.replace('%s_head_front.png'%OUT,'%s_%s_headfront.png'%(OUT,w)); continue
            narrow=v=='side'; shoot(o,w,v,(0,0,.93),2.0,(SIZE*44//100 if narrow else SIZE,SIZE))
