# 4. Heads and bare hands for people off their bikes: one head that can become anybody's, in the riding pose the
# game binds to, and what each of the model's shapes adds to it. Writes out/folk.bin. Run after people.py:
#   blender -b --python work/folk.py -- out
import sys,json,struct,pickle,bpy,bmesh,math; sys.path.insert(0,'work'); from mhr import *; from people import Lay,back
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT=sys.argv[-1]; A=pickle.load(open('work/shapes.pkl','rb')); shape,par=pickle.load(open('work/people.pkl','rb'))['m']; L=lod(1); F=L['faces']; b=L['base_shape'].astype('d'); x,y,z=b.T; ax=np.abs(x); mr=A['mesh']['plain'].astype('d'); W=A['mesh']['W']; BN=A['mesh']['bones']
def surf(p,s): return back(skin(1,p,s)[0])
ss=lambda a,c,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(c-a),0,1))
# ---- what is where on a face, in the model's own plain pose (cm)
T0=fk(np.zeros(204))[0][0]; C=[T0[JI[k]] for k in('l_eye','r_eye')]; dE=np.min([np.linalg.norm(b-c,axis=1) for c in C],0); fwd=z>11.0
seg=lambda P,Q:(lambda d,l:np.where(True,np.hypot(ax-(P[0]+d[0]*l),y-(P[1]+d[1]*l)),0))((Q[0]-P[0],Q[1]-P[1]),np.clip(((ax-P[0])*(Q[0]-P[0])+(y-P[1])*(Q[1]-P[1]))/((Q[0]-P[0])**2+(Q[1]-P[1])**2),0,1))
line=lambda pts:np.min([seg(p,q) for p,q in zip(pts,pts[1:])],0); front=ss(4,8,z)
E=np.array(sorted({(min(p,q),max(p,q)) for t in F.tolist() for p,q in zip(t,t[1:]+t[:1])})); near=lambda m:(lambda o:(np.add.at(o,E[:,0],m[E[:,1]]),np.add.at(o,E[:,1],m[E[:,0]]),np.clip(o,0,1))[2])(np.zeros(len(b)))
eye=((dE<1.665)&(z>11.0)).astype('d'); lash=np.clip(near(eye),0,1)*(1-eye)
up=155.75+1.0*np.clip(1-(ax/2.8)**2,0,1)**.6; lo=155.75-1.35*np.clip(1-(ax/2.65)**2,0,1)**.7; lip=ss(-.12,.12,up-y)*ss(-.12,.12,y-lo)*(ax<2.8)*ss(11,11.6,z)
brow=ss(.62,.22,line([(1.35,164.75),(2.3,165.05),(3.7,165.35),(5.2,164.9),(5.9,164.35)]))*front; cut=ss(.28,.05,np.abs(y-155.72))*(ax<2.6)*ss(11,11.6,z)
fold=np.maximum(ss(.45,.08,line([(1.95,158.7),(2.7,157.3),(3.25,155.4),(3.2,154.4)])),ss(.42,.08,line([(1.7,161.7),(3.0,160.75),(4.6,161.2)]))*.8)*front; age=np.max([fold]+[ss(.3,.06,line([(5.3,162.9),(6.6,163.6)]))*front*.8,ss(.3,.06,line([(5.3,162.2),(6.7,161.9)]))*front*.8,ss(.3,.05,line([(.45,163.4),(.6,164.9)]))*front],0)
top=np.where(ax<2.9,157.75-.1*ax,156.9+.62*(ax-2.9)); beard=ss(-.25,.35,top-y)*ss(148.2,149.6,y)*ss(1.6,3.2,z)*(1-ss(.35,.0,lo-.35-y)*0)*(1-np.clip(lip*1.4,0,1)); beard*=1-ss(.5,.2,np.hypot(ax,y-157.9))*0
az=np.degrees(np.arctan2(ax,z-3.0)); line_=np.interp(az,[0,25,45,58,72,86,100,120,150,180],[169.6,169.8,169.2,167.0,163.6,161.2,161.0,157.2,154.4,154.0]); earz=ss(1.05,.8,np.sqrt(((y-161)/3.6)**2+((z-2.2)/2.3)**2))*ss(7.0,7.6,ax); hair=ss(-.35,.45,y-line_)*(1-earz)
flush=np.clip(np.exp(-((ax-4.4)**2+(y-158.9)**2)/5)*front+np.exp(-(ax**2+(y-159.2)**2+(z-15.3)**2)/2.2)+earz*.8,0,1)
# ---- shade that stays: how much sky each corner sees
tree=BVHTree.FromPolygons([Vector(p) for p in b.tolist()],[tuple(int(i) for i in t) for t in F]); fn=np.cross(b[F[:,1]]-b[F[:,0]],b[F[:,2]]-b[F[:,0]]); N=np.zeros_like(b); [np.add.at(N,F[:,k],fn) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]
R_=np.random.default_rng(1).normal(size=(48,3)); R_/=np.linalg.norm(R_,axis=1)[:,None]
def sky(ix,reach=7.):
    o=np.ones(len(b))
    for i in ix: d=R_*np.sign(R_@N[i])[:,None]; p=Vector(b[i]+N[i]*.06); o[i]=1-sum((d[k]@N[i])*2*(tree.ray_cast(p,Vector(d[k]),reach)[0] is not None) for k in range(48))/48
    return np.clip(o,0,1)
def part(keep,weight,tris,base,comps,name,fac=1.):
    # cut the piece out, thin it where nothing happens, and look up where each corner left lies on the full one
    FF=F[keep[F].all(1)]; par_=list(range(len(b)))
    def find(i):
        while par_[i]!=i: par_[i]=par_[par_[i]]; i=par_[i]
        return i
    for t in FF.tolist(): par_[find(t[1])]=find(t[0]); par_[find(t[2])]=find(t[0])
    cnt={}; [cnt.__setitem__(find(t[0]),cnt.get(find(t[0]),0)+1) for t in FF.tolist()]; big=max(cnt.values()); sizes=sorted(cnt.values()); FF=np.array([t for t in FF.tolist() if cnt[find(t[0])]>big*.02]); print(name,'islands',sizes[-6:],end=' ')
    ix=np.unique(FF); m=np.full(len(b),-1); m[ix]=np.arange(len(ix)); me=bpy.data.meshes.new(name); me.from_pydata(base[ix].tolist(),[],[tuple(int(m[i]) for i in t) for t in FF]); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); g=o.vertex_groups.new(name='w')
    for k,i in enumerate(ix): g.add([k],float(weight[i]),'REPLACE')
    d=o.modifiers.new('d','DECIMATE'); d.ratio=tris/len(FF); d.vertex_group='w'; d.vertex_group_factor=fac; d.use_collapse_triangulate=True; q=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); P=np.array([v.co for v in q.vertices],'d'); T=np.array([tuple(f.vertices) for f in q.polygons]); I,B=Lay(base,[tuple(int(i) for i in t) for t in FF])(P); print(name,len(P),'corners',len(T),'tris'); return P,T,I,B
bpy.ops.wm.read_homefile(use_empty=True)
ride=par['ride']; P0=surf(ride,shape); at=lambda I,B,V_:np.einsum('ni,ni...->n...',B,V_[I]); game=lambda P:np.stack([P[:,0],P[:,2],-P[:,1]],1)
KEEP=[0,1,2,3]+list(range(20,40)); FACES=dict(stern=(45,46),smile=(77,78),blink=(57,58),wide=(113,114),grim=(85,86),raise_=(55,56)); names=['s%d'%k for k in KEEP]+[k.strip('_') for k in FACES]
# The model makes a longer neck or a taller body out of some of these: in the game the joints stay where they are, so
# whatever a shape does to the head's joint and to the neck's is taken off again
jn=lambda s:skin(1,ride,s)[1][[JI['c_head'],JI['c_neck']]]; wh=W[:,BN.index('head')] if 'head' in BN else np.zeros(len(b)); wh=np.maximum(wh,ss(150.5,154.,y)); J0=jn(shape)
def step(which): # what one of the model's shapes does, in this pose
    s=np.zeros(117); s[:45]=shape; [s.__setitem__(k,s[k]+1) for k in which]; m=back(jn(s))-back(J0); return surf(ride,s)-P0-wh[:,None]*m[0]-(1-wh[:,None])*m[1]
D=[step([k]) for k in KEEP]+[step(k) for k in FACES.values()]
def vn(q): f_=np.cross(q[F[:,1]]-q[F[:,0]],q[F[:,2]]-q[F[:,0]]); M=np.zeros_like(q); [np.add.at(M,F[:,k],f_) for k in range(3)]; return M/np.maximum(np.linalg.norm(M,axis=1),1e-9)[:,None]
VN=vn(P0)
# ---- the head: down to where a collar hides it
keep=(mr[:,2]>1.478)&(np.abs(mr[:,0])<.105); fine=np.clip(ss(8,11,z)*ss(149.5,151,y)*ss(167.5,166,y)*ss(6.6,5.2,ax)+eye+lash,0,1); eyes_=np.clip(near(near(eye+lash)),0,1); mouth=ss(3.3,2.9,ax)*ss(153.9,154.4,y)*ss(157.4,156.9,y)*ss(11,11.6,z); wt=np.clip(.62-(.05*front+.12*earz+.2*fine+.62*np.maximum(eyes_,np.maximum(mouth,brow*.8))),.0,1)
P,T,I,B=part(keep,wt,3400,P0,D,'head',2.); hw=at(I,B,W); under=ss(1.560,1.530,at(I,B,mr)[:,2]); nn=at(I,B,VN); P=P-nn*under[:,None]*.005
ao=sky(np.nonzero(near(keep.astype('d'))>0)[0])
def finish(P,T,I,B): return dict(P=game(P),T=T,D=[game(at(I,B,d)) for d in D],W=at(I,B,W),M=np.stack([at(I,B,q) for q in(ao,lip,brow,eye,lash,beard,hair,flush,np.clip(age,0,1),np.clip(cut,0,1))],1),I=I,B=B)
head=finish(P,T,I,B)
# the same again for people further off
P2,T2,I2,B2=part(keep,np.clip(wt*.6+.3,0,1),1100,P0,D,'far head',2.); u2=ss(1.560,1.530,at(I2,B2,mr)[:,2]); far=finish(P2-at(I2,B2,VN)*u2[:,None]*.005,T2,I2,B2)
# where a point of the plain face, in the model's own centimetres, lies in the game's crouch
hv=np.nonzero(y>157)[0]; g0=game(P0[hv]); b0=b[hv]/100; cg,cb=g0.mean(0),b0.mean(0); U,sv,Vt=np.linalg.svd((g0-cg).T@(b0-cb)); Rf=U@np.diag([1,1,np.sign(np.linalg.det(U@Vt))])@Vt; tf=cg-Rf@cb; print('face frame off by mm',1000*np.abs((b0@Rf.T+tf)-g0).max(),'tilt',np.degrees(np.arctan2(Rf[2,1],Rf[1,1]))); FR=np.eye(4); FR[:3,:3]=Rf; FR[:3,3]=tf
# the middle of each eye and how big it is, so that an iris can be set in it; it moves as the skin in front of it does
eyes=[]
for k,c in enumerate(C):
    q=np.nonzero(np.linalg.norm(b-c,axis=1)<1.665)[0]; q=q[z[q]>11.4]; pt=P0[q]; A_=np.c_[2*pt,np.ones(len(pt))]; s=np.linalg.lstsq(A_,(pt**2).sum(1),rcond=None)[0]; r=math.sqrt(s[3]+s[:3]@s[:3]); eyes.append(dict(c=game(s[None,:3])[0].round(5).tolist(),r=round(r,5),d=[game(d[q].mean(0)[None])[0].round(6).tolist() for d in D])); print('eye',eyes[-1]['c'],r,len(q))
# ---- a bare hand, half open. The right one is its mirror
rest,fist=par['rest'],par['ride']; lax=fist.copy(); fing=[i for i in range(68,122)]; lax[fing]=rest[fing]+.42*(fist[fing]-rest[fing]); PH=surf(lax,shape); hnd=sum(W[:,i] for i,n in enumerate(BN) if n.endswith('_l') and (n[:-2]=='hand' or n.split('_')[0] in('index','middle','ring','pinky','thumb'))); el,wr=[np.array(A['m']['Jride'][n][0]) for n in('lowerarm_l','hand_l')]; t=((P0-el)@(wr-el))/((wr-el)@(wr-el))
keep=(mr[:,0]>0)&(hnd>.02)&(t>.80)|(mr[:,0]>0)&(W[:,BN.index('lowerarm_l')]>.5)&(t>.80); P,T,I,B=part(keep,np.full(len(b),.5),760,PH,[],'hand'); aoh=sky(np.nonzero(keep)[0],3.); hand=dict(P=game(P),T=T,W=at(I,B,W),M=at(I,B,aoh)[:,None]); P,T,I,B=part(keep,np.full(len(b),.5),260,PH,[],'far hand'); fhand=dict(P=game(P),T=T,W=at(I,B,W),M=at(I,B,aoh)[:,None])
# ---- file
KN=['pelvis','spine_01','spine_02','spine_03','neck_01']+[q+s for s in('_l','_r') for q in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]+['head']
def home(n):
    if n in KN: return KN.index(n)
    s=n[-2:]; return KN.index(('hand' if n.split('_')[0] in('index','middle','ring','pinky','thumb') else 'foot')+s) if s in('_l','_r') else 0
blob=b''
def push(a):
    global blob; blob+=b'\0'*((4-len(blob)%4)%4); o=len(blob); blob+=a.tobytes(); return o
def four(w):
    ji=np.zeros((len(w),4),'u1'); we=np.zeros((len(w),4),'u1'); H=np.zeros((len(w),len(KN))); [np.add.at(H,(slice(None),home(n)),w[:,i]) for i,n in enumerate(BN)]
    for i in range(len(w)): k=np.argsort(-H[i])[:4]; v=np.round(255*H[i][k]/H[i][k].sum()).astype(int); v[0]+=255-v.sum(); ji[i]=np.where(v>0,k,0); we[i]=v
    return push(ji),push(we)
def out(p):
    ji,we=four(p['W']); d=dict(n=len(p['P']),i=p['T'].size,pos=push(np.round(p['P']/2*32767).astype('<i2')),ix=push(p['T'].astype('<u2')),ji=ji,we=we,k=p['M'].shape[1],m=push(np.round(np.clip(p['M'],0,1)*255).astype('u1')))
    if 'D' in p: d['more']=[[push(np.round(q/max(1e-5,np.abs(q).max())*127).astype('i1')),round(float(np.abs(q).max()),6)] for q in p['D']]
    return d
hd=json.dumps(dict(bones=KN,head=[out(head),out(far)],hand=[out(hand),out(fhand)],frame=FR.T.ravel().round(6).tolist(),shapes=names,eyes=eyes)).encode(); hd+=b' '*((4-(len(hd)+4)%4)%4); open(OUT+'/folk.bin','wb').write(struct.pack('<I',len(hd))+hd+blob); print('folk.bin',4+len(hd)+len(blob)); pickle.dump(dict(head=head,far=far,hand=hand,frame=FR,eyes=eyes,names=names),open('work/folk.pkl','wb'))
