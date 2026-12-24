# riding pose. G() turns game axes (x left, y up, z forward) into Blender's
import bpy, math, sys
from mathutils import Vector as V, Matrix as M, Quaternion as Q
G=lambda x,y,z: V((x,-z,y))
def basis(d,p):
    d=d.normalized(); s=d.cross(p).normalized(); p2=s.cross(d)
    return M((s,p2,d)).transposed()
def solve(H,F,pole,a,b):
    D=F-H; L=min(D.length,a+b-1e-3); d=D.normalized(); c=(a*a+L*L-b*b)/(2*a*L); t=math.acos(max(-1,min(1,c)))
    p=(pole-d*pole.dot(d)).normalized(); return H+d*(math.cos(t)*a)+p*(math.sin(t)*a), H+d*L
def pose(rig, T):
    B=rig.data.bones; P=rig.pose.bones; R={}   # bone -> 3x3 delta rotation (armature space)
    pos={}
    def put(n,delta,head):
        R[n]=delta; pos[n]=head
        P[n].matrix=M.Translation(head)@(delta@B[n].matrix_local.to_3x3()).to_4x4(); bpy.context.view_layer.update()
    def follow(n,extra=None): # carried by its parent, plus an extra rotation
        p=B[n].parent.name; d=R[p]; h=pos[p]+d@(B[n].head_local-B[p].head_local); put(n,(extra@d) if extra else d,h)
    pit=lambda a: M.Rotation(math.radians(a),3,'X')   # + = lean forward
    d=pit(T['pelvis']); hipmid=(B['thigh_l'].head_local+B['thigh_r'].head_local)/2
    put('pelvis',d,T['hip']-d@(hipmid-B['pelvis'].head_local))
    for n,a in zip(('spine_01','spine_02','spine_03'),T['spine']): follow(n,pit(a))
    follow('neck_01',pit(T['neck'])); follow('head',pit(T['head']))
    for sd,s in (('l',1),('r',-1)):
        follow('clavicle_'+sd,M.Rotation(math.radians(-s*T['shrug']),3,'Z'))
        for up,lo,end,tgt,pole,rp in (('thigh_','calf_','foot_',T['ankle'],T['knee'],V((0,-1,0))),('upperarm_','lowerarm_','hand_',T['wrist'],T['elbow'],V((0,1,-.25)))):
            u,l,e=up+sd,lo+sd,end+sd; m=lambda v:V((v.x*s,v.y,v.z))
            p=B[u].parent.name; H=pos[p]+R[p]@(B[u].head_local-B[p].head_local)
            a=(B[l].head_local-B[u].head_local); b=(B[e].head_local-B[l].head_local)
            K,F=solve(H,m(tgt),m(pole),a.length,b.length)
            # rest bend plane: arms and legs bend about the same hinge they do in life
            hinge=lambda d,pl:basis(d,pl)
            pl=m(pole); r0=rp
            put(u,hinge(K-H,pl)@hinge(a,r0).transposed(),H); put(l,hinge(F-K,pl)@hinge(b,r0).transposed(),K)
        # hand: knuckle line along the bar, fingers forward and down
        h='hand_'+sd; f0=B['middle_01_'+sd].head_local-B[h].head_local; k0=B['index_01_'+sd].head_local-B['pinky_01_'+sd].head_local
        f1=T['handF'].copy(); f1.x*=s; k1=T['handK'].copy(); k1.x*=s
        put(h,basis(f1,k1)@basis(f0,k0).transposed(),pos['lowerarm_'+sd]+R['lowerarm_'+sd]@(B[h].head_local-B['lowerarm_'+sd].head_local))
        ax=(R[h]@k0).normalized()
        for fn in ('index','middle','ring','pinky'):
            for i,a in enumerate(T['curl']): follow('%s_0%d_%s'%(fn,i+1,sd),M.Rotation(math.radians(-a*s),3,ax))
        fw=(R[h]@f0).normalized()
        for i,(a,b) in enumerate(T['thumb']): follow('thumb_0%d_%s'%(i+1,sd),M.Rotation(math.radians(a*s),3,ax)@M.Rotation(math.radians(b*s),3,fw))
        follow('foot_'+sd); q=R['foot_'+sd]
        f0=B['ball_'+sd].head_local-B['foot_'+sd].head_local; f1=T['toe'].copy(); f1.x*=s
        put('foot_'+sd,basis(f1,V((0,0,1)))@basis(f0,V((0,0,1))).transposed(),pos['foot_'+sd]); follow('ball_'+sd)
    return R,pos
SPORT=dict(hip=G(0,.93,-.3),pelvis=30,spine=(7,8,8),neck=-22,head=-24,shrug=14,
  ankle=G(.215,.475,-.29),knee=G(.25,.25,1),toe=G(.03,-.07,.13),
  wrist=G(.262,1.045,.335),elbow=G(.75,-.6,-.1),handF=G(-.1,-.3,.95),handK=G(-1,0,.12),curl=(48,62,38),thumb=((-10,20),(-10,0),(-25,0)))
