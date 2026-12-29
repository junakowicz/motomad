# A woman's outline from the front, row by row, after a drawing, in % of her height (z up from the floor). From the side she keeps the curves
# she was modelled with: drawn from the side as well she came out flat and stiff. Only her thighs are a tenth slimmer there. riders.py calls fit()
# once she stands on the game's bones: the average one is brought to the drawing, and what that took is kept (outline.json) and done to
# her stronger, heavier and thinner sisters, so that they differ from her as much as they did.
import json,os; import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,'d')-a)/(b-a),0,1)) # from a to b, also where b is the lower one
# where the joints go: the trunk a little shorter, the legs longer, arms and feet closer in when she stands
TRUNK,THIGH,CALF=.965,1.01,1.022
STAND=dict(calf=.0462,foot=.0470,lowerarm=.1080,hand=.1250) # how far out each joint is, in heights
# the drawing is a direction, not a mould: how much of the way she goes to it, from the figure of a real woman
SHARE=dict(w=.55,lin=.5,lout=.5,ain=.8,aout=.85,top=.85)
# z, half as wide as this (trunk), or the inner and the outer edge of one leg
BODY=[(80,7.2),(74,7.15),(72.6,6.95),(70,6.1),(68.1,5.15),(67,4.85),(65.8,5.35),(64.1,6.4),(62,7.6),(60,8.2),(57.8,8.6),(54.9,9.35),(52.3,9.8),(50,9.85)]
LEG=[(50,.5,9.85),(46.8,1.1,9.6),(43.6,1.5,9.0),(41.6,1.7,8.7),(38.4,1.65,8.0),(35.2,1.7,7.15),(32,1.8,6.25),(30,1.8,6.15),(28.1,1.8,6.5),(25.5,1.45,7.0),(22.6,.95,7.2),(20,1.0,7.0),(17.8,1.3,6.55),(14.6,1.7,5.9),(12,1.95,5.3),(9.7,2.0,4.9),(7.2,1.8,4.7)]
TOP=[(2.4,84.8),(3.6,84.3),(4.7,83.8),(6,83.2),(7.1,82.85),(8.2,82.8),(9.3,82.5),(9.9,81.9),(10.4,81.0)] # the line from the neck over the shoulder: how far out, how high
ARM=[(81,None,None),(79.4,None,10.8),(76,None,10.75),(72.6,7.35,10.85),(70,7.75,10.8),(67.8,8.2,10.85),(66,8.3,11.2),(64.6,8.2,11.8),(61.3,8.65,12.2),(58.1,9.4,12.4),(54.9,10.3,12.6),(53.6,10.75,12.75)]
ARMDEEP=[(80,5.4),(76,4.9),(72,4.1),(68,3.8),(65,3.7),(62,3.8),(58,3.1),(54,2.8)]
G=np.arange(0,101,1.)
def tab(T,k): q=sorted((t[0],t[k]) for t in T if t[k] is not None); return np.interp(G,[a for a,b in q],[b for a,b in q])
def even(v,n=2,ok=None): # smooth, the gaps filled first
    ok=np.isfinite(v) if ok is None else ok&np.isfinite(v); v=np.interp(G,G[ok],v[ok]); w=np.exp(-.5*(np.arange(-3*n,3*n+1)/n)**2); return np.convolve(np.pad(v,3*n,'edge'),w/w.sum(),'valid')
def rows(Q,wa,head): # Q: % of height. what she measures now
    o={k:np.full(len(G),np.nan) for k in('w','in','out','f','b','ain','aout','af','ab')}; x=np.abs(Q[:,0]); body=(wa<.5)&~head; o['crotch']=float(Q[body&(x<.4)&(Q[:,2]>40)&(Q[:,2]<60),2].min())
    o['top']=[float(Q[(np.abs(x-t[0])<.22)&~head&(Q[:,2]>70),2].max()) for t in TOP]
    for i,z in enumerate(G):
        r=np.abs(Q[:,2]-z)<.45; b=r&body; a=r&(wa>.5)
        if b.sum()>8: o['w'][i]=x[b].max(); o['in'][i]=x[b].min(); o['out'][i]=x[b].max(); o['f'][i]=Q[b,1].min(); o['b'][i]=Q[b,1].max()
        if a.sum()>8: o['ain'][i]=x[a].min(); o['aout'][i]=x[a].max(); o['af'][i]=Q[a,1].min(); o['ab'][i]=Q[a,1].max()
    return o
def inner(Q,wa,o): # a soft curve on the inside of each thigh, from just below where the legs begin to half way down: there they come close to each other. The outside and all below stay
    near,k=.35,ss(49.8,46.,G)*ss(35.,42.5,G); i=np.nan_to_num(even(o['in'],1,G<50)); w=np.nan_to_num(even(o['out'],1,G<50)); d=k*np.maximum(i-near,0); I=lambda v:np.interp(Q[:,2],G,v); x=np.abs(Q[:,0]); a,b=I(i),np.maximum(I(w),1.)
    P=Q.copy(); P[:,0]-=np.sign(Q[:,0])*I(d)*(1-ss(0,.6,(x-a)/np.maximum(b-a,1.)))*(1-ss(.1,.5,wa)); return P
def shin(Q,wa,o): # the inside of the lower leg runs in a nearly straight line from above the knee down into the boot: no calf that swells in towards the other one. The outside comes in a little with it, the side view stays
    i=np.nan_to_num(even(o['in'],1,G<50)); w=np.nan_to_num(even(o['out'],1,G<50)); a,b=[float(np.interp(z,G,i)) for z in(34.,11.)]; line=np.interp(G,[11.,34.],[b,a])-.12*ss(11,20,G)*ss(34,25,G); d=np.maximum(line-i,0)*ss(9.,12.,G)*ss(36.,33.,G); I=lambda v:np.interp(Q[:,2],G,v); x=np.abs(Q[:,0]); u=(x-I(i))/np.maximum(I(w)-I(i),1.)
    P=Q.copy(); P[:,0]+=np.sign(Q[:,0])*I(d)*((1-ss(0,.8,u))-.4*ss(.45,1.,u))*(1-ss(.1,.5,wa)); return P
def aims(o): # what she is to measure: that share of the way from what she does now
    d=dict(w=tab(BODY,1),lin=tab(LEG,1),lout=tab(LEG,2),ain=tab(ARM,1),aout=tab(ARM,2)); h=dict(w=o['w'],lin=o['in'],lout=o['out'],ain=o['ain'],aout=o['aout']); t={k:np.where(np.isfinite(h[k]),h[k]+SHARE[k]*(d[k]-h[k]),d[k]) for k in d}; t['top']=[q+SHARE['top']*(a[1]-q) for a,q in zip(TOP,o['top'])]; return t
def maps(o,once,t): # one step towards the drawing: for every row what to do to x and y of body, leg and arm
    m={}; on=lambda lo,hi:(G>=lo)&(G<=hi); crotch=o['crotch']
    k=t['w']/o['w']; k[G>73]=np.nan; k[G>=77]=1.; m['bk']=even(k,1,on(crotch+1,100)); m['bf']=even(np.where((G>=73)&(G<=80),np.clip(t['w']-o['w'],0,2),0.),1); m['bw']=even(o['w'],1,on(crotch+1,81))
    ok=on(6,crotch-1); c0=(o['in']+o['out'])/2; w0=o['out']-o['in']; c1=(t['lin']+t['lout'])/2; w1=t['lout']-t['lin']; m['lc']=even(c0,1,ok); m['ld']=even(c1-c0,2,ok); m['lk']=even(w1/w0,1,ok); m['crotch']=float(crotch)
    f0,b0=o['f'],o['b']; m['yc']=even((f0+b0)/2,1,on(6,83)); m['yk']=1-.1*ss(24,34,G)*(1-ss(43,52,G)) if once else np.ones(len(G)); m['yd']=np.zeros(len(G))
    ok=on(54,79); c0=(o['ain']+o['aout'])/2; w0=o['aout']-o['ain']; q=on(54,72); wt=t['aout']-t['ain']; kk=np.where(q,wt/w0,np.nan); m['ak']=even(kk,2,q); m['ac']=even(c0,1,ok); out=t['aout']-o['aout']; m['ao']=even(out,1,ok); m['aw']=even(o['aout'],1,ok)
    m['ayc']=even((o['af']+o['ab'])/2,1,on(54,80)); m['ayk']=even(tab(ARMDEEP,1)/(o['ab']-o['af']),2,on(54,80)); return {k:(v.tolist() if hasattr(v,'tolist') else v) for k,v in m.items()}
def front(Q,wa,wh): # where the chest and its sides are, fading out to the back, the belly and the arms
    z=Q[:,2]; t=np.abs(np.arctan2(Q[:,0],-Q[:,1]-1.)); return ss(62.5,67.,z)*(1-ss(81.,85.,z))*(1-ss(1.25,1.9,t))*(1-ss(.2,.7,wa))*(1-ss(.1,.5,wh))
def chest(Q,N,wa,wh,much=1.): # the chest as one even curve, no ridges, no points, no dents: each corner goes onto the round patch that lies best among its neighbours, near by distance and not by how close the corners are. Which way, and how much
    w=front(Q,wa,wh); a=np.nonzero(w>.01)[0]; near=np.nonzero((Q[:,2]>57)&(Q[:,2]<90)&(Q[:,1]<4)&(np.abs(Q[:,0])<13)&(wh<.6))[0]
    q=np.floor((Q[near]+50)/.6).astype(int); _,k=np.unique(q@np.array([1,1000,1000000]),return_inverse=True); k=k.ravel(); n=np.bincount(k); mean=lambda v:np.stack([np.bincount(k,v[near][:,c])/n for c in range(3)],1); P,M=mean(Q),mean(N); M/=np.maximum(np.linalg.norm(M,axis=1),1e-6)[:,None]
    wide=much*(LOW+(HIGH-LOW)*ss(72.5,79.,Q[:,2])); d=np.zeros(len(Q)); e=N.copy()
    for i in range(0,len(a),500):
        k=a[i:i+500]; v=P[None]-Q[k][:,None]; g=np.exp(-.5*(v*v).sum(2)/wide[k][:,None]**2)*ss(-.35,.35,N[k]@M.T); m=g@M; m/=np.linalg.norm(m,axis=1)[:,None]
        g=g*ss(-.2,.5,m@M.T); s=np.cross(m,[0.,0.,1.]); s/=np.linalg.norm(s,axis=1)[:,None]; b=np.cross(m,s); x,y,h=[np.einsum('kni,ki->kn',v,c)/wide[k][:,None] for c in(s,b,m)]
        B=np.stack([np.ones_like(x),x,y,x*x,y*y,x*y],-1); Bg=(B*g[:,:,None]).transpose(0,2,1); d[k]=w[k]*wide[k]*np.linalg.solve(Bg@B+np.eye(6)*1e-4,Bg@h[:,:,None])[:,0,0]; e[k]=m
    return d,e
LOW,HIGH=1.3,2.2 # how evenly, in % of her height: less where it is round below, more on the slope above
def ironed(P,N,D,has): # P,N: the fine surface standing, D: what the muscles add along N. The same with an even chest and no muscles drawn on it
    H=np.ptp(P[:,2]); lo=P[:,2].min(); per=lambda A:np.c_[A[:,:2],A[:,2]-lo]/H*100; D=D*(1-front(per(P),has['wa'],has['wh'])); d,e=chest(per(P+N*D[:,None]),N,has['wa'],has['wh'],.8); return D+d*H/100/np.maximum(np.einsum('ni,ni->n',e,N),.6)
def level(Q,wh,top,to): # brings that line to where it is drawn, less and less of it down to the chest
    x=np.abs(Q[:,0]); X=[t[0] for t in TOP]; d=np.interp(x,[0,1.2]+X+[10.9],[0,0]+[t-q for t,q in zip(to,top)]+[0]); P=Q.copy(); P[:,2]+=.9*d*ss(75.5,81.5,Q[:,2])*(1-ss(.2,.8,wh)); return P
def go(Q,wa,wh,m,much=1.): # Q in %, wa: how much of a corner is arm, wh: head and neck
    I=lambda k:np.interp(Q[:,2],G,m[k]); P=Q.copy(); sg=np.sign(Q[:,0]); x=np.abs(Q[:,0]); z=Q[:,2]; leg=1-ss(m['crotch']-4,m['crotch']+1.5,z)
    bx=x*I('bk')+I('bf')*ss(.55,1.,x/I('bw')); lx=np.maximum(I('lc')+I('ld')+(x-I('lc'))*I('lk'),x*.15); body=bx*(1-leg)+lx*leg; by=I('yc')+I('yd')+(Q[:,1]-I('yc'))*I('yk')
    out=I('aw')+I('ao'); ax=out-(I('aw')-x)*I('ak'); ay=I('ayc')+(Q[:,1]-I('ayc'))*I('ayk'); up=ss(79,83.5,z); ax=ax*(1-up)+x*(1+(np.interp(79,G,m['ao']))/11.)*up; ay=ay*(1-up)+Q[:,1]*up
    a=ss(.15,.85,wa); q=(1-a)*(1-wh); P[:,0]+=much*(sg*((body-x)*q+(ax-x)*a*(1-wh))); P[:,1]+=much*((by-Q[:,1])*q+(ay-Q[:,1])*a*(1-wh)); return P
def lift(Q,wa,crotch,to=51.): # the legs begin where the drawing's do: the flesh between them goes up, little of it further out and next to nothing of her seat and her belly, whose curves are seen from the side
    x=np.abs(Q[:,0]); z=Q[:,2]; L=to-crotch; gz=np.where(z<crotch,np.clip((z-31)/(crotch-31),0,1)**1.5,1-ss(crotch,crotch+13,z)); gx=1-.8*ss(2.5,8.,x); gx=gx*(1-.85*ss(.5,5.,Q[:,1]))*(1-.7*ss(-3.,-5.6,Q[:,1])*ss(crotch-3,crotch+1,z)); P=Q.copy(); P[:,2]+=L*gz*gx*(1-ss(.1,.6,wa)); return P
def aff(R,a,b): X=np.eye(4); X[:3,:3]=R; X[:3,3]=b-R@a; return X
def turn(a,b): v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def joints(J,H,stand): # where each joint goes, and what that does to each bone: a turn, and with the bone's own stretch
    h={b:np.array(q[0],'d') for b,q in J.items()}; n={b:q.copy() for b,q in h.items()}; nk=h['neck_01']; S={}; R={b:np.eye(3) for b in h}
    for b in('pelvis','spine_01','spine_02','spine_03'): n[b]=nk+(h[b]-nk)*TRUNK; S[b]=TRUNK
    for sd,k in(('_l',1),('_r',-1)):
        n['thigh'+sd]=n['pelvis']+h['thigh'+sd]-h['pelvis']; S['thigh'+sd]=THIGH; S['calf'+sd]=CALF
        for a,b in(('thigh','calf'),('calf','foot'),('upperarm','lowerarm'),('lowerarm','hand')):
            d=(h[b+sd]-h[a+sd]); u=d/np.linalg.norm(d); d=d*S.get(a+sd,1.)
            if stand: e=d.copy(); e[0]=k*STAND[b]*H-n[a+sd][0]; e[1]=h[b+sd][1]+STAND.get(b+'_y',0.)*H-n[a+sd][1]; e[2]=-np.sqrt(max((d@d)-e[0]**2-e[1]**2,1e-6)); R[a+sd]=turn(u,e/np.linalg.norm(e)); d=e
            n[b+sd]=n[a+sd]+d
        n['ball'+sd]=n['foot'+sd]+h['ball'+sd]-h['foot'+sd]; R['hand'+sd]=R['lowerarm'+sd]
        for b in h:
            if b.split('_')[0] in('index','middle','ring','pinky','thumb') and b.endswith(sd): R[b]=R['hand'+sd]; n[b]=n['hand'+sd]+R[b]@(h[b]-h['hand'+sd])
    KID=dict(pelvis='spine_01',spine_01='spine_02',spine_02='spine_03',spine_03='neck_01',thigh='calf',calf='foot'); X={}; T={}; O={}
    for b in h:
        kd=KID.get(b[:-2] if b[-2:] in('_l','_r') else b); M=R[b]
        if b in S: u=h[kd+(b[-2:] if b[-2:] in('_l','_r') else '')]-h[b]; u/=np.linalg.norm(u); M=R[b]@(np.eye(3)+(S[b]-1)*np.outer(u,u))
        X[b]=aff(M,h[b],n[b]); T[b]=aff(R[b],h[b],n[b]); O[b]=(n[b],(X[b]@np.r_[np.array(J[b][1],'d'),1])[:3])
    return O,X,T
def fit(res,JN,TX,W,bones,fine,add,who): # res: the corners in each pose, all three changed here with their joints and turns. add(Q,N): the muscles on the fine surface
    H=np.ptp(res['stand'][:,2]); part=lambda f:W[:,[i for i,b in enumerate(bones) if f(b)]].sum(1)
    for pose in res:
        O,X,T=joints(JN[pose],H,pose=='stand'); P=res[pose]; res[pose]=np.einsum('nij,nj->ni',np.einsum('nk,kij->nij',W,np.stack([X[b] for b in bones]))[:,:3],np.c_[P,np.ones(len(P))]); JN[pose]=O
        if pose in TX: TX[pose]={b:T[b]@np.array(TX[pose][b],'d') for b in bones}
    wa=part(lambda b:b.split('_')[0] in('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb')); wh=part(lambda b:b in('neck_01','head')); fine.keep(wa=wa,wh=wh)
    P0=res['stand']; lo=P0[:,2].min(); per=lambda P:np.c_[P[:,0],P[:,1],P[:,2]-lo]/H*100; Q=per(P0); first=who=='f'; steps=[]; f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'outline.json')
    def now(Q): A,N=fine(np.c_[Q[:,0]*H/100,Q[:,1]*H/100,Q[:,2]*H/100+lo]); return rows(per(add(A,N)),fine.has['wa'],fine.has['wh']>.5)
    C=[] if first else (lambda k:(steps.extend(k['steps']),k['crotch'])[1])(json.load(open(f))) # strong thighs touch: where the legs begin is read on the average one
    for k in range(2):
        if first: C.append(now(Q)['crotch'])
        Q=lift(Q,wa,C[k])
    print(who,'crotch at %.1f'%C[0])
    for k in range(5 if first else len(steps)):
        if first:
            o=now(Q); t=aims(o) if k==0 else t; steps.append({**maps(o,k==0,t),'top':o['top'],'to':t['top']})
        Q=level(go(Q,wa,wh,steps[k]),wh,steps[k]['top'],steps[k]['to'])
    for _ in range(3): Q=inner(Q,wa,now(Q))
    for _ in range(3): Q=shin(Q,wa,now(Q))
    for _ in range(2): d,e=chest(Q,fine.normals(Q),wa,wh); Q=Q+e*d[:,None]
    o=now(Q); print(who,'crotch %.1f'%o['crotch']); show(o)
    if first: json.dump(dict(crotch=C,steps=[{k:([round(q,4) for q in v] if isinstance(v,list) else v) for k,v in m.items()} for m in steps]),open(f,'w'))
    D=(Q-per(P0))*H/100; R=lambda p:np.einsum('nk,kij->nij',W,np.stack([(TX[p][b] if p in TX else np.eye(4))[:3,:3] for b in bones])); back=np.linalg.solve(R('stand'),D[:,:,None])[:,:,0]
    for p in res: res[p]=res[p]+np.einsum('nij,nj->ni',R(p),back)
# The man from the front: the line from the side of his neck down over the shoulder, how far out and how high, in % of his height. The trapezius fills it next to the neck, the shoulder itself lies lower
SLOPE=[(4.9,87.2),(6,86.7),(7,86.05),(8,85.45),(9,84.9),(10,84.4),(11,83.95),(12,83.5),(13,82.9),(14,82.0),(15,80.7)]
def slope(res,TX,W,bones,fine,add,who,much=.9): # all of his poses, on the game's bones already. The edge the head is set on does not move
    P0=res['stand']; H=np.ptp(P0[:,2]); lo=P0[:,2].min(); per=lambda P:np.c_[P[:,0],P[:,1],P[:,2]-lo]/H*100; Q=per(P0); part=lambda f:W[:,[i for i,b in enumerate(bones) if f(b)]].sum(1); wh=part(lambda b:b in('neck_01','head')); fine.keep(wh=wh)
    X=np.array([t[0] for t in SLOPE]); Z=np.array([t[1] for t in SLOPE])
    def line(Q): A,N=fine(np.c_[Q[:,0]*H/100,Q[:,1]*H/100,Q[:,2]*H/100+lo]); q=per(add(A,N)); x=np.abs(q[:,0]); return np.array([q[(np.abs(x-r)<.25)&(fine.has['wh']<.5)&(q[:,2]>70),2].max() for r in X])
    own=line(Q); to=Z+.45*np.clip(own-Z-1.2,-.6,2) if who!='m' else Z # whoever has more on his shoulders keeps some of it
    for _ in range(4):
        now=line(Q); x=np.abs(Q[:,0]); d=np.interp(x,np.r_[0,3.9,X,17.],np.r_[0,0,to-now,(to-now)[-1]]); z=Q[:,2]
        low=76+4.5*(1-ss(9.,13.,x))*(1-ss(-2.,2.,Q[:,1])) # the chest stays where it is
        up=ss(low,np.maximum(83.,low+6.5),z)*(d<0)+ss(82.5,86.,z)*ss(-4.5,-1.5,Q[:,1])*(d>=0) # down with the whole of the shoulder, up only where the trapezius is: behind the collar bone
        Q[:,2]+=much*d*up*(1-ss(.35,.85,wh)*(d<0))*(1-ss(87.1,88.2,z))
    print(who,'neck to shoulder',' '.join('%.0f:%.1f>%.1f(%.1f)'%q for q in zip(X,own,line(Q),to)))
    D=(Q-per(P0))*H/100; R=lambda p:np.einsum('nk,kij->nij',W,np.stack([(TX[p][b] if p in TX else np.eye(4))[:3,:3] for b in bones])); back=np.linalg.solve(R('stand'),D[:,:,None])[:,:,0]
    for p in res: res[p]=res[p]+np.einsum('nij,nj->ni',R(p),back)
def show(o):
    w,a,b=tab(BODY,1),tab(LEG,1),tab(LEG,2); print('  over the shoulder',' '.join('%.1f:%.1f(%.1f)'%(t[0],q,t[1]) for t,q in zip(TOP,o['top'])))
    for z in(82,80,78,76,74,72,70,68,67,66,64,62,60,58,56,54,52,50,48,46,44,42,40,38,35,32,30,28,25,22,20,17,14,11,8): i=int(z); print('  %2d'%z,('half %5.1f (%4.1f) front %5.1f back %4.1f'%(o['w'][i],w[i],o['f'][i],o['b'][i])) if z>50 else 'leg %4.1f..%4.1f (%4.1f..%4.1f) deep %4.1f'%(o['in'][i],o['out'][i],a[i],b[i],o['b'][i]-o['f'][i]),('| arm %4.1f..%4.1f (%4.1f..%4.1f)'%(o['ain'][i],o['aout'][i],tab(ARM,1)[i],tab(ARM,2)[i])) if 53<z<81 else '')
