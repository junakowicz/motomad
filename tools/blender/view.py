import bpy, math
from mathutils import Vector as V
def render(path, views=((3,-1.2,1.3),(0.01,3.2,1.6),(1.2,-3,1.4)), tgt=(0,0.05,.95), res=520, scale=1.35, eng='BLENDER_WORKBENCH'):
    s=bpy.context.scene; s.render.engine=eng; s.render.resolution_x=res; s.render.resolution_y=res
    if eng=='BLENDER_WORKBENCH': s.display.shading.light='STUDIO'; s.display.shading.show_cavity=True; s.display.shading.cavity_type='BOTH'; s.display.shading.show_shadows=True; s.display.shading.color_type='OBJECT'
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; c.type='ORTHO'; c.ortho_scale=scale; fs=[]
    for i,v in enumerate(views):
        o.location=V(tgt)+V(v); o.rotation_euler=(-V(v)).to_track_quat('-Z','Y').to_euler(); s.render.filepath='%s_%d.png'%(path,i); bpy.ops.render.render(write_still=True); fs.append(s.render.filepath)
    return fs
def sheet(path, **k):
    import numpy as np
    fs=render(path,**k); A=[]
    for f in fs:
        im=bpy.data.images.load(f,check_existing=False); w,h=im.size; a=np.empty(w*h*4,'f'); im.pixels.foreach_get(a); A.append(a.reshape(h,w,4))
    a=np.concatenate(A,1); im=bpy.data.images.new('s',a.shape[1],a.shape[0]); im.pixels.foreach_set(a.ravel()); im.filepath_raw=path+'.png'; im.file_format='PNG'; im.save()
