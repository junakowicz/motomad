# The pictures of the leathers, part of leather.py: where panels, piping, seams, ribs and creases lie, drawn on the figure while it
# stands in a T, along its own muscles, then burnt into the pictures of the game's mesh. t: 0 the hip joints, 1 the base of the neck
def act(o,*sel):
    bpy.ops.object.select_all(action='DESELECT')
    for q in(*sel,o): q.hide_set(False); q.select_set(True)
    bpy.context.view_layer.objects.active=o
def fl(o,name,v): a=o.data.attributes.new(name,'FLOAT','POINT'); a.data.foreach_set('value',v.astype('f'))
def getv(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3).astype('d')
def setv(o,P): o.data.vertices.foreach_set('co',P.astype('f').ravel()); o.data.update()
def shell(who): # the suit so fine that a seam three millimetres wide fits on it, in every pose
    h=H[who]; ix=SU['ix']; me=bpy.data.meshes.new('hi'); me.from_pydata(h['rest'][ix].tolist(),[],SU['F']); me.update(); o=bpy.data.objects.new('hi_'+who,me); bpy.context.collection.objects.link(o)
    for pose in('rest','ride'): a=me.attributes.new('d_'+pose,'FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',(SHAPE[who][pose]-h[pose][ix]).astype('f').ravel())
    slid=np.zeros(len(ix)); slid[WEIGHT[who][0]]=1; fl(o,'slid',slid); a=me.attributes.new('own','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',SHAPE[who]['rest'].astype('f').ravel())
    g=lambda *n:sum(SU['W'][:,bi[b]] for b in bones if b.split('_')[0] in n or b in n); fl(o,'arm',g('upperarm','lowerarm')+hand); fl(o,'leg',g('thigh','calf','foot','ball'))
    act(o); m=o.modifiers.new('s','SUBSURF'); m.levels=3; bpy.ops.object.modifier_apply(modifier='s'); P=getv(o); n=len(P)
    F=[t for f in h['F'] for t in ([(f[0],f[1],f[2])]+([(f[0],f[2],f[3])] if len(f)>3 else []))]; FR=h['fine']['rest'].astype('d'); tr=BVHTree.FromPolygons([V(p) for p in FR.tolist()],F); F=np.array(F); hit=np.empty((n,3)); fi=np.empty(n,int)
    slid=np.empty(n,'f'); o.data.attributes['slid'].data.foreach_get('value',slid); own=np.empty(n*3,'f'); o.data.attributes['own'].data.foreach_get('vector',own); slid=slid>.4; own=own.reshape(-1,3) # round the neck: where it was drawn down to, not where it came from
    for i,p in enumerate(np.where(slid[:,None],own,P)): q,_,f,_=tr.find_nearest(V(p)); hit[i]=q; fi[i]=f
    I=F[fi]; a,b,c=FR[I[:,0]],FR[I[:,1]],FR[I[:,2]]; v0,v1,v2=b-a,c-a,hit-a; d=lambda x,y:np.einsum('ij,ij->i',x,y); d0,d1,d2,d3,d4=d(v0,v0),d(v0,v1),d(v1,v1),d(v2,v0),d(v2,v1); q=np.maximum(d0*d2-d1*d1,1e-15); v=(d2*d3-d1*d4)/q; w=(d0*d4-d1*d3)/q; B=np.stack([1-v-w,v,w],1)
    ed=np.empty(len(o.data.edges)*2,'i'); o.data.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); deg=np.maximum(np.bincount(ed.ravel(),minlength=n),1)[:,None]; out={}
    def soft(P,k): # hide this thick does not follow a crease to its end
        for _ in range(k):
            for lam in(.5,-.45): P=P+(np.stack([np.bincount(ed[:,0],P[ed[:,1],j],n)+np.bincount(ed[:,1],P[ed[:,0],j],n) for j in range(3)],1)/deg-P)*lam
        return P
    for pose in('rest','ride'): D=np.empty(n*3,'f'); o.data.attributes['d_'+pose].data.foreach_get('vector',D); S_=h['fine'][pose].astype('d'); N_=normals(S_,F); N_=np.einsum('ni,nij->nj',B,N_[I]); out[pose]=soft(np.einsum('ni,nij->nj',B,S_[I])+np.where(slid[:,None],N_*THICK,D.reshape(-1,3)),5)
    T=np.einsum('ni,nij->nj',B,h['fine']['T'][I].astype('d')); f=lambda k:(lambda a:(o.data.attributes[k].data.foreach_get('value',a),a)[1])(np.empty(n,'f')); draw(o,who,T,f('arm'),f('leg'),np.einsum('ni,nij->nj',B,h['fine']['stand'][I].astype('d')))
    cw=f('calm')[:,None]*.5; print(who,'calm',int((cw>.1).sum()),'edge mm',round(float(np.median(np.linalg.norm(P[ed[:,0]]-P[ed[:,1]],axis=1)))*1e3,2),flush=True) # her chest is one even curve: the small dents left in the figure go, for every suit lies on it
    if cw.max()>0:
        for k in out:
            Q=out[k]
            for _ in range(160): Q=Q+(np.stack([np.bincount(ed[:,0],Q[ed[:,1],j],n)+np.bincount(ed[:,1],Q[ed[:,0],j],n) for j in range(3)],1)/deg-Q)*cw
            print(k,'moved mm',round(float(np.linalg.norm(Q-out[k],axis=1).max())*1e3,1),flush=True); out[k]=Q
    return o,out
def evens(r,t,ok): # how thick a limb is on the whole at each height: a stripe down it keeps its width and runs straight
    c=np.linspace(-.3,2.1,49); m=np.array([np.median(r[ok&(np.abs(t-q)<.05)]) if (ok&(np.abs(t-q)<.05)).sum()>20 else np.nan for q in c]); g=~np.isnan(m); m=np.interp(c,c[g],m[g]); m=np.convolve(np.pad(m,2,'edge'),np.ones(5)/5,'valid'); return np.interp(t,c,m)
def draw(o,who,T,arm,leg,St): # St: the same places with the arms down
    h=H[who]; man=who[0]=='m'; J={k:(V(a),V(b)) for k,(a,b) in h['JT'].items()}; B=muscles.Body(h['fine']['T'].astype('d'),h['F'],J); jt=lambda n:np.array(J[n][0]); x=np.abs(T[:,0]); y=T[:,1]; z=T[:,2]; q=np.c_[x,y,z]; t=(z-B.z0)/(B.z1-B.z0); L=B.z1-B.z0; mid=B.axis(0)+(B.axis(1)-B.axis(0))*np.clip(t,0,1)
    half=np.interp(t,[i/20 for i in sorted(B.hw)],[B.hw[i] for i in sorted(B.hw)]); u=x/half; fr=np.clip((mid-y)/.012,-1,1); front,back=y<mid,y>=mid
    def limb(a,b,out): A,C=jt(a),jt(b); l=np.linalg.norm(C-A); d=(C-A)/l; r=q-A; s=r@d; r=r-np.outer(s,d); f=np.array([0,-1.,0]); f-=d*(f@d); f/=np.linalg.norm(f); w=np.array(out,'d'); w-=d*(w@d); w-=f*(w@f); w/=np.linalg.norm(w); R_=np.linalg.norm(r,axis=1); return s/l,np.degrees(np.arctan2(r@w,r@f)),R_,l
    ta,aa,ra,la=limb('upperarm_l','lowerarm_l',(0,0,1)); tb,ab,rb,lb=limb('lowerarm_l','hand_l',(0,0,1)); tt,at_,rt,lt=limb('thigh_l','calf_l',(1,0,0)); tc,ac_,rc,lc=limb('calf_l','foot_l',(1,0,0))
    low=ta>1; ta_=np.where(low,1+tb*lb/la,ta); an=np.where(low,ab,aa); rn=np.where(low,rb,ra); isa0=arm>.5; rn=evens(rn,ta_,isa0); shin=tt>1; tl_=np.where(shin,1+tc*lc/lt,tt); al=np.where(shin,ac_,at_); rl=np.where(shin,rc,rt); rl=evens(rl,tl_,(leg>.5)&~isa0)
    isa=arm>.5; isl=(leg>.5)&~isa; tr=~isa&~isl; S=jt('upperarm_l'); big=np.full(len(x),9.); turn=lambda a,c:np.abs((a-c+180)%360-180)*np.pi/180
    I_=lambda v,*p:np.interp(v,[a for a,_ in p],[b for _,b in p])
    # second colour: a band over the chest up to the shoulders, a stripe down every sleeve and leg; behind, on him a shield that opens to the shoulders, on her two bands that run in at the waist and out over the hips
    z0c,rise,wide=(B.z(.715),.42,.021) if man else (B.z(.80),.36,.019); band=np.abs(z-z0c-rise*x)/math.hypot(1,rise)-wide
    if not man: # her shoulders come down further with her arms: drawn as she stands, or it would run in waves
        xs,zs=np.abs(St[:,0]),St[:,2]; m_=tr&front&(x<.012)&(np.abs(z-z0c)<.004); e_=tr&front&(np.abs(x-S[0]*.72)<.006)&(np.abs(band+wide)<.004); zs0=np.median(zs[m_]); rs=(np.median(zs[e_])-zs0)/np.median(xs[e_]); print('band',round(zs0,3),'rises',round(float(rs),3),flush=True); band=np.abs(zs-zs0-rs*xs)/math.hypot(1,rs)-wide
    acc=np.where(tr&front,band,big)
    sleeve=turn(an,90)*rn-I_(ta_,(0,.032),(.5,.026),(1.,.02),(1.9,.018)); back_=np.maximum(turn(an,142)*rn-.066,(ta_-.52)*la+.30*(turn(an,90)*rn-.03)); sleeve=np.where(ta_<1.05,np.minimum(sleeve,np.maximum(back_,(.10-ta_)*la)),sleeve); acc=np.where(isa,sleeve,acc); acc=np.where(tr&(x>S[0]*.8)&(z>S[2]),np.minimum(acc,np.abs(y-S[1])-.032),acc)
    stripe=turn(al,97)*rl-I_(tl_,(0,.045),(.45,.034),(.9,.02),(1.4,.018)); acc=np.where(isl,stripe,acc)
    if man: shield=np.maximum(np.maximum(B.z(.20)+.86*x-z,z-B.z(.965)+.12*x),x-S[0]*.92)*.75; acc=np.where(tr&back,shield,acc)
    else:
        c=I_(t,(-.1,.86),(.05,.72),(.2,.56),(.33,.5),(.5,.55),(.7,.66),(.9,.80))*half; acc=np.where(tr&back,np.maximum(np.abs(x-c)*.93-I_(t,(-.1,.026),(.1,.019),(.33,.014),(.6,.017),(.9,.02)),B.z(-.02)-z),acc)
    side=np.abs(y-mid)-.03; acc=np.where(tr&(t<.12)&(u>.9),np.minimum(acc,np.maximum(side,z-B.z(.13))),acc)
    # as metres along the hide: over a shoulder a border runs almost level with what it is cut by, and its piping would spread out there
    ed=np.empty(len(o.data.edges)*2,'i'); o.data.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); far=np.linalg.norm(T[ed[:,0]]-T[ed[:,1]],axis=1)+1e-6; same=np.abs(acc[ed[:,0]]-acc[ed[:,1]])<far*1.6
    def slope(v): d_=np.where(same,np.abs(v[ed[:,0]]-v[ed[:,1]])/far,0); c_=np.maximum(np.bincount(ed.ravel(),np.repeat(same,2),len(v)),1); g_=np.bincount(ed.ravel(),np.repeat(d_,2),len(v))/c_/.637; [g_:=(np.bincount(ed[:,0],g_[ed[:,1]],len(v))+np.bincount(ed[:,1],g_[ed[:,0]],len(v)))/np.maximum(np.bincount(ed.ravel(),minlength=len(v)),1) for _ in range(3)]; return np.clip(g_,.28,1.15)
    acc=np.where(np.abs(acc)<.05,acc/slope(acc),acc)
    # dark: the flanks, inside of arms and legs, seat of a saddle
    edge=I_(t,(-.1,.9),(.05,.80),(.2,.68),(.33,.62),(.45,.64),(.6,.78),(.72,1.05))*half
    if not man: g_=np.linspace(-.2,1.2,281); e_=np.interp(g_,(-.1,.05,.2,.33,.39,.45,.50,.56),(.9,.80,.71,.70,.80,1.1,1.7,2.4))*np.interp(g_,[i/20 for i in sorted(B.hw)],[B.hw[i] for i in sorted(B.hw)]); k_=np.exp(-(np.arange(-40,41)/16.)**2/2); e_=np.convolve(np.pad(e_,40,'edge'),k_/k_.sum(),'valid'); edge=np.interp(t,g_,e_) # one curve from the hip up the waist, gone at the flank before the bust begins: nothing is sewn across that
    dark=np.where(tr,(edge-x)*.95,big); dark=np.where(isa,np.minimum(turn(an,-90)*rn*-1+1.02*rn,9)*-1,dark); dark=np.where(isa,turn(an,-90)*rn-1.0*rn,dark); dark=np.where(isa&(ta_<.12)&(z>S[2]-.03),big,dark); dark=np.where(isl,turn(al,-90)*rl-.95*rl,dark); dark=np.where(tr&(t<.02),np.minimum(dark,np.maximum(x-.055,z-B.z(-.02))),dark)
    if not man: dark=np.where(tr|isa,np.maximum(dark,.08-np.hypot(x-S[0]*.86,z-S[2]+.085)),dark) # no patch of it under her arm: seen from the side that is a round mark beside the bust
    ring=lambda ok,d:np.where(ok,np.abs(d),9.)
    lines=[np.abs(acc),np.abs(dark),ring(tr&front&(t>-.02),x),ring(tr&back&(t<(.30 if man else .9)),x),ring(isa|(tr&(x>S[0]*.8)),(ta-.03)*la+.10*(z-S[2])),ring(isa,(ta-.80)*la),ring(isa&low,(tb-.16)*lb),ring(isl,(tt-.74)*lt),ring(isl&shin,(tc-.13)*lc),ring(tr&front&(np.abs(t-.07)<.12)&(u<edge/half),z-B.z(.12)+.55*x)]
    seam=np.min(np.stack(lines),0); R_=lambda c,w,e=.01:np.clip((w-np.abs(c))/e,0,1)
    rib=np.where(isl,R_((tt-.82)*lt,.032)*R_(turn(al,8)*rl,.055),0)+np.where(isa,R_((ta-.90)*la,.03)*R_(turn(an,-170)*rn,.036),0)+np.where(tr&back,R_(z-B.z(.115),.04)*R_(x-.0,.085),0)+np.where(tr&back&man,0,0)
    along=np.where(isl,tl_*lt,np.where(isa,ta_*la,z))
    # hide creases only where it is pulled: inside an elbow, behind a knee, across the groin, at the armpit
    pit=np.array([S[0]*.86,S[2]-.085]); pr=np.hypot(x-pit[0],z-pit[1]); gd=(z-(jt('thigh_l')[2]+.005)-.75*(x-.09))/1.25; gx=x-.09
    cr=np.where(isa,np.exp(-(((ta_-1.)*la/.045)**2))*R_(turn(an,10)*rn,.06,.03),0); cc=np.where(isa,ta_*la+.25*z,0.); k=np.where(isl,np.exp(-(((tl_-1.)*lt/.05)**2))*R_(turn(al,180)*rl,.065,.03),0); cr=np.maximum(cr,k); cc=np.where(isl&(k>0),tl_*lt,cc)
    g=np.where(front&~isa&(x>.02),np.exp(-(gd/.026)**2)*R_(gx,.085,.03),0); cc=np.where(g>cr,gd*1.0+.12*gx,cc); cr=np.maximum(cr,g*.85); still=1-np.exp(-(pr/.075)**2)*((tr|isa)&(z<S[2]+.03)); seam=seam if man else seam+.02*np.clip((.8-still)/.4,0,1); calm=np.where(tr|isa,np.clip((t-.46)/.06,0,1)*np.clip((1.04-t)/.08,0,1)*np.clip((mid+.02-y)/.05,0,1)*(1-man),0.) # under the arm the skin moves too much for fine work
    for n,v in dict(acc=acc,dark=dark,pip=np.where(acc<8,np.abs(acc-.006)-.0025,9.),seam=seam,rib=np.clip(rib,0,1),run=along,cr=cr,cc=cc,still=still,calm=calm,bare=calm*np.clip((seam-.009)/.008,0,1)).items(): fl(o,n,v)
    a=o.data.attributes.new('T','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',T.astype('f').ravel())
def ridges(o): # light on what stands out and dark in what lies between, as wide as a muscle: it is still there when the bumps are too far off to see
    P=getv(o); n=len(P); ed=np.empty(len(o.data.edges)*2,'i'); o.data.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); deg=np.maximum(np.bincount(ed.ravel(),minlength=n),1)[:,None]; N=np.empty(n*3,'f'); o.data.vertices.foreach_get('normal',N); N=N.reshape(-1,3); out=np.zeros(n); Q=P.copy()
    for step in range(1,61):
        Q=np.stack([np.bincount(ed[:,0],Q[ed[:,1],j],n)+np.bincount(ed[:,1],Q[ed[:,0],j],n) for j in range(3)],1)/deg*.8+Q*.2
        if step in(12,30,60): h=np.einsum('ij,ij->i',P-Q,N); s=np.std(h)+1e-6; out+=np.tanh((h-np.median(h))/s*.9)/3
    return np.clip(.86+np.where(out>0,.14,.34)*out,.5,1)
def cloth(): # what the shell is made of, for the bake: colour comes out as what is cut from what, relief as height
    mt=bpy.data.materials.new('hi'); mt.use_nodes=True; nt=mt.node_tree; N=nt.nodes; Lk=nt.links.new; bs=N['Principled BSDF']; out=N['Material Output']
    def attr(n): a=N.new('ShaderNodeAttribute'); a.attribute_name=n; return a.outputs['Fac']
    def mth(op,a,b=None):
        m=N.new('ShaderNodeMath'); m.operation=op
        for i,v in enumerate((a,b)):
            if v is None: continue
            if isinstance(v,(int,float)): m.inputs[i].default_value=v
            else: Lk(v,m.inputs[i])
        return m.outputs[0]
    def sm(v,a,b): m=N.new('ShaderNodeMapRange'); m.interpolation_type='SMOOTHSTEP'; Lk(v,m.inputs[0]); m.inputs[1].default_value=a; m.inputs[2].default_value=b; return m.outputs[0]
    mul=lambda a,b:mth('MULTIPLY',a,b); add=lambda *a:a[0] if len(a)==1 else mth('ADD',a[0],add(*a[1:]))
    pa=N.new('ShaderNodeAttribute'); pa.attribute_name='T'; pos=pa.outputs['Vector']; sx=N.new('ShaderNodeSeparateXYZ'); Lk(pos,sx.inputs[0]); s=attr('seam'); groove=sm(s,.0010,.0046); st=mth('SUBTRACT',1,sm(mth('ABSOLUTE',mth('SUBTRACT',s,.0078)),.0007,.0019)); dash=sm(mth('SINE',mul(add(*sx.outputs[:3]),900)),-.2,.3)
    sewn=mul(mul(st,dash),sm(attr('still'),.55,.95))
    def noise(scale,det): n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=det; Lk(pos,n.inputs['Vector']); return n.outputs['Fac']
    wave=mth('SINE',add(mul(attr('cc'),np.pi/.017),mul(noise(16,1),4.))); crease=mul(attr('cr'),mth('POWER',mth('SUBTRACT',1,mth('ABSOLUTE',wave)),1.3))
    hgt=add(mul(groove,.0020),mul(sewn,.0008),mul(mul(attr('rib'),mth('SINE',mul(attr('run'),2*np.pi/.0105))),.0011),mul(crease,-.0013),mul(noise(70,3),.0006))
    bu=N.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=1.; Lk(hgt,bu.inputs['Height']); Lk(bu.outputs[0],bs.inputs['Normal']); cm=N.new('ShaderNodeCombineColor'); e=lambda v:mth('SUBTRACT',1,sm(v,-.0006,.0006)); Lk(e(attr('acc')),cm.inputs[0]); Lk(e(attr('dark')),cm.inputs[1]); Lk(mth('MAXIMUM',e(attr('pip')),mul(sewn,.6)),cm.inputs[2]); em=N.new('ShaderNodeEmission'); Lk(cm.outputs[0],em.inputs[0]); fo=N.new('ShaderNodeEmission'); return mt,(lambda n:(Lk(attr(n),fo.inputs[0]),Lk(fo.outputs[0],out.inputs[0]))),(lambda:Lk(em.outputs[0],out.inputs[0])),(lambda:Lk(bs.outputs[0],out.inputs[0]))
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.use_denoising=False; bk=sc.render.bake; bk.margin=8
for o in bpy.data.objects: o.hide_render=True
lm=bpy.data.materials.new('lo2'); lm.use_nodes=True; L0.data.materials.clear(); L0.data.materials.append(lm); L0.hide_render=False; mt,only,flat,lit=cloth(); RIDE0=getv(L0)
def bake(kind,spp,*src):
    im=bpy.data.images.new(kind,RES,RES,float_buffer=False); im.colorspace_settings.name='Non-Color'; t=lm.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; lm.node_tree.nodes.active=t; sc.cycles.samples=spp; act(L0,*src); bk.use_selected_to_active=bool(src); bk.cage_extrusion=.012; bk.max_ray_distance=.03; bpy.ops.object.bake(type=kind); a=np.empty(RES*RES*4,'f'); im.pixels.foreach_get(a); lm.node_tree.nodes.remove(t); return a.reshape(RES,RES,4).copy()
def bake_lit(hi): lit(); return bake('NORMAL',1,hi)
def load(f): im=bpy.data.images.load(f); im.colorspace_settings.name='Non-Color'; a=np.empty(RES*RES*4,'f'); im.pixels.foreach_get(a); return a.reshape(RES,RES,4).copy()
def save(name,a,q): im=bpy.data.images.new(name,RES,RES); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(a.astype('f').ravel()); im.filepath_raw=OUT+'/'+name+'.webp'; im.file_format='WEBP'; im.save(quality=q); print(name,os.path.getsize(OUT+'/'+name+'.webp'),round(time.time()-T0,1),flush=True)
# where the ray from the game's coarse skin found nothing, or went in at a fold and came out somewhere else, it leaves a hole as round and dark as a coin.
# Nobody wants one on a chest: such spots are filled from all round them, on every body
def blur(a,r):
    for ax in(0,1): c=np.cumsum(np.concatenate([np.repeat(np.take(a,[0],ax),r+1,ax),a,np.repeat(np.take(a,[-1],ax),r,ax)],ax),ax); n=a.shape[ax]; a=(np.take(c,np.arange(2*r+1,2*r+1+n),ax)-np.take(c,np.arange(0,n),ax))/(2*r+1)
    return a
def heal(ims,bad,inside):
    ok=(inside&~bad).astype('d'); todo=inside&bad; print('holes',int(todo.sum()),'px',flush=True); out=[im.astype('d').copy() for im in ims]
    for r in(48,24,12,6,3,2,1): # wide first, for the middle of a big one
        w=blur(ok,r)
        for im,src in zip(out,ims):
            v=np.stack([blur(src[...,c]*ok,r) for c in range(im.shape[2])],-1)/np.maximum(w,1e-9)[...,None]; near=todo&(w>.12 if r<48 else w>1e-6); im[near]=v[near]
    return out
# which of the picture is glove: that stays as it was
a=lm.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name='part'; e=lm.node_tree.nodes.new('ShaderNodeEmission'); lm.node_tree.links.new(a.outputs['Color'],e.inputs[0]); mo=lm.node_tree.nodes['Material Output']; lm.node_tree.links.new(e.outputs[0],mo.inputs[0]); G_=bake('EMIT',1)[...,0]>.5; lm.node_tree.links.remove(e.inputs[0].links[0]); e.inputs[0].default_value=(1,1,1,1); bk.margin=0; SKIN=bake('EMIT',1)[...,0]>.5; bk.margin=8; lm.node_tree.links.new(lm.node_tree.nodes['Principled BSDF'].outputs[0],mo.inputs[0]); GN,GM=load(os.path.abspath('work/rider-n.webp')),load(os.path.abspath('work/rider-m.webp'))
for who in('m','f'):
    if who not in H: continue
    hi,pos=shell(who); hi.data.materials.clear(); hi.data.materials.append(mt); hi.hide_render=False; hi.data.polygons.foreach_set('use_smooth',np.ones(len(hi.data.polygons),bool)); lit(); ao={}
    for pose in('ride','rest'): setv(hi,pos[pose]); setv(L0,at(L0,who,pose)); ao[pose]=bake('AO',24,hi)[...,0]
    fl(hi,'form',ridges(hi)); only('form'); form=bake('EMIT',2,hi)[...,0]; only('calm'); calm_=np.clip(blur(bake('EMIT',2,hi)[...,0],5)*1.15,0,1); only('bare'); bare_=blur(bake('EMIT',2,hi)[...,0],2); form[form<.05]=.86; nr=bake_lit(hi); flat(); mk=bake('EMIT',4,hi); hi.hide_render=True; miss=nr[...,2]<.35; tilt=np.hypot(nr[...,0]-.5,nr[...,1]-.5)*2; v=ao['rest']; spot=v*SKIN<blur(v*SKIN,14)/np.maximum(blur(SKIN.astype('d'),14),.05)-.33; bad=blur((miss|(tilt>.86)|spot).astype('d'),2)>.3; bad=blur(bad.astype('d'),3)>.02 # and a few pixels round it
    ex=np.stack([ao['rest'],ao['ride'],form],-1); nr,mk,ex=heal((nr,mk,ex),bad&~G_,SKIN); ao=dict(rest=ex[...,0],ride=ex[...,1]); form=ex[...,2]; miss=nr[...,2]<.35; nr[miss,0]=.5; nr[miss,1]=.5
    if who[0]=='f': # the game shades her chest as one even curve (even, physique.js): what the picture still makes up for there, broad and soft, would show as smudges. The seams stay
        for c in(0,1): nr[...,c]-=(blur(nr[...,c],9)-.5)*calm_; nr[...,c]=.5+(nr[...,c]-.5)*(1-bare_)
        for q in(*ao,'form'):
            v=form if q=='form' else ao[q]; w=v+(blur(v,34)-blur(v,9))*calm_; v+=(w-v)*(1-bare_)+(blur(v,34)-v)*bare_
    k=np.clip((nr[...,2]-.5)/.2,0,1); nr[...,0]=.5+(nr[...,0]-.5)*k; nr[...,1]=.5+(nr[...,1]-.5)*k; nr[...,2]=np.clip((ao['rest']*.78+ao['ride']*.22)*form,0,1); nr[G_]=GN[G_]; mk[G_]=GM[G_]; nr[...,3]=1; mk[...,3]=1; save('hero-%s-n'%who,nr,88); save('hero-%s-m'%who,mk,74); bpy.data.objects.remove(hi)
setv(L0,RIDE0)
