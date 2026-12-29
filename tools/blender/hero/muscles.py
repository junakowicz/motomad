# Muscles laid on a figure standing in a T: each is a line on the skin with a width and a height, drawn between landmarks of that very body.
# Where two meet, the higher one wins, which leaves the crease between them.
import numpy as np, math
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
class Body:
    def __init__(s,P,F,J):
        s.P=P; s.J=J; s.b=BVHTree.FromPolygons([V(p) for p in P.tolist()],F); s.z0=J['thigh_l'][0].z; s.z1=J['neck_01'][0].z; s.H=P[:,2].max()-P[:,2].min(); s.k=s.H/1.9; s.sx=J['upperarm_l'][0].x
        s.hw={}
        for i in range(-6,24):
            z=s.z0+(s.z1-s.z0)*i/20; h=s.b.ray_cast(V((0,s.axis(i/20),z)),V((1,0,0)))[0]; s.hw[i]=min(h.x if h else .2,s.sx*1.02)
    def axis(s,t): # where the middle of the trunk is, front to back
        a,b=s.J['thigh_l'][0].y,s.J['neck_01'][0].y; return a+(b-a)*t+.0+(.0)
    def half(s,t): i=max(-6,min(22,t*20)); a=int(math.floor(i)); f=i-a; return s.hw[a]*(1-f)+s.hw[a+1]*f
    def z(s,t): return s.z0+(s.z1-s.z0)*t
    def F(s,u,t,m=1,d=-1): # on the front (d -1) or the back (1): u 0 the middle, 1 the flank; t 0 the hip joints, 1 the base of the neck
        o=V((m*u*s.half(t),s.axis(t),s.z(t))); h=s.b.ray_cast(o,V((0,d,0)))[0]; return h or o
    def K(s,u,t,m=1): return s.F(u,t,m,1)
    def T(s,a,t,m=1): # round the trunk: 0 the front, 90 the flank, 180 the back
        a=math.radians(a); o=V((0,s.axis(t),s.z(t))); h=s.b.ray_cast(o,V((m*math.sin(a),-math.cos(a),0)))[0]; return h or o
    def L(s,bone,t,a,m=1): # round a limb: 0 the front, 90 the top of an arm or the outside of a leg, 180 the back
        A,B=s.J[bone+('_l' if m>0 else '_r')]; nxt={'upperarm':'lowerarm','lowerarm':'hand','thigh':'calf','calf':'foot'}[bone]+('_l' if m>0 else '_r'); B=s.J[nxt][0]; o=A+(B-A)*t; ax=(B-A).normalized(); arm=bone.endswith('arm'); fr=V((0,-1,0)); ou=V((0,0,1)) if arm else V((m,0,0))
        fr=(fr-ax*fr.dot(ax)).normalized(); ou=(ou-ax*ou.dot(ax)).normalized(); a=math.radians(a); h=s.b.ray_cast(o,fr*math.cos(a)+ou*math.sin(a))[0]; return h or o
    def N(s,a,t,m=1): # round the neck, 0 its base, 1 the head joint
        A,B=s.J['neck_01'][0],s.J['head'][0]; o=A+(B-A)*t; a=math.radians(a); h=s.b.ray_cast(o,V((m*math.sin(a),-math.cos(a),0)))[0]; return h or o
def stroke(P,N,pts,w,h,p,face=.15): # how far this one lifts every point
    pts=[np.array(q) for q in pts]; n=len(pts); W=np.interp(np.arange(n),np.linspace(0,n-1,len(w)),w); Hh=np.interp(np.arange(n),np.linspace(0,n-1,len(h)),h); lo=np.min(pts,0)-max(w); hi=np.max(pts,0)+max(w); ix=np.nonzero(((P>lo)&(P<hi)).all(1))[0]; out=np.zeros(len(P)); Q=P[ix]; best=np.zeros(len(ix))
    if len(ix)==0: return out
    cen=np.mean(pts,0)
    for i in range(n-1):
        a,b=pts[i],pts[i+1]; ab=b-a; t=np.clip(((Q-a)@ab)/max(ab@ab,1e-9),0,1); c=a+t[:,None]*ab; d=np.linalg.norm(Q-c,axis=1); ww=W[i]+(W[i+1]-W[i])*t; hh=Hh[i]+(Hh[i+1]-Hh[i])*t; r=np.clip(d/np.maximum(ww,1e-4),0,1); best=np.maximum(best,hh*(1-r**2)**p)
    # only the side it lies on
    j=[np.argmin(((Q-q)**2).sum(1)) for q in pts]; nn=N[ix][j].mean(0); nn/=np.linalg.norm(nn)+1e-9; best*=np.clip((N[ix]@nn-face+.25)/.25,0,1); out[ix]=best; return out
def curve(pts,k=5): # through the points, smooth
    P=[pts[0]*2-pts[1]]+list(pts)+[pts[-1]*2-pts[-2]]; o=[]
    for i in range(1,len(P)-2):
        for q in range(k):
            t=q/k; a,b,c,d=P[i-1],P[i],P[i+1],P[i+2]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return o+[P[-2]]
def chart(B,who):
    man=who[0]=='m'; k=B.k; O=[]
    def add(name,pts,w,h,p=.9,face=.15): O.append((name,curve([V(q) for q in pts]) if len(pts)>2 else [pts[0].lerp(pts[1],i/5) for i in range(6)],[x*k for x in w],[x*k for x in h],p,face))
    for m in(1,-1):
        F=lambda u,t:B.F(u,t,m); K=lambda u,t:B.K(u,t,m); T=lambda a,t:B.T(a,t,m); L=lambda b,t,a:B.L(b,t,a,m); N=lambda a,t:B.N(a,t,m)
        # shoulder: three heads
        add('delt front',[F(.84,.86),L('upperarm',.08,35),L('upperarm',.38,30)],[.03,.042,.016],[.004,.013,.0])
        add('delt side',[L('upperarm',.03,84),L('upperarm',.18,84),L('upperarm',.44,62)],[.036,.046,.014],[.008,.017,.0])
        add('delt rear',[K(.9,.83),L('upperarm',.1,140),L('upperarm',.38,118)],[.034,.042,.014],[.004,.013,.0])
        add('acromion',[K(.62,.95),L('upperarm',-.16,95),L('upperarm',.02,95)],[.036,.04,.03],[.004,.02,.008],1.3)
        # upper arm, forearm
        add('biceps',[L('upperarm',.36,12),L('upperarm',.64,14),L('upperarm',.93,8)],[.02,.034,.014],[.0,.014,.0])
        add('brachialis',[L('upperarm',.5,62),L('upperarm',.74,60),L('upperarm',.98,50)],[.012,.02,.012],[.0,.006,.0])
        add('triceps long',[L('upperarm',.2,215),L('upperarm',.5,212),L('upperarm',.82,196)],[.026,.036,.014],[.002,.013,.0])
        add('triceps side',[L('upperarm',.3,140),L('upperarm',.52,142),L('upperarm',.76,158)],[.02,.03,.012],[.0,.012,.0])
        add('brachiorad',[L('upperarm',.86,52),L('lowerarm',.16,44),L('lowerarm',.52,30)],[.016,.03,.012],[.0,.01,.0])
        add('extensors',[L('lowerarm',.02,112),L('lowerarm',.26,118),L('lowerarm',.66,110)],[.018,.03,.012],[.0,.009,.0])
        add('flexors',[L('lowerarm',.02,-28),L('lowerarm',.26,-34),L('lowerarm',.7,-20)],[.018,.034,.012],[.0,.009,.0])
        # neck, collar
        add('sterno',[N(105,.98),N(62,.55),F(.1,.91)],[.013,.014,.01],[.002,.007,.003])
        add('clavicle',[F(.12,.9),F(.42,.925),F(.84,.92)],[.009,.009,.01],[.004,.0045,.003],.6)
        add('trap top',[N(150,.62),K(.3,.97),K(.74,.93)],[.034,.044,.03],[.004,.011,.002])
        if man:
            pass # the chest is a plate, see plate()
        else:
            add('pec upper',[F(.14,.83),F(.45,.81),L('upperarm',.12,-8)],[.024,.036,.018],[.002,.006,.003])
        # belly: two rows of four, the flank, the line down to the hip
        for i,(t,w,h) in enumerate(((.5,.031,.011),(.395,.032,.012),(.29,.031,.011))): add('abs%d'%i,[F(.15,t),F(.42,t+.004)],[w,w*.94],[h,h*.9],.5)
        add('abs low',[F(.2,.2),F(.2,.09),F(.12,-.02)],[.042,.036,.018],[.0095,.008,.002],.7)
        for i,(t,a) in enumerate(((.57,68),(.51,64),(.45,61),(.39,59))): add('serratus%d'%i,[T(a+22,t+.05),T(a,t),T(a-11,t-.02)],[.013,.015,.008],[.003,.0075,.0],.6)
        add('oblique',[T(80,.4),T(72,.28),T(62,.19)],[.036,.046,.03],[.003,.006,.005],1.3)
        add('hip line',[T(84,.13),T(52,.09),F(.42,.0),F(.22,-.06)],[.018,.015,.013,.01],[.0,.005,.0045,.0],.8)
        # back
        add('trap mid',[K(.1,.88),K(.34,.82),K(.74,.83)],[.036,.042,.022],[.006,.012,.004])
        add('trap low',[K(.36,.76),K(.16,.6),K(.05,.44)],[.034,.03,.012],[.009,.01,.0])
        add('infraspin',[K(.42,.62),K(.62,.7),K(.94,.76)],[.032,.036,.02],[.006,.012,.004])
        add('teres',[K(.58,.55),K(.8,.63),L('upperarm',.12,200)],[.022,.027,.016],[.004,.011,.003])
        add('lat',[L('upperarm',.1,232),T(112,.58),T(126,.43),K(.44,.27),K(.16,.14)],[.022,.05,.054,.04,.014],[.004,.013,.012,.007,.0],1.1)
        add('erector',[K(.17,.44),K(.2,.27),K(.2,.1)],[.022,.032,.022],[.003,.012,.004],.6)
        add('glute',[K(.62,.09),K(.52,-.05),K(.42,-.17)],[.06,.07,.045],[.002,.012 if man else .008,.004],1.3)
        add('glute side',[T(96,.08),T(106,-.03)],[.05,.05],[.004,.004],1.6)
        # leg
        add('rectus',[L('thigh',.1,22),L('thigh',.42,8),L('thigh',.8,2)],[.03,.045,.02],[.003,.018,.0])
        add('vastus out',[L('thigh',.18,66),L('thigh',.52,58),L('thigh',.87,42)],[.034,.048,.022],[.003,.018,.003])
        add('vastus in',[L('thigh',.5,-42),L('thigh',.76,-44),L('thigh',.93,-36)],[.024,.04,.02],[.0,.02,.002])
        add('adductor',[L('thigh',.12,-52),L('thigh',.34,-62),L('thigh',.6,-78)],[.03,.04,.014],[.003,.008,.0])
        add('sartorius',[T(62,.06),L('thigh',.2,2),L('thigh',.5,-40),L('thigh',.86,-82)],[.012,.013,.013,.01],[.003,.004,.004,.0],.6)
        add('ham out',[L('thigh',.24,158),L('thigh',.56,154),L('thigh',.95,132)],[.028,.036,.014],[.002,.011,.003])
        add('ham in',[L('thigh',.24,200),L('thigh',.56,206),L('thigh',.95,228)],[.028,.035,.014],[.002,.011,.003])
        add('calf in',[L('calf',.05,204),L('calf',.24,216),L('calf',.44,214)],[.024,.04,.018],[.002,.017,.0],.62)
        add('calf out',[L('calf',.05,152),L('calf',.21,146),L('calf',.38,148)],[.022,.036,.016],[.002,.014,.0],.62)
        add('soleus',[L('calf',.34,120),L('calf',.5,124),L('calf',.7,150)],[.014,.022,.01],[.0,.006,.0])
        add('shin',[L('calf',.08,38),L('calf',.3,34),L('calf',.62,16)],[.016,.022,.01],[.002,.008,.0])
        add('knee',[L('calf',-.03,0),L('calf',.03,0)],[.034,.026],[.005,.002],1.2)
    return O
def ring(pts,k=10): # a smooth closed line through the points
    n=len(pts); o=[]
    for i in range(n):
        a,b,c,d=[np.array(pts[(i+j)%n]) for j in(-1,0,1,2)]
        for q in range(k): t=q/k; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
def iron(P,N,part,flat=900): # every fold out of one patch of the skin: its corners, how much each of them is to give, the edges between them. Changes P and N
    ix,w,e=part; deg=np.maximum(np.bincount(e.ravel(),minlength=len(ix)),1)[:,None]; mean=lambda Y:np.stack([np.bincount(e[:,0],Y[e[:,1],k],len(ix))+np.bincount(e[:,1],Y[e[:,0],k],len(ix)) for k in range(3)],1)/deg
    Y=P[ix].copy(); M=N[ix].copy()
    for _ in range(flat): Y+=(mean(Y)-Y)*(w*.9)[:,None]
    for _ in range(120): M+=(mean(M)-M)*w[:,None] # and which way is out, likewise
    P[ix]=Y; N[ix]=M/np.maximum(np.linalg.norm(M,axis=1),1e-9)[:,None]
def plate(P,N,E,B,h=(.011,.0135),edge=(.05,.024)): # the chest of a man: one flat sheet a side. First every fold under it is ironed out, then it is laid on. Changes P, returns the height
    H=np.zeros(len(P)); B.chest=[]
    for m in(1,-1):
        F=lambda u,t:B.F(u,t,m); L=lambda t,a:B.L('upperarm',t,a,m)
        O=ring([(q.x*m,q.z) for q in(F(.06,.81),F(.045,.72),F(.09,.61),F(.42,.565),F(.8,.605),F(1.,.69),L(.16,-42),L(.26,0),L(.1,30),F(.8,.845),F(.4,.86))]); X=np.c_[P[:,0]*m,P[:,2]]; lo,hi=O.min(0)-.06,O.max(0)+.06
        ix=np.nonzero(((X>lo)&(X<hi)).all(1)&(N[:,1]<.35)&(P[:,1]<B.axis(.75)+.03))[0]; q=X[ix]; A=O; C=np.roll(O,-1,0); d=np.full(len(ix),9.); ins=np.zeros(len(ix),bool)
        for a,c in zip(A,C):
            ac=c-a; t=np.clip(((q-a)@ac)/max(ac@ac,1e-12),0,1); d=np.minimum(d,np.hypot(*(q-a-t[:,None]*ac).T)); hit=((a[1]>q[:,1])!=(c[1]>q[:,1])); ins^=hit&(q[:,0]<(c[0]-a[0])*(q[:,1]-a[1])/((c[1]-a[1]) or 1e-12)+a[0])
        d=np.where(ins,d,-d); front=np.clip((.35-N[ix,1])/.35,0,1); w=np.clip((d+.01)/.016,0,1); w=w*w*(3-2*w)*front
        loc=-np.ones(len(P),int); loc[ix]=np.arange(len(ix)); e=loc[E]; e=e[(e>=0).all(1)]; B.chest.append((ix,w,e)); iron(P,N,B.chest[-1])
        z=np.clip((q[:,1]-O[:,1].min())/(np.ptp(O[:,1])),0,1); ew=edge[1]+(edge[0]-edge[1])*z; r=1-np.clip(d/ew,0,1); H[ix]=np.maximum(H[ix],(h[1]+(h[0]-h[1])*z)*np.sqrt(np.clip(1-r**2.4,0,1))*(d>0)*front)
    return H
def lay(P,Nn,E,F,J,who,much,chest=None): # returns how far each point goes out along its normal. chest: gets the patches of a man's chest that were ironed
    B=Body(P,F,J); H=plate(P,Nn,E,B) if who[0]=='m' else np.zeros(len(P))
    if chest is not None and who[0]=='m': chest+=B.chest
    for name,pts,w,h,p,face in chart(B,who):
        g=much.get(name.split()[0],much['all']) if name not in much else much[name]; q=stroke(P,Nn,pts,w,[x*g for x in h],p,face); H=np.maximum(H,q)
    deg=np.bincount(E.ravel(),minlength=len(P)).astype('f')
    for _ in range(much.get('soft',3)): # a skin over it all
        a=np.zeros(len(P)); np.add.at(a,E[:,0],H[E[:,1]]); np.add.at(a,E[:,1],H[E[:,0]]); H=H*.45+.55*a/np.maximum(deg,1)
    return H
