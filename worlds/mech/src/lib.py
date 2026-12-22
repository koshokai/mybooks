import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
V = Vector
PARTS = []      # (obj)
MATS = {}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear(); MATS.clear()

PALETTE = {  # name: (rgb, metallic, rough, emission)
 'A': ((0.62,0.68,0.69), .15, .36, 0),
  'A2': ((0.30,0.36,0.385), .25, .40, 0),
 'V': ((0.004,0.006,0.009), .0, .05, 0),
 'B': ((0.022,0.034,0.052), .35, .38, 0),
 'C': ((0.90,0.27,0.025), .15, .36, 0),
 'F': ((0.075,0.08,0.09), .85, .42, 0),
 'S': ((0.42,0.42,0.44), 1.0, .24, 0),
 'G': ((0.10,0.75,1.0), 0, .4, 9),
 'K': ((0.008,0.010,0.013), .2, .5, 0),
}
def mat(n):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c, me, r, e = PALETTE.get(n, PALETTE['F'])
    b.inputs['Base Color'].default_value = (*c,1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = r
    if e: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e
    MATS[n]=m; return m

# ---------- bmesh 基元 ----------
def bm_new(): return bmesh.new()
def loft(rings, close=True):
    bm = bmesh.new(); vr=[]
    for r in rings: vr.append([bm.verts.new(V(p)) for p in r])
    n=len(rings[0])
    for a,b in zip(vr,vr[1:]):
        for i in range(n):
            j=(i+1)%n
            try: bm.faces.new((a[i],a[j],b[j],b[i]))
            except ValueError: pass
    if close:
        for r in (vr[0],vr[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm
def S(z,x0,x1,yf,yb,c=.15,cb=None,inf=0,inb=0):
    """高度 z 处的倒角矩形截面；yf 前(负) yb 后；inf/inb 前后两侧收窄"""
    cb = c if cb is None else cb
    return [(x0+inf+c,yf,z),(x1-inf-c,yf,z),(x1-inf,yf+c,z),(x1-inb,yb-cb,z),(x1-inb-cb,yb,z),(x0+inb+cb,yb,z),(x0+inb,yb-cb,z),(x0+inf,yf+c,z)]
def X(x, poly): return [(x,y,z) for y,z in poly]
def Y(y, poly): return [(x,y,z) for x,z in poly]
def Z(z, poly): return [(x,y,z) for x,y in poly]
def box(c,s):
    x,y,z=c; a,b,h=[k/2 for k in s]
    return loft([[(x-a,y-b,z+q),(x+a,y-b,z+q),(x+a,y+b,z+q),(x-a,y+b,z+q)] for q in (-h,h)])
def hull(pts):
    bm=bmesh.new()
    for p in pts: bm.verts.new(V(p))
    r=bmesh.ops.convex_hull(bm, input=bm.verts[:])
    geo=[g for g in r['geom_interior']+r['geom_unused'] if isinstance(g,bmesh.types.BMVert)]
    bmesh.ops.delete(bm, geom=list(set(geo)), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
def frame_to(axis):
    """局部 z → axis 的旋转矩阵"""
    return V(axis).normalized().to_track_quat('Z','Y').to_matrix().to_4x4()
def lathe(profile, seg=24, at=(0,0,0), axis=(0,0,1), start=0, sweep=math.tau):
    """profile: [(r,h)...] 绕局部 z 旋转"""
    rings=[]; full=abs(sweep-math.tau)<1e-6
    bm=bmesh.new(); cols=[]
    N=seg if full else seg+1
    for i in range(N):
        a=start+sweep*i/seg
        cols.append([bm.verts.new((r*math.cos(a),r*math.sin(a),h)) for r,h in profile])
    m=len(profile)
    for i in range(seg if full else seg):
        A=cols[i]; B=cols[(i+1)%N] if full else cols[i+1]
        for k in range(m-1):
            try: bm.faces.new((A[k],B[k],B[k+1],A[k+1]))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    if full:
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.transform(Matrix.Translation(V(at)) @ frame_to(axis)); return bm
def cyl(p0,p1,r0,r1=None,seg=16,ch=0):
    p0,p1=V(p0),V(p1); r1=r0 if r1 is None else r1; L=(p1-p0).length
    pr=[(0,0),(r0-ch,0),(r0,ch),(r1,L-ch),(r1-ch,L),(0,L)] if ch else [(0,0),(r0,0),(r1,L),(0,L)]
    return lathe(pr,seg,p0,p1-p0)
def ring(at,axis,R,r,h,seg=28,ch=.02):
    return lathe([(r,0),(R-ch,0),(R,ch),(R,h-ch),(R-ch,h),(r,h),(r,0)],seg,at,axis)
def tube(pts,r,seg=8,sub=5):
    P=[V(p) for p in pts]
    def cr(p0,p1,p2,p3,t): return .5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)
    Q=[]
    for i in range(len(P)-1):
        a=P[max(i-1,0)];b=P[i];c=P[i+1];d=P[min(i+2,len(P)-1)]
        for k in range(sub): Q.append(cr(a,b,c,d,k/sub))
    Q.append(P[-1]); rings=[]; up=V((.13,.31,.94))
    for i,q in enumerate(Q):
        t=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized()
        u=t.cross(up).normalized(); w=t.cross(u).normalized()
        rings.append([q+(u*math.cos(a)+w*math.sin(a))*r for a in [math.tau*k/seg for k in range(seg)]])
    return loft(rings)
def plate(poly, t, frame, dish=0):
    """2D 轮廓 poly[(u,v)] 沿局部 z 挤出厚度 t；frame=4x4"""
    bm=loft([[(u,v,0) for u,v in poly],[(u,v,t) for u,v in poly]]); bm.transform(frame); return bm
def frame(o, u, v):
    """原点 o，局部 x=u，局部 y≈v，局部 z=u×v"""
    u=V(u).normalized(); w=u.cross(V(v)).normalized(); v=w.cross(u)
    return Matrix.Translation(V(o)) @ Matrix((u,v,w)).transposed().to_4x4()
def xf(bm, m): bm.transform(m); return bm
def grow(bm, s, c=None):
    c = c or sum((v.co for v in bm.verts), V())/len(bm.verts)
    s = V((s,s,s)) if isinstance(s,(int,float)) else V(s)
    b=bm.copy()
    for v in b.verts: d=v.co-c; v.co=c+V((d.x*s.x,d.y*s.y,d.z*s.z))
    return b
def cut(bms, co, no, gap=.05):
    out=[]; no=V(no).normalized(); co=V(co)
    if not isinstance(bms,list): bms=[bms]
    for bm in bms:
        for sg in (1,-1):
            b=bm.copy()
            r=bmesh.ops.bisect_plane(b, geom=b.verts[:]+b.edges[:]+b.faces[:], plane_co=co+no*sg*gap/2, plane_no=no*sg, clear_inner=True)
            if len(b.faces)<3: b.free(); continue
            be=[e for e in b.edges if e.is_boundary]
            if be: bmesh.ops.holes_fill(b, edges=be, sides=0)
            bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); out.append(b)
        bm.free()
    return out

# ---------- 落成物体 ----------
RNG=random.Random(7)
def groove(bm, amin=.5, chance=.8, gw=.04, gd=.035):
    """在大块平面上刻一圈沿轮廓的面板线，偶尔再嵌一块浅凹（倒角之前做，只挑形状规整的面）"""
    for f in [f for f in bm.faces if f.calc_area()>amin and len(f.verts)>=4]:
        if RNG.random()>chance: continue
        A=f.calc_area(); per=f.calc_perimeter()
        if A/(per*per)<.032: continue
        if min(l.calc_angle() for l in f.loops)<math.radians(52): continue
        m=min(.26,.36*2*A/per)*RNG.uniform(.6,1.0)
        if min(e.calc_length() for e in f.edges)<m*1.9: continue
        if 2*A/per < m*1.7: continue
        kw=dict(use_even_offset=True)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=m, depth=0, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.35, depth=-gd, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.6, depth=0, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.35, depth=gd*RNG.choice((.35,1,1,1.5)), **kw)
def put(bm, m='A', bone='chest', bev=.045, seg=2, side='C', smooth=True, ang=28, name=None, det=None):
    """side: 'C' 中线件；'L' 左侧件（之后自动镜像到右侧）"""
    if isinstance(bm,list): return [put(b,m,bone,bev,seg,side,smooth,ang,name,det) for b in bm]
    if bev:
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-3)
        bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts[:], edges=bm.edges[:])
        es=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(ang)]
        if det is None: det = m in ('A','A2','B','C') and bev>=.04
        if det: groove(bm)
        if es: bmesh.ops.bevel(bm, geom=es, offset=bev, offset_type='OFFSET', segments=seg, profile=.6, affect='EDGES', clamp_overlap=True, miter_outer='SHARP')
    me=bpy.data.meshes.new(name or bone); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(name or bone, me); bpy.context.collection.objects.link(ob)
    me.materials.append(mat(m))
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40 if bev else 32))
    if bev:
        w=ob.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True; w.weight=80
    ob['bone']=bone; ob['side']=side; PARTS.append(ob); return ob
def armor(bm, cuts=(), m='A', bone='chest', core='F', gap=.055, bev=.045, mats=None, side='C', cs=.955, seg=2):
    """带分割缝的装甲：外壳按平面切成几块，里面垫一层深色内构"""
    if core: put(grow(bm, cs), core, bone, .02, 1, side)
    ps=[bm]
    for co,no in cuts: ps=cut(ps,co,no,gap)
    for i,p in enumerate(ps): put(p, (mats or {}).get(i,m), bone, bev, seg, side)
def bolts(pts, n, r=.06, m='S', bone='chest', side='C'):
    for p in pts: put(cyl(V(p)-V(n).normalized()*.02, V(p)+V(n).normalized()*.035, r, r*.8, 8), m, bone, 0, side=side)
def vent(o,u,v,w,h,n,bone,side='C',m='K',slat='F',depth=.16,tilt=.6):
    """散热口：凹槽 + 百叶"""
    f=frame(o,u,v)
    put(plate([(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)],-.02,f@Matrix.Translation((0,0,.012))),m,bone,0,side=side)
    for i in range(n):
        y=-h/2+h*(i+.5)/n
        b=box((0,0,0),(w*.94,h/n*.95,.035)); b.transform(f@Matrix.Translation((0,y,.05))@Matrix.Rotation(tilt,4,'X')); put(b,slat,bone,0,side=side)
    t=.05
    for (cx,cy,sx,sy) in ((0,h/2+t/2,w+2*t,t),(0,-h/2-t/2,w+2*t,t),(w/2+t/2,0,t,h),(-w/2-t/2,0,t,h)):
        b=box((cx,cy,.05),(sx,sy,.12)); b.transform(f); put(b,'F',bone,.015,1,side=side)
def nozzle(at,axis,R,L,bone,side='C',seg=20,petal=True,glow=True):
    """推进器喷口：分层钟形罩 + 内芯"""
    put(lathe([(R*.55,-L*.25),(R*.72,0),(R*.80,L*.35),(R,L),(R*.93,L),(R*.72,L*.4),(R*.5,L*.12),(0,L*.1)],seg,at,axis),'F',bone,0,side=side)
    put(ring(V(at)+V(axis).normalized()*L*.28,axis,R*.90,R*.74,L*.16,seg),'S',bone,0,side=side)
    put(ring(V(at)+V(axis).normalized()*L*.62,axis,R*1.0,R*.82,L*.1,seg),'F',bone,0,side=side)
    if glow: put(lathe([(0,L*.16),(R*.5,L*.16),(R*.5,L*.18),(0,L*.18)],seg,at,axis),'G',bone,0,side=side)
def piston(p0,p1,r,bone,side='C',f=.55):
    p0,p1=V(p0),V(p1); m=p0.lerp(p1,f)
    put(cyl(p0,m,r,seg=12,ch=.02),'F',bone,0,side=side); put(cyl(m,p1,r*.6,seg=12),'S',bone,0,side=side)
    put(cyl(m-(p1-p0).normalized()*.06,m+(p1-p0).normalized()*.03,r*1.2,seg=12),'B',bone,0,side=side)

# ---------- 渲染检查 ----------
def studio(res=(900,1200), samples=40, bg=(.05,.06,.075)):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5
    sc.render.resolution_x,sc.render.resolution_y=res; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*bg,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.2
    def area(loc,tgt,size,pw,col):
        l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=pw; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc
        o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    area((-14,-18,22),(0,0,9),9,9000,(1,.93,.84)); area((18,-8,10),(0,0,8),12,2600,(.65,.8,1)); area((8,18,20),(0,0,10),6,9000,(.55,.8,1)); area((-16,12,12),(0,0,9),6,6000,(1,.6,.35))
    me=bpy.data.meshes.new('g'); me.from_pydata([(-80,-80,0),(80,-80,0),(80,80,0),(-80,80,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); sc.collection.objects.link(g)
    gm=bpy.data.materials.new('gm'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.05,.055,.065,1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.35; me.materials.append(gm)
def shot(path, loc, tgt, lens=50):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler(); sc.camera=o; sc.render.filepath=path; sc.render.image_settings.file_format='JPEG'; bpy.ops.render.render(write_still=True)
def mirror_preview():
    """渲染检查用：把 L 件镜像一份"""
    for ob in [o for o in PARTS if o['side']=='L']:
        c=ob.copy(); bpy.context.collection.objects.link(c); c.matrix_world=Matrix.Scale(-1,4,(1,0,0))@ob.matrix_world
