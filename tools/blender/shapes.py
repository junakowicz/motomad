# 1. Eight people on one mesh, each modelled twice: crouched on a bike and standing up.
import bpy,sys,pickle; sys.path.insert(0,'work'); from pose import *; from view import sheet
import numpy as np
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
M_=dict(gender=1.,age=.5,height=.5,proportions=.62); F_=dict(gender=0.,age=.48,height=.585,proportions=.62,cupsize=.45,firmness=.62)
WHO=dict(m=dict(M_,muscle=.74,weight=.5), m_mus=dict(M_,muscle=1.,weight=.68), m_fat=dict(M_,muscle=.12,weight=1.,proportions=.42,age=.62), m_thin=dict(M_,muscle=.4,weight=.08),
         f=dict(F_,muscle=.62,weight=.48), f_mus=dict(F_,muscle=1.,weight=.62), f_fat=dict(F_,muscle=.15,weight=1.,proportions=.42,age=.6,cupsize=.62,firmness=.5), f_thin=dict(F_,muscle=.4,weight=.08,cupsize=.34))
OUT={}
for name,m in WHO.items():
    bpy.ops.wm.read_homefile(use_empty=True)
    d=TargetService.get_default_macro_info_dict(); d.update(m)
    h=HumanService.create_human(macro_detail_dict=d); r=HumanService.add_builtin_rig(h,'game_engine'); bpy.context.view_layer.update(); r.hide_render=True; h.hide_render=False
    mod=[x for x in h.modifiers if x.type=='ARMATURE'][0]
    def snap():
        P=[]
        for pv in (False,True): # plain skinning folds a joint flat, the other kind blows it up: life is in between
            mod.use_deform_preserve_volume=pv; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(h.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
            a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); P.append(a.reshape(-1,3))
        return (P[0]+P[1])/2,me
    B=r.data.bones; o={}
    r.data.pose_position='REST'; o['rest'],me0=snap(); r.data.pose_position='POSE'
    o['Jrest']={b.name:(np.array(b.head_local),np.array(b.tail_local)) for b in B}
    if name=='m':
        gn=[g.name for g in h.vertex_groups]; bones=[b.name for b in B]; bi={n:i for i,n in enumerate(bones)}; W=np.zeros((len(me0.vertices),len(bones)),'f')
        for v in me0.vertices:
            for g in v.groups:
                n=gn[g.group]
                if n in bi: W[v.index,bi[n]]=g.weight
        F=[tuple(p.vertices) for p in me0.polygons]; uvl=me0.uv_layers.active.data; UV=[[tuple(uvl[i].uv) for i in p.loop_indices] for p in me0.polygons]; OUT['mesh']=dict(bones=bones,W=W,faces=F,uv=UV)
    hipz=(o['Jrest']['thigh_l'][0][2]); sh=o['Jrest']['upperarm_l'][0]; al=np.linalg.norm(o['Jrest']['lowerarm_l'][0]-sh)+np.linalg.norm(o['Jrest']['hand_l'][0]-o['Jrest']['lowerarm_l'][0])
    leg=np.linalg.norm(o['Jrest']['calf_l'][0]-o['Jrest']['thigh_l'][0])+np.linalg.norm(o['Jrest']['foot_l'][0]-o['Jrest']['calf_l'][0])
    H=.09+leg*.992; k=al/.5166
    # as poseFolk() in townsfolk.js stands: feet under the hips, arms hanging
    STAND=dict(hip=G(0,H,0),pelvis=0,spine=(0,0,0),neck=0,head=0,shrug=-7,ankle=G(.105,.09,-.02),knee=G(.22,.1,1),toe=G(.03,-.07,.13),wrist=None,elbow=G(.35,-.1,-1),handF=G(.05,-1,.12),handK=G(-.25,-.1,1),curl=(25,30,20),thumb=((0,10),(0,0),(0,0)))
    for tag,T in(('ride',SPORT),('stand',STAND)):
        if tag=='stand': # where the shoulder will be, then the hand below it
            T['wrist']=G(.4,1,0); R,pos=pose(r,T); p=pos['upperarm_l']; T['wrist']=V((p.x+.085*k,p.y-.045*k,p.z-.497*k))
        R,pos=pose(r,T); o[tag],_=snap(); PB=r.pose.bones
        o['J'+tag]={b.name:(np.array(PB[b.name].head),np.array(PB[b.name].tail)) for b in B}; o['T'+tag]={b.name:np.array(PB[b.name].matrix@b.matrix_local.inverted()) for b in B}
        sheet('work/%s_%s'%(tag,name),views=((0,-4,.0 if tag=='stand' else .6),(4,0,.0),(0,4,0 if tag=='stand' else .8)),tgt=(0,0,.88),res=420,scale=1.95 if tag=='stand' else 1.5)
    OUT[name]=o; print(name,'height %.3f'%(o['rest'][:,2].max()-o['rest'][:,2].min()),'leg %.3f arm %.3f'%(leg,al),{n:[round(float(x),3) for x in (o['Jride'][n][0][0],o['Jride'][n][0][2],-o['Jride'][n][0][1])] for n in('pelvis','spine_03','neck_01','upperarm_l','calf_l')})
pickle.dump(OUT,open('work/shapes.pkl','wb'))
