import bpy,sys,time; sys.path.insert(0,'work'); from view import sheet
import numpy as np
TAG,BEND,SHR=sys.argv[-3],float(sys.argv[-2]),float(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath='work/c1.blend')
body,suit,glove=[bpy.data.objects[n] for n in ('body','suit','glove')]
def co(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def setco(o,a): o.data.vertices.foreach_set('co',a.astype('f').ravel()); o.data.update()
def nor(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('normal',a); return a.reshape(-1,3)
def restp(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.attributes['rest'].data.foreach_get('vector',a); return a.reshape(-1,3)
def smooth(o,n,w):
    E=np.empty(len(o.data.edges)*2,'i'); o.data.edges.foreach_get('vertices',E); E=E.reshape(-1,2); P=co(o); deg=np.bincount(E.ravel(),minlength=len(P))[:,None]
    fc=np.zeros(len(P)); 
    import bmesh; bm=bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts: fc[v.index]=v.is_boundary
    bm.free(); w=np.where(fc>0,0,w)[:,None]
    for k in range(n):
        for lam in (.6,-.62):  # Taubin: loses detail, keeps volume
            A=np.zeros_like(P); np.add.at(A,E[:,0],P[E[:,1]]); np.add.at(A,E[:,1],P[E[:,0]]); P=P+(A/deg-P)*lam*w
    setco(o,P)
# --- cloth: leather a size too big, settling onto the posed body
nlow=len(suit.data.vertices); hi=suit.copy(); hi.data=suit.data.copy(); hi.name='hi'; bpy.context.collection.objects.link(hi)
m=hi.modifiers.new('s','SUBSURF'); m.levels=1; m.subdivision_type='CATMULL_CLARK'; bpy.context.view_layer.objects.active=hi; bpy.ops.object.modifier_apply(modifier='s')
import bmesh; bm=bmesh.new(); bm.from_mesh(hi.data); bnd=[v.index for v in bm.verts if v.is_boundary]; bm.free(); pg=hi.vertex_groups.new(name='pin'); pg.add(bnd,1.0,'REPLACE')
col=body.modifiers.new('c','COLLISION'); body.collision.thickness_outer=.004; body.collision.cloth_friction=12
c=hi.modifiers.new('cl','CLOTH'); cs=c.settings; cs.quality=5; cs.mass=.5; cs.tension_stiffness=45; cs.compression_stiffness=30; cs.shear_stiffness=25; cs.bending_stiffness=BEND; cs.tension_damping=20; cs.compression_damping=20; cs.shear_damping=15; cs.bending_damping=2; cs.shrink_min=SHR; cs.vertex_group_mass='pin'
c.collision_settings.distance_min=.004; c.collision_settings.collision_quality=2; c.collision_settings.use_self_collision=False
sc=bpy.context.scene; sc.gravity=(0,0,-6); c.point_cache.frame_end=60; t=time.time()
for f in range(1,29): sc.frame_set(f)
print('cloth s',time.time()-t,len(hi.data.vertices)); bpy.ops.object.modifier_apply(modifier='cl')
print('moved',float(np.abs(co(hi)[:nlow]-co(suit)).max()))
smooth(hi,3,np.full(len(hi.data.vertices),.8)); bpy.ops.object.shade_smooth(); setco(suit,co(hi)[:nlow]); 
for o in (body,suit): o.hide_render=True
hi.color=(.35,.33,.3,1); glove.color=(.1,.1,.1,1)
sheet('work/cloth'+TAG,res=640); bpy.ops.wm.save_as_mainfile(filepath='work/c'+TAG+'.blend')
