import bpy,sys; sys.path.insert(0,'work'); from pose import *; from view import sheet
bpy.ops.wm.open_mainfile(filepath='work/a.blend')
rig=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; h=[o for o in bpy.data.objects if o.type=='MESH'][0]
rig.hide_render=True; R,pos=pose(rig,SPORT)
for n in ('pelvis','neck_01','head','calf_l','foot_l','upperarm_l','lowerarm_l','hand_l'): p=pos[n]; print(n,'game',round(p.x,3),round(p.z,3),round(-p.y,3))
sheet('work/pose'); bpy.ops.wm.save_as_mainfile(filepath='work/b.blend')
