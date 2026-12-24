import bpy,sys,time; sys.path.insert(0,'work'); from view import sheet
import numpy as np
bpy.ops.wm.open_mainfile(filepath='work/b.blend')
rig=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; h=[o for o in bpy.data.objects if o.type=='MESH'][0]
def snap(name):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(h.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if not o.vertex_groups:
        for g in h.vertex_groups: o.vertex_groups.new(name=g.name)
    return o
rig.data.pose_position='REST'; bpy.context.view_layer.update(); rest=snap('rest'); X0=np.empty(len(rest.data.vertices)*3,'f'); rest.data.vertices.foreach_get('co',X0)
rig.data.pose_position='POSE'; bpy.context.view_layer.update(); body=snap('body'); assert len(body.data.vertices)*3==len(X0)
at=body.data.attributes.new('rest','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',X0)
X0=X0.reshape(-1,3); bones=[b.name for b in rig.data.bones]; idx={g.index:g.name for g in body.vertex_groups}
W=np.zeros((len(X0),len(bones)),'f'); bi={n:i for i,n in enumerate(bones)}
for v in body.data.vertices:
    for g in v.groups:
        n=idx.get(g.group)
        if n in bi: W[v.index,bi[n]]=g.weight
s=lambda f: sum((W[:,bi[n]] for n in bones if f(n)),np.zeros(len(X0),'f'))
head=s(lambda n:n=='head'); hand=s(lambda n:n[:-2] in('hand',) or n.split('_')[0] in('index','middle','ring','pinky','thumb')); foot=s(lambda n:n.split('_')[0] in('foot','ball'))
z=X0[:,2]; zlo=.27; arm=np.abs(X0[:,0])>.40
kill=(head>.5)|(z>1.545)|(z<zlo); suitv=~kill&(hand<.6); glovev=(hand>.25)&~kill
bpy.data.objects.remove(rest)
def part(name,mask):
    o=body.copy(); o.data=body.data.copy(); o.name=name; bpy.context.collection.objects.link(o)
    import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not mask[v.index]],context='VERTS')
    # drop stray islands (eyes, lashes)
    seen=set(); best=[]
    isl=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; c=[]; seen.add(v)
        while st:
            q=st.pop(); c.append(q)
            for e in q.link_edges:
                w=e.other_vert(q)
                if w not in seen: seen.add(w); st.append(w)
        isl.append(c)
    big=max(len(c) for c in isl); bmesh.ops.delete(bm,geom=[v for c in isl if len(c)<big*.5 for v in c],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
suit=part('suit',suitv); glove=part('glove',glovev); print('suit',len(suit.data.vertices),'glove',len(glove.data.vertices))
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
r=restp(suit); torso=np.clip((.30-np.abs(r[:,0]))/.06,0,1)*np.clip((r[:,2]-.72)/.1,0,1); smooth(suit,30,.25+.75*torso)
P=co(suit)+nor(suit)*(.010+.004*torso[:,None]); setco(suit,P); smooth(suit,4,np.full(len(P),.5))
smooth(glove,2,np.full(len(glove.data.vertices),.6)); setco(glove,co(glove)+nor(glove)*.0032)
h.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath='work/c1.blend')
