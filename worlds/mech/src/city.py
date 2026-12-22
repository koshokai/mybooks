# 潮心防线 · 战区（可玩半径 470）。用法：python city.py bake 2048 40 4096 → out/；python pack.py city → ../assets/level/。python city.py map 只导出碰撞盒/兴趣点（out/map.json）；python city.py prev Tnprh 渲染预览。
import sys; sys.path.insert(0,'.')
from lib import *; import json, time, numpy as np
T0=time.time(); MODE=sys.argv[1]; R=random.Random(20)
reset(); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=int(__import__('os').environ.get('THREADS',2))
OB=[]; COL=[]; LMW=[1.]; POIS={}; SLOTS=['F1','F2','F3','F4','CONC','MET','ASPH','CORR','CONT','SIGN','LEAF']; SCALE={'CONC':6.,'MET':5.,'ASPH':9.,'CORR':4.,'CONT':6.}
def W(x,z,y=0,rot=0): return Matrix.Translation((x,-z,y))@Matrix.Rotation(rot,4,'Z')   # three 坐标 → Blender
def add(bm,m,xf=Matrix(),tint=(1,1,1),scale=None,uvs=None,far=False,keep=False,smooth=False):
    ul=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')); bm.normal_update(); s=1/(scale or SCALE.get(m,16.)); ox,oy=R.random()*4//1/4,0
    if not keep:
        for f in bm.faces:
            n=f.normal; a=max(range(3),key=lambda i:abs(n[i]))
            for l in f.loops:
                c=l.vert.co; u,v=((c.y,c.z) if a==0 else (c.x,c.z) if a==1 else (c.x,c.y)); l[ul].uv=((u if not(a==0 and n.x<0 or a==1 and n.y>0) else -u)*s+ox,v*s)
    bm.transform(xf); me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('m',me); sc.collection.objects.link(o); me.materials.append(mat(m))
    a=me.color_attributes.new('tint','BYTE_COLOR','CORNER'); t=(*tint,1.); a.data.foreach_set('color',np.tile(np.array(t,np.float32),len(me.loops)))
    a=me.attributes.new('lmw','FLOAT','FACE'); a.data.foreach_set('value',np.full(len(me.polygons),LMW[0],np.float32))   # 光照图密度权重
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
    o['far']=far; OB.append(o); return o
def bx(x0,x1,y0,y1,z0,z1,m,xf,tint=(1,1,1),**k): return add(box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(abs(x1-x0),abs(y1-y0),abs(z1-z0))),m,xf,tint,**k)
def beam(a,b,w,m,xf,tint,h=None):
    a,b=V(a),V(b); d=b-a; f=frame(a,d.orthogonal() if abs(d.normalized().z)>.95 else V((0,0,1)).cross(d),d); h=h or w; L=d.length
    add(box((0,L/2,0),(w,L,h)),m,xf@f,tint)
def rod(a,b,w,m,xf,tint):
    """细杆：四个侧面、不封口（省顶点，用在桁架这类看不到端头的地方）"""
    a,b=V(a),V(b); d=b-a; f=frame(a,d.orthogonal() if abs(d.normalized().z)>.95 else V((0,0,1)).cross(d),d); L=d.length; add(loft([[(-w/2,y,-w/2),(w/2,y,-w/2),(w/2,y,w/2),(-w/2,y,w/2)] for y in (0,L)],close=False),m,xf@f,tint)
def col(x,z,hx,hz,rot,h): COL.append([round(q,2) for q in (x,z,hx,hz,rot,h)])
def bush(x,z,y,r,n=9):
    """一丛叶片：交叉的小方片，法线朝外，像动画里的团状树叶"""
    bm=bmesh.new(); ul=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap'))
    for i in range(n):
        d=V((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(0,.8))+.15)).normalized(); c=d*r*R.uniform(.35,.8); s=r*R.uniform(.55,.95)
        t=d.cross(V((R.random(),R.random(),R.random()))).normalized(); b=d.cross(t); q=R.randrange(4); u0,v0=(q%2)*.5,(q//2)*.5
        vs=[bm.verts.new(c+t*a*s+b*e*s) for a,e in ((-1,-1),(1,-1),(1,1),(-1,1))]; f=bm.faces.new(vs)
        for l,(p,e) in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[ul].uv=(u0+p*.5,v0+e*.5)
    g=R.uniform(.75,1.15); add(bm,'LEAF',W(x,z,y),(g*R.uniform(.85,1.2),g,g*.8),keep=True)
def chunk(x,z,y,s,tint=(1,1,1)):
    a=R.uniform(.5,1.4)*s;b=R.uniform(.5,1.4)*s;c=R.uniform(.12,.5)*s
    pts=[(sx*a*R.uniform(.6,1),sy*b*R.uniform(.6,1),sz*c) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]+[(a*R.uniform(.6,1.1),0,c*.4),(0,b*R.uniform(.6,1.1),-c*.3)]
    add(hull(pts),'CONC',W(x,z,y)@Euler((R.uniform(-.7,.7),R.uniform(-.7,.7),R.uniform(0,6))).to_matrix().to_4x4(),tint)
def sign(x0,z0,w,h,cell,xf,both=True):
    """招牌：cell=图集里的 (u0,v0,u1,v1)"""
    u0,v0,u1,v1=cell
    for s in ((1,-1) if both else (1,)):
        bm=bmesh.new(); ul=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')); vs=[bm.verts.new((a*w/2*s,-.13*s,b*h)) for a,b in ((-1,0),(1,0),(1,1),(-1,1))]; f=bm.faces.new(vs)
        for l,(p,e) in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[ul].uv=(u0+(u1-u0)*p,v0+(v1-v0)*e)
        add(bm,'SIGN',xf@Matrix.Translation((x0,0,z0)),keep=True)
    add(box((x0,0,z0+h/2),(w+.2,.2,h+.2)),'MET',xf,(.25,.26,.28))
SG=json.load(open('out/signs.json')) if __import__('os').path.exists('out/signs.json') else {}
def building(x,z,w,d,h,rot,fac,broken=0,tilt=(0,0),tint=(1,1,1),far=False):
    fh={'F1':3.2,'F2':4.,'F3':8.,'F4':4.}[fac]; h=round(h/fh)*fh; X=W(x,z,-1.0,rot)@Euler((tilt[0],tilt[1],0)).to_matrix().to_4x4()
    b=box((0,0,h/2),(w,d,h)); add(b,fac,X,tint,far=far)
    if far: return
    col(x,z,w/2,d/2,rot,h)
    # 转角柱 + 腰线
    c=tuple(.8*t for t in tint)
    for sx in(-1,1):
        for sy in(-1,1): bx(sx*w/2-.5,sx*w/2+.5,sy*d/2-.5,sy*d/2+.5,0,h+.6,'CONC',X,c)
    bx(-w/2-.35,w/2+.35,-d/2-.35,d/2+.35,4.6,5.2,'CONC',X,c)
    if not broken:
        for q in ((-w/2-.3,w/2+.3,-d/2-.3,-d/2+.4),(-w/2-.3,w/2+.3,d/2-.4,d/2+.3),(-w/2-.3,-w/2+.4,-d/2,d/2),(w/2-.4,w/2+.3,-d/2,d/2)): bx(*q,h,h+1.5,'CONC',X,c)
        bx(-w*.22,w*.05,-d*.2,d*.12,h,h+4.2,'CONC',X,tint)
        for k in range(R.randint(2,5)): a,e=R.uniform(-.4,.35)*w,R.uniform(-.4,.35)*d; bx(a,a+R.uniform(1.5,3),e,e+R.uniform(1.5,3),h,h+R.uniform(1.2,2.4),'CORR',X,(.8,.8,.8))
        if R.random()<.6:   # 水塔
            a,e=R.uniform(.12,.3)*w,R.uniform(-.3,.3)*d; add(cyl((a,e,h+2.2),(a,e,h+5.6),1.7,seg=14),'MET',X,(.5,.42,.36)); add(cyl((a,e,h+5.6),(a,e,h+6.6),1.8,.2,14),'MET',X,(.4,.34,.3))
            for s in ((1,1),(1,-1),(-1,1),(-1,-1)): beam((a+s[0]*1.1,e+s[1]*1.1,h),(a+s[0]*1.1,e+s[1]*1.1,h+2.3),.18,'MET',X,(.3,.3,.3))
        if R.random()<.5: beam((-w*.3,d*.3,h),(-w*.3,d*.3,h+R.uniform(7,14)),.22,'MET',X,(.5,.5,.5))
        for k in range(R.randint(2,5)): q=X@V((R.choice((-1,1))*w*.46,R.uniform(-.45,.45)*d,h+1.2)); bush(q.x,-q.y,q.z,R.uniform(1.5,2.8),8)
    else:
        n=broken; A=R.uniform(0,6.28); nx=V((math.cos(A),math.sin(A),0))
        for k in range(n+1):
            z0=h+k*fh; reach=(.62-1.05*k/(n+.5))*min(w,d)*.5+R.uniform(-1,1)*1.2
            s=box((0,0,z0+.05),(w,d,.5)); r=bmesh.ops.bisect_plane(s,geom=s.verts[:]+s.edges[:]+s.faces[:],plane_co=nx*reach,plane_no=nx+V((0,0,.2)),clear_outer=True)
            be=[e for e in s.edges if e.is_boundary]
            if be: bmesh.ops.holes_fill(s,edges=be,sides=0)
            if len(s.faces)<4: s.free(); continue
            for f in [f for f in s.faces if len(f.verts)>4]: pass
            add(s,'CONC',X,(.85,.85,.85))
            for i in range(4):
                for j in range(3):
                    p=V(((i/3-.5)*(w-1.2),(j/2-.5)*(d-1.2),0)); e=p.dot(nx)-reach
                    if e<-1.0 and k<n: bx(p.x-.4,p.x+.4,p.y-.4,p.y+.4,z0,z0+(fh if e<-fh*1.6 else fh*R.uniform(.3,.9)),'CONC',X,c)
                    elif e<2 and R.random()<.7: beam((p.x*.9,p.y*.9,z0),(p.x*.9+R.uniform(-1,1),p.y*.9+R.uniform(-1,1),z0+R.uniform(.8,2.4)),.10,'MET',X,(.35,.18,.1))
            # 残墙
            for sx,sy,L_ in ((0,-1,w),(0,1,w),(-1,0,d),(1,0,d)):
                p=V((sx*w/2,sy*d/2,0))
                if p.dot(nx)<reach-2 and k<n and R.random()<.75:
                    a=box((0,0,z0+fh/2),((L_*.92 if sy else .5),(L_*.92 if sx else .5),fh)); a.transform(Matrix.Translation(p)); r=bmesh.ops.bisect_plane(a,geom=a.verts[:]+a.edges[:]+a.faces[:],plane_co=nx*(reach-1)+V((0,0,z0)),plane_no=nx+V((0,0,.9)),clear_outer=True)
                    be=[e for e in a.edges if e.is_boundary]; be and bmesh.ops.holes_fill(a,edges=be,sides=0)
                    if len(a.faces)>3: add(a,fac,X,tint)
                    else: a.free()
        for k in range(4): q=X@V((R.uniform(-.5,.5)*w,R.uniform(-.5,.5)*d,h+.8)); bush(q.x,-q.y,q.z,R.uniform(1.4,2.6),8)
        for k in range(9): a=A+R.uniform(-.7,.7); q=V((x+math.cos(a)*(w*.62+R.uniform(0,7)),0,z-math.sin(a)*(d*.62+R.uniform(0,7)))); chunk(q.x,q.z,R.uniform(.6,2.4),R.uniform(1.4,3.6))
    # 垂藤
    for k in range(R.randint(1,3)):
        sx=R.choice((-1,1)); y=R.uniform(-.4,.4)*d; zt=h*R.uniform(.5,1.0)
        for t in range(R.randint(4,8)): q=X@V((sx*(w/2+.35),y+R.uniform(-1,1),zt-t*1.7)); bush(q.x,-q.y,q.z,R.uniform(1.0,1.8),5)
    if SG and R.random()<.7:
        cell=R.choice([v for k,v in SG.items() if k.startswith('v')]); hh=R.uniform(9,13); sy=R.choice((-1,1)); ang=0
        X2=X@Matrix.Translation((R.choice((-1,1))*(w/2+1.7),sy*d*.42,0)); sign(0,R.uniform(9,14),hh*(cell[2]-cell[0])/(cell[3]-cell[1])*1.0,hh,cell,X2)
# ===== 布局（three 坐标 x,z）=====
TINT=[(1,1,1),(1.0,.92,.84),(.86,.95,1.0),(1.0,.86,.78),(.9,1,.92)]
near=[(-58,-150,28,24,52,'F1'),(56,-158,26,30,64,'F2'),(-60,-108,24,26,38,'F3'),(62,-112,30,26,46,'F1'),(-104,-140,30,30,88,'F4'),(106,-148,34,30,76,'F2'),(-108,-92,30,28,60,'F2'),(110,-96,28,30,96,'F4'),
 (-108,-46,28,30,44,'F1'),(112,-46,30,26,40,'F3'),(-96,86,30,26,58,'F2'),(98,92,30,28,70,'F1'),(-48,176,28,26,66,'F4'),(44,180,32,26,50,'F1'),(-104,178,30,30,92,'F2'),(98,182,28,32,84,'F4'),(0,214,36,26,44,'F3'),
 (-156,-96,30,32,70,'F1'),(160,-104,30,30,58,'F2'),(-160,-150,34,30,64,'F3'),(164,-160,30,34,92,'F1'),(-54,-206,30,28,78,'F2'),(58,-212,30,30,70,'F4'),(268,-185,40,26,60,'F1'),(-112,-206,30,30,56,'F1'),(116,-212,32,30,66,'F3'),(158,176,30,30,62,'F2'),(-160,180,32,30,74,'F1'),(-52,238,30,28,96,'F2'),(62,242,30,30,80,'F4')]
br={1:3,3:4,4:5,7:6,9:0,10:5,12:4,13:3,16:2,18:4,21:4,25:3,27:5,6:4}
for i,(x,z,w,d,h,f) in enumerate(near): building(x,z,w,d,h,R.uniform(-.12,.12),f,br.get(i,0),(R.uniform(-.03,.03),R.uniform(-.03,.03)) if i%4 else (0,.075),TINT[i%5])
# 高架路（z=128，沿 x），中段断裂
def deck(x0,x1,xf,y=24,z=0):
    Ls=x1-x0; c=(x0+x1)/2
    add(loft([[(x0,-11,y+1.6),(x0,11,y+1.6),(x0,11,y+.7),(x0,5,y-1.6),(x0,-5,y-1.6),(x0,-11,y+.7)],[(x1,-11,y+1.6),(x1,11,y+1.6),(x1,11,y+.7),(x1,5,y-1.6),(x1,-5,y-1.6),(x1,-11,y+.7)]]),'CONC',xf)
    bx(x0,x1,-10,10,y+1.6,y+1.75,'ASPH',xf)
    for s in(-1,1): bx(x0,x1,s*10.6-.2,s*10.6+.2,y+1.6,y+2.7,'CONC',xf,(.9,.9,.9)); 
    bx(x0,x1,-.3,.3,y+1.75,y+2.5,'CONC',xf)
    k=x0+5
    while k<x1-3:
        for s in(-1,1): beam((k,s*10.8,y+2.6),(k,s*10.8,y+10),.22,'MET',xf,(.45,.48,.5)); beam((k,s*10.8,y+10),(k,s*7.8,y+10.6),.18,'MET',xf,(.45,.48,.5))
        k+=26
def pier(x,xf,y=24): bx(x-2.2,x+2.2,-3,3,-2,y-3.6,'CONC',xf,(.92,.92,.92)); add(loft([[(x-2.4,-4,y-5),(x+2.4,-4,y-5),(x+2.4,4,y-5),(x-2.4,4,y-5)],[(x-2.6,-9.5,y-1.5),(x+2.6,-9.5,y-1.5),(x+2.6,9.5,y-1.5),(x-2.6,9.5,y-1.5)]]),'CONC',xf,(.92,.92,.92))
HW=W(0,130)
deck(-330,-34,HW); deck(38,330,HW)
for x in list(range(-318,-30,36))+list(range(46,330,36)): pier(x,HW); col(x,130,2.6,3.6,0,20)
deck(0,40,HW@Matrix.Translation((-36,0,22))@Matrix.Rotation(.62,4,'Y')@Matrix.Translation((0,0,-24)))
for k in range(12): chunk(R.uniform(-24,30),130+R.uniform(-9,9),R.uniform(.4,2.2),R.uniform(1.4,3.4)); 
for k in range(8): beam((38,R.uniform(-9,9),24.6+R.uniform(-1,.6)),(38-R.uniform(1.5,5),R.uniform(-9,9),24+R.uniform(-3,1)),.12,'MET',HW,(.35,.18,.1))
def car(x,z,y,rot,t):
    X=W(x,z,y,rot); add(loft([S(0,-2.2,2.2,-.95,.95,.2),S(.75,-2.3,2.3,-1,1,.25),S(.85,-1.6,1.3,-.95,.95,.25),S(1.45,-1.1,.8,-.8,.8,.2)]),'MET',X,t)
for k in range(16): x=R.choice((-1,1))*R.uniform(50,200); car(x,130+R.choice((-1,1))*R.uniform(3,8),25.9,R.choice((0,math.pi))+R.uniform(-.2,.2),R.choice(((.5,.12,.08),(.2,.3,.42),(.6,.58,.5),(.3,.3,.3),(.62,.45,.15))))
# 搁浅的集装箱船（左侧地标，船头朝向广场）
SX=W(-172,30,-1,-.34)@Euler((.13,0,0)).to_matrix().to_4x4(); hc=(.42,.10,.075)
def hs(x,w,y0,y1,k=1): return [(x,-w,y1),(x,-w*.92,y0+3),(x,-w*.4*k,y0),(x,w*.4*k,y0),(x,w*.92,y0+3),(x,w,y1)]
hl=[hs(-78,8,2,19),hs(-70,13.5,-1,18),hs(-40,14.5,-2,17),hs(20,14.5,-2,17),hs(48,12.5,-2,18),hs(66,6,-1,21),hs(80,.5,4,24)]
b=loft(hl); add(b,'MET',SX,hc)
add(loft([[(x,-w*1.006,y1+.1),(x,-w*1.0,y1-3.2),(x,w*1.0,y1-3.2),(x,w*1.006,y1+.1)] for x,w,y1 in((-78,8.02,19),(-70,13.6,18),(-40,14.6,17),(20,14.6,17),(48,12.6,18),(66,6.1,21),(80,.6,24))]),'MET',SX,(.75,.74,.7))
for lv in range(5): bx(-70+lv*.6,-54-lv*.8,-12+lv*.6,12-lv*.6,18+lv*3.4,21.3+lv*3.4,'MET',SX,(.78,.77,.73)); bx(-54.2-lv*.8,-53.9-lv*.8,-11+lv*.6,11-lv*.6,19.4+lv*3.4,20.6+lv*3.4,'MET',SX,(.05,.07,.09))
add(cyl((-66,0,35),(-67,0,43),3,2.6,18),'MET',SX,(.75,.32,.1)); beam((-60,0,35),(-60,0,46),.5,'MET',SX,(.6,.6,.6)); beam((-60,-5,42),(-60,5,42),.3,'MET',SX,(.6,.6,.6))
CC=[(.55,.13,.08),(.10,.26,.42),(.75,.42,.10),(.16,.36,.27),(.60,.58,.52),(.42,.16,.24)]
def cont(xf,t): bx(-3.05,3.05,-1.22,1.22,0,2.6,'CONT',xf,t)
for i in range(14):
    for j in range(8):
        for k in range(R.choice((0,1,2,3,3,4)) if (i*7+j)%5 else 1): cont(SX@Matrix.Translation((-44+i*6.4,-10.6+j*2.75,17.4+k*2.62)),R.choice(CC))
for u in (-60,-30,0,30,55): q=SX@V((u,0,0)); COL.append([round(q.x,2),round(-q.y,2),15.5,13,.34,24])
# 岸桥（右侧地标）
def crane(x,z,rot,broken=False,y0=-1):
    X=W(x,z,y0,rot); t=(.62,.17,.06); 
    for sx in(-9,9):
        for sy in(-13,13): beam((sx,sy,0),(sx,sy,44),2.0,'MET',X,t); beam((sx,sy,0),(sx,sy*.99,3),3.4,'MET',X,(.25,.25,.26))
        beam((sx,-13,14),(sx,13,14),1.6,'MET',X,t); beam((sx,-13,43),(sx,13,43),2.0,'MET',X,t); beam((sx,-13,14),(sx,13,43),1.0,'MET',X,t); beam((sx,-13,43),(sx,2,70),1.4,'MET',X,t); beam((sx,13,43),(sx,2,70),1.4,'MET',X,t)
    for sy in(-13,13): beam((-9,sy,30),(9,sy,30),1.4,'MET',X,t); beam((-9,sy,44),(9,sy,44),1.8,'MET',X,t)
    beam((-9,2,70),(9,2,70),1.2,'MET',X,t)
    for sx in(-3.4,3.4):
        e=(-62,30) if broken else (-72,48); beam((sx,34,48),(sx,-14,48),1.7,'MET',X,t,2.4); beam((sx,-14,48),(sx,e[0],e[1]),1.6,'MET',X,t,2.2); beam((sx*2,2,70),(sx,e[0]*.75,48+(e[1]-48)*.66),.4,'MET',X,t); beam((sx*2,2,70),(sx,32,48),.4,'MET',X,t)
    for k in range(9): y=32-k*11; 
    for k in range(12): y=30-k*8; zz=48 if y>-14 else 48+((e[1]-48)*(y+14)/(e[0]+14)); beam((-3.4,y,zz),(3.4,y-4,zz),.6,'MET',X,t)
    bx(-5,5,14,26,49,55,'CORR',X,(.8,.8,.8)); bx(-2.4,2.4,-34,-28,40,44.5,'MET',X,(.75,.74,.7))
    if not broken: beam((-1.6,-31,40),(-1.6,-31,20),.14,'MET',X,(.1,.1,.1)); beam((1.6,-31,40),(1.6,-31,20),.14,'MET',X,(.1,.1,.1)); cont(X@Matrix.Translation((0,-31,17))@Matrix.Rotation(.3,4,'Z'),CC[2])
    for sx in(-9,9):
        for sy in(-13,13): q=X@V((sx,sy,0)); col(q.x,-q.y,1.8,1.8,rot,45+y0)
crane(168,-10,math.pi/2+.1); crane(172,46,math.pi/2-.06,True)
def stack(x,z,rot,nx,nz,hh,y=-.4):
    for i in range(nx):
        for j in range(nz):
            for k in range(R.randint(1,hh)): cont(W(x,z,y,rot)@Matrix.Translation(((i-(nx-1)/2)*6.4,(j-(nz-1)/2)*2.7,k*2.62))@Matrix.Rotation(R.uniform(-.03,.03),4,'Z'),R.choice(CC))
    col(x,z,nx*3.2,nz*1.35,rot,hh*2.6+y+.4)
for a in ((128,14,.2,2,3,4),(122,40,1.4,2,2,3),(132,66,-.1,3,3,4),(-118,-8,.5,2,2,3),(86,-60,.9,1,3,3),(-88,52,.3,2,2,2),(70,60,.8,1,2,2)): stack(*a)
for k in range(9): cont(W(R.uniform(-120,120),R.uniform(-60,100),R.uniform(-.6,.4),R.uniform(0,6))@Euler((R.uniform(-.3,.3),R.uniform(-.3,.3),0)).to_matrix().to_4x4(),R.choice(CC))
# 街道小物：歪斜的路灯、信号灯、电线杆、水里露头的车
for i in range(9):
    for s in(-1,1):
        z=-190+i*26; X=W(s*31,z,-1,0)@Euler((R.uniform(-.14,.14),R.uniform(-.14,.14),0)).to_matrix().to_4x4()
        if R.random()<.25: continue
        beam((0,0,0),(0,0,11.5),.34,'MET',X,(.22,.25,.27)); beam((0,0,11.3),(-s*4,0,12.2),.22,'MET',X,(.22,.25,.27)); bx(-s*4.8,-s*3.4,-.3,.3,12.1,12.35,'MET',X,(.6,.6,.56))
for k in range(16): car(R.uniform(-90,90),R.uniform(-180,100),R.uniform(.7,1.15),R.uniform(0,6.3),R.choice(((.5,.12,.08),(.2,.3,.42),(.6,.58,.5),(.62,.45,.15))))
for k in range(26):
    a=R.uniform(0,6.28); r=R.uniform(60,150); x,z=math.cos(a)*r,20+math.sin(a)*r
    for j in range(R.randint(2,5)): chunk(x+R.uniform(-5,5),z+R.uniform(-5,5),R.uniform(.5,2),R.uniform(1,3.2))
    if R.random()<.8: bush(x,z,1.9,R.uniform(1.6,3.2),10)
# 入口拱牌（远处能看见乐园的方向牌）
if SG: 
    X=W(0,-118,-1); 
    for s in(-1,1): beam((s*24,0,0),(s*24,0,19),1.0,'MET',X,(.3,.33,.35)); col(s*24,-118,.9,.9,0,18)
    beam((-24,0,18.6),(24,0,18.6),.8,'MET',X,(.3,.33,.35)); beam((-24,0,14.4),(24,0,14.4),.5,'MET',X,(.3,.33,.35)); X=X@Matrix.Rotation(math.pi,4,'Z'); sign(-11,14.8,17,3.4,SG['h0'],X); sign(10,14.8,17,3.4,SG['h1'],X)
# ===================== 新区：可玩半径 470 =====================
POIS.update(radius=470,basin=[0,-385,125],serpent=[-210,-300,110],pumps=[[300,-90],[335,15],[306,80]],relays=[[-300,-95],[-385,35],[-295,150]])
def srot(a,b): return math.atan2(-(b[1]-a[1]),b[0]-a[0])        # 局部 x 轴对准 a→b 的转角
def colseg(a,b,hw,h,off=0,ext=.4):
    L=math.hypot(b[0]-a[0],b[1]-a[1]); nx,nz=(b[1]-a[1])/L,-(b[0]-a[0])/L; col((a[0]+b[0])/2+nx*off,(a[1]+b[1])/2+nz*off,L/2+ext,hw,srot(a,b),h)
def colround(x,z,r,h):
    for a in (0,math.pi/4): col(x,z,r*.8,r*.8,a,h)
def lcol(X,lx,ly,hx,hy,rot,h): q=X@V((lx,ly,0)); col(q.x,-q.y,hx,hy,rot,h)
def sweep(path,prof,m,tint=(1,1,1),**k):
    """沿 (x,z) 折线扫一个截面 prof[(偏移,高)]；偏移正方向 = 前进方向右手边"""
    rings=[]
    for i,(x,z) in enumerate(path):
        a=path[max(i-1,0)]; b=path[min(i+1,len(path)-1)]; tx,tz=b[0]-a[0],b[1]-a[1]; L=math.hypot(tx,tz); nx,nz=tz/L,-tx/L
        rings.append([(x+nx*o,-(z+nz*o),h) for o,h in prof])
    return add(loft(rings),m,Matrix(),tint,**k)
RZ=lambda a:Matrix.Rotation(a,4,'Z')
# ---- 高架两端：塌下来的桥面 ----
deck(0,24,HW@Matrix.Translation((330,0,22.4))@Matrix.Rotation(.72,4,'Y')@Matrix.Translation((0,0,-24))); col(342,130,8,11,0,12)
deck(-24,0,HW@Matrix.Translation((-330,0,22.4))@Matrix.Rotation(-.72,4,'Y')@Matrix.Translation((0,0,-24))); col(-342,130,8,11,0,12)
for s in (-1,1):
    for k in range(7): chunk(s*R.uniform(334,352),130+R.uniform(-10,10),R.uniform(.4,2.4),R.uniform(1.6,3.6))
    for k in range(6): beam((s*330,R.uniform(-9,9),24.6+R.uniform(-1,.6)),(s*(330+R.uniform(1.5,5)),R.uniform(-9,9),24+R.uniform(-3,1)),.12,'MET',HW,(.35,.18,.1))
# ---- 东：海堤 + 三座泵站 ----
SWP=[(474*math.cos(math.radians(a)),474*math.sin(math.radians(a))) for a in np.linspace(-18.5,22.5,23)]
PROF=[(-4.2,-2),(-4.2,1.4),(-3.0,1.6),(-2.4,8.2),(1.2,8.2),(1.2,9.6),(2.6,9.9),(3.2,9.3),(2.8,8.6),(6.8,-2)]
LMW[0]=.75
for part in (SWP[:14],SWP[14:]):
    sweep(part,PROF,'CONC',(.93,.92,.9)); sweep(part,[(-2.36,9.22),(-2.22,9.22),(-2.22,9.36),(-2.36,9.36)],'MET',(.3,.33,.35))
    for i,(a,b) in enumerate(zip(part,part[1:])):
        colseg(a,b,2.7,8.9,-1.5); colseg(a,b,2.8,10.6,4.0)
    for i,p in enumerate(part):
        a=part[max(i-1,0)]; b=part[min(i+1,len(part)-1)]; F=W(p[0],p[1],0,srot(a,b))
        rod((0,-2.29,8.2),(0,-2.29,9.3),.1,'MET',F,(.3,.33,.35))
        if i%2==0: add(loft([[(-1.1,-2.6,-2),(1.1,-2.6,-2),(1.1,-2.6,7.4),(-1.1,-2.6,7.4)],[(-1.1,-6.2,-2),(1.1,-6.2,-2),(1.1,-6.2,2.0),(-1.1,-6.2,2.0)]]),'CONC',F,(.85,.84,.82))
        elif R.random()<.8: T=F@Euler((R.uniform(-.1,.1),R.uniform(-.1,.1),0)).to_matrix().to_4x4(); beam((0,-1.9,8.2),(0,-1.9,13.6),.2,'MET',T,(.22,.25,.27)); beam((0,-1.9,13.5),(0,.6,14.1),.14,'MET',T,(.22,.25,.27)); bx(-.25,.25,.2,1.2,14.0,14.2,'MET',T,(.6,.6,.56))
for i in (4,10,16):     # 闸门
    p=SWP[i]; F=W(p[0],p[1],0,srot(SWP[i-1],SWP[i+1])); g=(.86,.85,.82)
    for s in (-1,1): bx(s*3.0,s*4.6,-2.6,4.4,8.2,15,'CONC',F,g)
    bx(-4.9,4.9,-2.9,4.7,15,16.3,'CONC',F,g); bx(-3.0,3.0,3.2,3.7,4.5,14.6,'MET',F,(.2,.31,.35))
    for s in (-1.6,1.6): add(cyl((s,-.4,16.3),(s,.4,16.3),1.2,seg=12),'MET',F,(.75,.42,.1),smooth=True)
a,b=SWP[13],SWP[14]     # 缺口：碎块堆
for k in range(16): t=R.random(); chunk(a[0]+(b[0]-a[0])*t+R.uniform(-7,7),a[1]+(b[1]-a[1])*t+R.uniform(-2,2),R.uniform(.5,4.2),R.uniform(2.2,4.6),(.93,.92,.9))
add(hull([(-7,-8,-2),(7,-8,-2),(8,9,-2),(-8,9,-2),(-5,-3,3.4),(5,-3,2.6),(4,4,3.8),(-4,3,2.2)]),'CONC',W((a[0]+b[0])/2,(a[1]+b[1])/2,0,srot(a,b)+math.pi/2),(.8,.8,.78)); colseg(a,b,5.5,4.2,1.3)
LMW[0]=1.
def pump(x,z):
    th=srot((x,z),(0,0)); X=W(x,z,0,th); cc=(.93,.92,.88); tl=(.13,.40,.44)
    add(lathe([(7.5,-2),(7.5,.9),(7.0,1.4),(7.0,6.3),(7.5,6.7),(7.5,7.2),(0,7.2)],24),'CONC',X,cc,smooth=True)
    for i in range(8): add(box((7.5,0,1.8),(1.6,.9,7.6)),'CONC',X@RZ(i*math.pi/4+.39),(.8,.8,.77))
    add(lathe([(7.07,3.9),(7.07,5.7)],24),'MET',X,(.95,.60,.07),smooth=True)
    add(ring((0,0,8.22),(0,0,1),7.42,7.3,.12,24),'MET',X,(.3,.33,.35))
    for i in range(12): a=i*math.tau/12; rod((7.36*math.cos(a),7.36*math.sin(a),7.2),(7.36*math.cos(a),7.36*math.sin(a),8.3),.1,'MET',X,(.3,.33,.35))
    bx(-4.2,1.6,-2.8,2.8,7.2,10.4,'CORR',X,(.72,.78,.76)); bx(-4.5,1.9,-3.1,3.1,10.4,10.7,'MET',X,(.3,.33,.35)); bx(1.6,1.68,-.7,.7,7.2,9.3,'MET',X,(.1,.12,.13))
    for s in (-1,1):
        add(cyl((3.9,s*2.3,7.2),(3.9,s*2.3,9.3),1.45,seg=14),'MET',X,tl,smooth=True); add(cyl((3.9,s*2.3,9.3),(3.9,s*2.3,9.75),1.0,seg=12),'MET',X,(.5,.5,.5),smooth=True)
        add(tube([(3.9,s*2.3,9.5),(4.6,s*2.3,10.9),(6.6,s*2.3,11.2),(8.8,s*2.3,9.6),(10.2,s*2.3,5.2),(11.8,s*2.4,2.0),(15,s*2.5,1.0),(28,s*2.6,1.0),(44,s*2.8,1.0),(50,s*3.0,.3),(54,s*3.2,-1.6)],1.25,10,3),'MET',X,tl,smooth=True)
        for u in (17,25,33,41): add(cyl((u,s*(2.5+(u-15)*.01),1.0),(u+.4,s*(2.5+(u-15)*.01),1.0),1.55,seg=10),'MET',X,(.5,.5,.5),smooth=True)
        bx(11.0,12.6,s*2.4-1.5,s*2.4+1.5,-2,1.3,'CONC',X,(.8,.8,.77))
    add(cyl((-5.4,0,7.2),(-5.4,0,21),.8,seg=10),'MET',X,(.85,.84,.8),smooth=True); add(cyl((-5.4,0,21),(-5.4,0,21.6),1.2,.6,10),'MET',X,(.3,.3,.3),smooth=True)
    for j in range(3): add(cyl((-5.4,0,11.5+j*3.4),(-5.4,0,13.2+j*3.4),.87,seg=10),'MET',X,(.75,.14,.08),smooth=True)
    colround(x,z,7.7,7.9); lcol(X,-1.3,0,3.2,3.1,th,11.4); lcol(X,10.6,0,2.6,3.7,th,10)
for p in POIS['pumps']: pump(*p)
G=lambda x,z,y=1.0:(x,-z,y)
for pts in ([G(302.7,-81.8),G(312,-55),G(324,-22),G(332.3,6.8)],[G(331.5,22.9),G(324,42),G(315,60),G(309.5,72.1)],[G(300,86.5),G(288,97),G(266,105),G(248,107,.4),G(242,107.5,-1.6)]):
    add(tube(pts,.8,8,3),'MET',Matrix(),(.5,.46,.4),smooth=True)
# ---- 西：沉城 + 三座中继塔 ----
def relay(x,z,k):
    r0=k*.5; X=W(x,z,0,r0); g=(.36,.4,.42)
    add(lathe([(8.7,-2),(8.7,.55),(8.1,1.1),(0,1.1)],20),'CONC',X,(.9,.9,.88),smooth=True); add(ring((0,0,1.08),(0,0,1),7.8,7.1,.07,20,.01),'MET',X,(.9,.6,.08))
    hs_=[1.1+3*i for i in range(7)]; rr=lambda h:2.1-(h-1.1)/18*1.5; cs=[(1,1),(-1,1),(-1,-1),(1,-1)]
    for sx,sy in cs: beam((sx*2.1,sy*2.1,1.1),(sx*.6,sy*.6,19.1),.26,'MET',X,g)
    for i in range(6):
        a,b=rr(hs_[i]),rr(hs_[i+1])
        for j in range(4):
            p,q=cs[j],cs[(j+1)%4]; rod((p[0]*b,p[1]*b,hs_[i+1]),(q[0]*b,q[1]*b,hs_[i+1]),.14,'MET',X,g)
            u,v=(p,q) if (i+j)%2 else (q,p); rod((u[0]*a,u[1]*a,hs_[i]),(v[0]*b,v[1]*b,hs_[i+1]),.11,'MET',X,g)
    bx(-.9,.9,-.9,.9,19.1,19.4,'MET',X,g); beam((0,0,19.4),(0,0,25),.12,'MET',X,(.7,.7,.7)); bx(-.22,.22,-.22,.22,19.4,19.95,'MET',X,(1.,.14,.06))
    for a,h in ((.6,16.2),(3.5,14.0)): d=V((math.cos(a),math.sin(a),0)); add(lathe([(0,0),(1.0,.14),(1.5,.5),(1.5,.6),(1.0,.26),(0,.14)],14,d*1.0+V((0,0,h)),d),'MET',X,(.85,.85,.82),smooth=True)
    bx(3.4,5.6,-1.2,1.2,1.1,3.3,'CORR',X,(.6,.66,.62)); bx(3.3,5.7,-1.3,1.3,3.3,3.45,'MET',X,(.3,.3,.3))
    for a in range(6): t=a*math.tau/6+.5; add(cyl((7.4*math.cos(t),7.4*math.sin(t),1.1),(7.4*math.cos(t),7.4*math.sin(t),1.9),.3,seg=8),'MET',X,(.9,.6,.08),smooth=True)
    colround(x,z,8.6,1.8); col(x,z,2.4,2.4,r0,19.8); lcol(X,4.5,0,1.2,1.3,r0,4.1)
for k,p in enumerate(POIS['relays']): relay(*p,k)
TOW=[(-245,-150,32,30,96,'F2',4,(.02,-.03),1),(-345,-160,34,34,132,'F4',0,(-.05,.07),0),(-380,-70,30,34,84,'F1',5,(0,.02),1),(-445,-25,32,30,118,'F2',0,(.03,0),0),(-315,-10,34,32,148,'F4',6,(0,0),1),(-310,75,30,30,72,'F1',3,(.10,.04),0),
     (-235,225,32,34,104,'F2',0,(-.02,.02),1),(-400,178,34,30,124,'F1',5,(.04,-.09),0),(-330,250,30,32,64,'F3',0,(0,.03),0),(-440,100,32,32,92,'F4',4,(-.03,.02),1),(-335,-240,30,30,78,'F1',0,(.11,0),0),(-430,-135,34,30,108,'F2',3,(0,-.04),1)]
LMW[0]=.6
for i,(x,z,w,d,h,f,b_,tl_,pod) in enumerate(TOW):
    rot=R.uniform(-.2,.2); t=TINT[(i+2)%5]; building(x,z,w,d,h,rot,f,b_,tl_,t)
    X=W(x,z,-1.0,rot)@Euler((tl_[0],tl_[1],0)).to_matrix().to_4x4()
    if pod:    # 裙楼
        e=3.2; ph=16; add(box((0,0,ph/2),(w+2*e,d+2*e,ph)),'F3',X,t); bx(-w/2-e-.4,w/2+e+.4,-d/2-e-.4,d/2+e+.4,ph,ph+1.0,'CONC',X,tuple(.8*c for c in t)); col(x,z,w/2+e,d/2+e,rot,ph)
        for k in range(3): q=X@V((R.uniform(-.5,.5)*(w+2*e),R.choice((-1,1))*(d/2+e*.5),ph+1.6)); bush(q.x,-q.y,q.z,R.uniform(1.6,2.8),8)
    elif not b_:  # 退台塔冠 + 天线
        hh=round(h/{'F1':3.2,'F2':4.,'F3':8.,'F4':4.}[f])*{'F1':3.2,'F2':4.,'F3':8.,'F4':4.}[f]; add(box((0,0,6),(w*.56,d*.56,12)),f,X@Matrix.Translation((w*.1,-d*.08,hh)),t); beam((w*.1,-d*.08,hh+12),(w*.1,-d*.08,hh+12+R.uniform(10,22)),.3,'MET',X,(.5,.5,.5))
POIS['towers']=[[t[0],t[1],t[4]] for t in TOW]
LMW[0]=1.
# ---- 北：灯塔街 ----
def lighthouse(x,z):
    X=W(x,z,0); wc=(.8,.78,.74); dk=(.12,.13,.14); rs=lambda h:5.2-(h-8.6)/41.4
    add(lathe([(15.5,-2),(15.5,2.0),(14.6,2.8),(0,2.8)],8),'CONC',X@RZ(math.pi/8),(.9,.9,.88))
    add(lathe([(8.6,2.8),(7.8,7),(5.2,8.6),(4.2,50),(5.9,51),(5.9,51.5),(3.9,51.5),(3.9,53),(0,53)],20),'MET',X,wc,smooth=True)
    for k in range(3): h0=15+k*12; add(lathe([(rs(h0)+.07,h0),(rs(h0+5)+.07,h0+5)],20),'MET',X,(.55,.12,.08),smooth=True)
    add(ring((0,0,52.5),(0,0,1),5.86,5.72,.12,20),'MET',X,dk)
    for i in range(10):
        a=i*math.tau/10; c,s=math.cos(a),math.sin(a); rod((5.79*c,5.79*s,51.5),(5.79*c,5.79*s,52.6),.1,'MET',X,dk); beam((4.3*c,4.3*s,49.0),(5.7*c,5.7*s,50.9),.26,'MET',X,wc)
        a+=math.pi/10; c,s=math.cos(a),math.sin(a); rod((3.78*c,3.78*s,53),(3.78*c,3.78*s,59),.17,'MET',X,dk)
    add(ring((0,0,55.9),(0,0,1),3.9,3.68,.12,20),'MET',X,dk); add(ring((0,0,58.75),(0,0,1),4.1,3.6,.25,20),'MET',X,dk)
    add(cyl((0,0,53),(0,0,54.2),1.1,seg=12),'MET',X,dk,smooth=True); add(cyl((0,0,57.9),(0,0,59),.8,seg=12),'MET',X,dk,smooth=True)
    add(lathe([(0,59),(4.9,59),(4.9,59.35),(0,64.2)],20),'MET',X,(.25,.42,.36),smooth=True); add(lathe([(0,64.0),(.6,64.5),(.6,64.9),(0,65.4)],10),'MET',X,(.6,.5,.2),smooth=True); beam((0,0,65.3),(0,0,68.4),.09,'MET',X,dk)
    bx(-1.5,1.5,7.3,8.75,2.8,6.4,'CONC',X,(.7,.69,.66)); bx(-1.0,1.0,8.75,8.83,2.8,5.6,'MET',X,(.1,.16,.2))
    for i,h in enumerate((11,22.5,34.5,46.5)): r=rs(h); bx(-.45,.45,r-.25,r+.1,h,h+1.7,'MET',X@RZ(1.2+i*1.9),(.05,.07,.09))
    Xh=X@RZ(2.75)@Matrix.Translation((11.2,0,2.8)); add(box((0,0,1.6),(4,5,3.2)),'F1',Xh,(1.,.84,.56)); add(loft([[(sx*2.5,-3.1,3.2),(sx*2.5,3.1,3.2),(sx*2.5,0,4.7)] for sx in (-1,1)]),'CORR',Xh,(.5,.2,.14))
    for i in range(3): bx(-2.2,2.2,14.2+i*1.1,15.3+i*1.1,-2,2.1-i*.65,'CONC',X,(.8,.8,.78))
    colround(x,z,8.4,53.7); colround(x,z,15.2,3.5); POIS['lamp']=[x,56,z]; POIS['lighthouse']=[x,z]
lighthouse(70,300)
for k in range(14): a=R.uniform(0,6.28); r=R.uniform(15.5,20); chunk(70+math.cos(a)*r,300+math.sin(a)*r,R.uniform(0,2.4),R.uniform(2.5,5))
RC=[(.5,.2,.14),(.2,.36,.4),(.72,.7,.64),(.34,.4,.26),(.6,.42,.2)]
def shack(x,z,rot,w=7,d=5.5,fac='F1',h=3.2):
    X=W(x,z,0,rot)
    for sx in (-1,0,1):
        for sy in (-1,1): beam((sx*(w/2+.3),sy*(d/2+.3),-1.6),(sx*(w/2+.3)+R.uniform(-.25,.25),sy*(d/2+.3),2.3),.3,'CONC',X,(.4,.33,.26))
    bx(-w/2-1.1,w/2+1.1,-d/2-1.1,d/2+1.6,2.3,2.6,'CONC',X,(.56,.43,.31))
    add(box((0,0,h/2),(w,d,h)),fac,X@Matrix.Translation((0,0,2.6)),(1.,R.uniform(.78,.88),R.uniform(.5,.62)))
    e=.7; z0=2.6+h; rh=R.uniform(1.3,1.9); add(loft([[(sx*(w/2+e),-d/2-e,z0),(sx*(w/2+e),d/2+e,z0),(sx*(w/2+e),0,z0+rh)] for sx in (-1,1)]),'CORR',X,R.choice(RC))
    a,b=R.uniform(-.3,.3)*w,R.uniform(-.2,.2)*d; beam((a,b,z0+.4),(a,b,z0+rh+R.uniform(.8,1.6)),.22,'MET',X,(.25,.25,.25))
    px,py=w/2+.8,d/2+1.3; beam((px,py,2.6),(px,py,5.4),.1,'MET',X,(.2,.2,.2)); bx(px-.22,px+.22,py-.22,py+.22,5.0,5.45,'MET',X,(1.,.72,.3))
    if R.random()<.6: add(cyl((-w/2-.6,d/2+.9,2.6),(-w/2-.6,d/2+.9,3.7),.5,seg=10),'MET',X,R.choice(CC),smooth=True)
    col(x,z,w/2+1.1,d/2+1.3,rot,2.6+h+1.3)
def pontoon(a,b,w=3.2):
    th=srot(a,b); L=math.hypot(b[0]-a[0],b[1]-a[1]); X=W((a[0]+b[0])/2,(a[1]+b[1])/2,0,th); n=max(int(L/9),1)
    bx(-L/2,L/2,-w/2,w/2,.55,1.15,'CONC',X,(.56,.43,.31))
    for i in range(n+1):
        u=-L/2+1+i*(L-2)/n
        for s in (-1,1): add(cyl((u-.8,s*(w/2+.3),.75),(u+.8,s*(w/2+.3),.75),.5,seg=8),'MET',X,R.choice(((.75,.42,.1),(.1,.26,.42),(.3,.3,.3))),smooth=True)
        if i%2==0: beam((u,w/2-.25,-1.5),(u+R.uniform(-.15,.15),w/2-.25,3.0),.24,'CONC',X,(.4,.33,.26))
    col((a[0]+b[0])/2,(a[1]+b[1])/2,L/2,w/2,th,1.85)
def boat(x,z,rot,t,s=1.,roll=0):
    X=W(x,z,.72,rot)@Matrix.Rotation(roll,4,'X')@Matrix.Scale(s,4)
    add(loft([[(u,-w,1.0),(u,-w*.75,.1),(u,0,-.25),(u,w*.75,.1),(u,w,1.0)] for u,w in ((-3.2,.9),(-1.5,1.3),(1.2,1.25),(2.8,.75),(3.7,.08))]),'MET',X,t)
    bx(-2.4,-.6,-.8,.8,1.0,2.3,'MET',X,(.8,.78,.72)); bx(-2.6,-.4,-.95,.95,2.3,2.42,'MET',X,(.3,.3,.3)); col(x,z,3.6*s,1.3*s,rot,2.2)
PA=((-30,296),(50,300)); PB=((88,303),(140,313)); PC=((8,299),(8,338))
for p in (PA,PB,PC): pontoon(*p)
for x,z,r,f in ((-22,304.5,.05,'F1'),(-5,305.5,.04,'F2'),(13.5,306.5,.06,'F1'),(31,307.5,.03,'F4'),(-14,288,.05,'F2'),(4,289,.07,'F1'),(22,290,.02,'F1'),(40,291,.06,'F2'),(99,313,.2,'F1'),(119,317,.17,'F2'),(105,297.5,.2,'F4'),(126,301.5,.18,'F1'),(-3,322,1.5,'F1')):
    shack(x,z,r+R.uniform(-.05,.05),R.uniform(6,8),R.uniform(5,6),f,{'F1':3.2,'F2':4.,'F4':4.}[f])
POIS['shelter']=[45,302,95]
for x,z,r,t,s,ro in ((13,318,1.5,CC[1],1,0),(13,330,1.62,CC[4],1.2,.05),(3,334,1.4,CC[0],1,0),(60,281,.3,CC[3],1.1,0),(146,306,2.2,CC[2],1,-.5),(-36,306,.8,CC[4],1.3,.9)): boat(x,z,r,t,s,ro)
if SG:
    X=W(-37,290,0,.25); cell=SG['v1']; hh=9
    for s in (-1,1): beam((s*1.5,0,-1.5),(s*1.5,0,12.4),.3,'MET',X,(.3,.33,.35))
    beam((-1.5,0,12.2),(1.5,0,12.2),.3,'MET',X,(.3,.33,.35)); sign(0,2.6,hh*(cell[2]-cell[0])/(cell[3]-cell[1]),hh,cell,X)
BW=[(62+112*math.cos(math.radians(a)),252+112*math.sin(math.radians(a))) for a in range(42,139,8)]
sweep(BW,[(-5.5,-2),(-2.4,3.2),(2.4,3.2),(5.5,-2)],'CONC',(.84,.84,.82))
for a,b in zip(BW,BW[1:]): colseg(a,b,4.2,3.9)
for p in BW:
    for k in range(3): chunk(p[0]+R.uniform(-8,8),p[1]+R.uniform(-8,8),R.uniform(.3,2.6),R.uniform(2.,4.),(.84,.84,.82))
for p in (BW[0],BW[-1]): X=W(p[0],p[1],0); add(cyl((0,0,3.2),(0,0,7.5),.5,.35,10),'MET',X,(.8,.78,.74),smooth=True); bx(-.4,.4,-.4,.4,7.5,8.3,'MET',X,(1.,.16,.06)); col(p[0],p[1],.8,.8,0,8)
POIS['breakwater']=[[round(a,1),round(b,1)] for a,b in BW]
def ferris(x,z,rot,r=44):
    X=W(x,z,0,rot)@Matrix.Rotation(.10,4,'X'); c=V((0,0,30))
    for s in(-1.6,1.6):
        for k in range(24): a,b=k*math.tau/24,(k+1)*math.tau/24; rod((math.cos(a)*r,s,30+math.sin(a)*r),(math.cos(b)*r,s,30+math.sin(b)*r),.8,'MET',X,(.6,.62,.62)); rod((0,s,30),(math.cos(a)*r,s,30+math.sin(a)*r),.35,'MET',X,(.6,.62,.62))
        for t in(-20,20): beam((0,s*3,30),(t,s*5,-4),1.6,'MET',X,(.5,.52,.53))
    for k in range(24):
        a=k*math.tau/24; p=(math.cos(a)*(r+2),0,30+math.sin(a)*(r+2)-3)
        if p[2]>0 and R.random()<.85: add(lathe([(0,-1.8),(2,-1.4),(2.2,.6),(1.4,2),(0,2.4)],10,p),'MET',X,CC[k%6],smooth=True)
    F=W(x,z,0,rot); lcol(F,0,0,42,2.4,rot,17)
    for sx in (-1,1):
        for sy in (-1,1): lcol(F,sx*15,sy*7.4,2.6,1.5,rot,9); lcol(F,sx*10.6,sy*6.6,2.6,1.5,rot,18)
LMW[0]=.8; ferris(-150,300,.5); LMW[0]=1.; POIS['ferris']=[-150,300]
# ---- 南：旧港 ----
PT=1.1
def slab(x0,x1,z0,z1,nov=0,rails=0):
    """码头面：z0<z1（z1 = 靠北一端）；nov=1 时北端不出檐（接在岸壁上）"""
    X=W(0,0); o=.4; bx(x0,x1,-z1,-z0,-2,PT-.35,'CONC',X,(.84,.84,.82)); bx(x0-o,x1+o,-z1-(0 if nov else o),-z0+o,PT-.35,PT,'CONC',X,(.95,.95,.93))
    col((x0+x1)/2,(z0+z1)/2,(x1-x0)/2+o,(z1-z0)/2+o,0,PT+.7); xc=(x0+x1)/2; L=z1-z0
    if rails:
        for i in range(int(L/15)):
            zz=z0+L*(i+.5)/int(L/15)
            for s in (-1,1): xx=(x0 if s<0 else x1)-s*1.0; add(cyl((xx,-zz,PT),(xx,-zz,PT+.9),.45,.38,8),'MET',X,(.75,.6,.1),smooth=True)
        for s in (-9,9): bx(xc+s-.14,xc+s+.14,-z1+1,-z0-1,PT,PT+.15,'MET',X,(.28,.26,.24))
        bx(xc-4,xc+4,-z1+1,-z0-2,PT,PT+.05,'ASPH',X)
QN,QS=-232,-268
slab(138,265,QS,QN); slab(142,174,-410,QS-.4,1,1); slab(231,263,-365,QS-.4,1,1); slab(-161,-131,-446,-400,0,1)
POIS['piers']=[[158,QS,-410,32],[247,QS,-365,32],[-146,-400,-446,30]]; POIS['quay']=[138,265,QS,QN]; POIS['pierTop']=PT
POIS['cranes']=[[158,-285],[158,-388],[247,-310],[-146,-424]]
crane(158,-285,math.pi/2,False,PT); crane(158,-388,math.pi/2,False,PT); crane(247,-310,-math.pi/2,True,PT); crane(-146,-424,math.pi,False,PT)
def shed(x,z,w,d,h,rot,t,y=-1,tilt=0):
    X=W(x,z,y,rot)@Matrix.Rotation(tilt,4,'Y'); rh=d*.22; n=int(w/11)
    bx(-w/2,w/2,-d/2,d/2,0,h,'CORR',X,t); add(loft([[(sx*(w/2+.8),-d/2-.8,h),(sx*(w/2+.8),d/2+.8,h),(sx*(w/2+.8),0,h+rh)] for sx in (-1,1)]),'CORR',X,tuple(.68*c for c in t))
    bx(-w/2-.3,w/2+.3,-d/2-.3,d/2+.3,0,.6,'CONC',X,(.8,.8,.78))
    for i in range(n):
        u=(i-(n-1)/2)*11
        if R.random()<.8: bx(u-3.2,u+3.2,d/2,d/2+.12,.6,min(h-1.5,6.5),'MET',X,(.1,.12,.13))
    for k in range(R.randint(1,3)): u=R.uniform(-.4,.4)*w; add(cyl((u,R.uniform(-.2,.2)*d,h+rh*.5),(u,R.uniform(-.2,.2)*d,h+rh+1.2),.7,seg=8),'MET',X,(.4,.4,.4),smooth=True)
    col(x,z,w/2+.3,d/2+.3,rot,y+h+rh*.6+.7)
    return X
X3=shed(190,-243,44,15,9,0,(.62,.66,.64),PT); shed(240,-243,34,15,8,0,(.6,.3,.2),PT); shed(300,-250,40,18,9,-.06,(.3,.42,.46),-1,.03)
if SG: cell=SG['v7']; hh=8; sign(0,3.5,hh*(cell[2]-cell[0])/(cell[3]-cell[1]),hh,cell,X3@Matrix.Translation((-23.6,0,0)))
for a in ((160,-318,0,2,3,3),(164,-405.5,0,2,2,2),(247,-285,0,2,3,3),(247,-345,.1,2,2,4),(214,-260,0,3,2,3),(-146,-404.5,0,2,1,2)): stack(*a,PT)
for a in ((60,-237,.4,2,2,2),(-46,-236,1.2,1,2,2),(200,-205,.2,2,2,3)): stack(*a)
for x,z in ((196,-300),(210,-336),(188,-352),(222,-285),(118,-268)): cont(W(x,z,R.uniform(-1.2,-.2),R.uniform(0,6))@Euler((R.uniform(-.35,.35),R.uniform(-.35,.35),0)).to_matrix().to_4x4(),R.choice(CC))
# ---- 西南：海蛇水域边上的沉船、管子 ----
def wreck(x,z,rot,roll,sink,t=(.36,.13,.09)):
    X=W(x,z,sink,rot)@Matrix.Rotation(roll,4,'X')
    add(loft([hs(-26,4,1,10),hs(-22,7,0,9.5),hs(-8,7.6,-.5,9),hs(10,7.4,-.5,9),hs(20,5,0,10),hs(27,.4,3,11.5)]),'MET',X,t)
    bx(-22,-12,-5,5,9,14.5,'MET',X,(.7,.69,.65)); bx(-20,-14,-5.1,5.1,11.5,12.8,'MET',X,(.05,.07,.09)); add(cyl((-17,0,14.5),(-17.5,0,19),1.3,1.1,12),'MET',X,(.6,.3,.1),smooth=True)
    for u in (-2,8): bx(u-2.5,u+2.5,-4,4,9,9.8,'MET',X,(.3,.3,.3))
    col(x,z,27,7.5,rot,6.5)
LMW[0]=.8; wreck(-204,-180,.06,1.2,-4.5); POIS['wrecks']=[[-204,-180],[-334,-302]]
for dx,dz,tl_,ry in ((-3,0,.10,0),(2.5,4,-.05,.2),(0,-6,.22,-.3)):
    X=W(-334+dx,-302+dz,1.2,math.pi/2+ry)@Matrix.Rotation(tl_,4,'Y'); add(cyl((-10,0,0),(10,0,0),1.9,seg=14),'MET',X,(.42,.3,.2),smooth=True)
    for s in (-1,1): add(cyl((s*10,0,0),(s*10.06,0,0),1.6,seg=14),'MET',X,(.03,.03,.04))
col(-334,-302,5,12,0,4.4); LMW[0]=1.
# ---- 散件 ----
def clearp(x,z,m=26):
    if math.hypot(x,z+385)<131 or math.hypot(x+210,z+300)<115 or math.hypot(x,z)>466: return False
    return all(math.hypot(x-p[0],z-p[1])>m for p in POIS['pumps']+POIS['relays'])
for cx,cz,rx,rz,n in ((-340,20,110,230,40),(60,300,110,45,8),(370,10,90,170,18),(190,-290,110,70,12)):
    for k in range(n):
        x,z=cx+R.uniform(-rx,rx),cz+R.uniform(-rz,rz)
        if not clearp(x,z): continue
        for j in range(R.randint(2,5)): chunk(x+R.uniform(-5,5),z+R.uniform(-5,5),R.uniform(.5,2),R.uniform(1,3.2))
        if R.random()<.8: bush(x,z,1.9,R.uniform(1.6,3.2),10)
for k in range(18):
    x,z=R.uniform(-440,-230),R.uniform(-200,260)
    if clearp(x,z,12): car(x,z,R.uniform(.7,1.15),R.uniform(0,6.3),R.choice(((.5,.12,.08),(.2,.3,.42),(.6,.58,.5),(.62,.45,.15))))
for i in range(16):      # 沉城主街的路灯
    for s in (-1,1):
        z=-200+i*28; x=-282+s*14+(z*.02)
        if R.random()<.35 or not clearp(x,z,14): continue
        X=W(x,z,-1,0)@Euler((R.uniform(-.16,.16),R.uniform(-.16,.16),0)).to_matrix().to_4x4(); beam((0,0,0),(0,0,11.5),.34,'MET',X,(.22,.25,.27)); beam((0,0,11.3),(-s*4,0,12.2),.22,'MET',X,(.22,.25,.27)); bx(-s*4.8,-s*3.4,-.3,.3,12.1,12.35,'MET',X,(.6,.6,.56))
for k in range(8):
    x,z=R.choice(((-300,40),(380,-40),(60,270),(200,-200)))
    x+=R.uniform(-80,80); z+=R.uniform(-80,80)
    if clearp(x,z,30): cont(W(x,z,R.uniform(-.6,.4),R.uniform(0,6))@Euler((R.uniform(-.3,.3),R.uniform(-.3,.3),0)).to_matrix().to_4x4(),R.choice(CC))
# ===== 远景：r 600–1000 的天际线，太阳方向留海口 =====
for k in range(124):
    a=R.uniform(0,6.283); r=R.uniform(600,1000); x,z=math.sin(a)*r,math.cos(a)*r
    if abs(a-.66)<.17 and r<900: continue
    building(x,z,R.uniform(28,52),R.uniform(28,52),R.uniform(55,150)+(r-600)*.14,R.uniform(0,3),R.choice(('F1','F2','F4','F2')),0,(R.uniform(-.05,.05),R.uniform(-.05,.05)),TINT[k%5],far=True)
# ===== 合并 =====
def join(lst,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in lst: o.select_set(True)
    bpy.context.view_layer.objects.active=lst[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=name; return o
if MODE=='map':      # 只导出碰撞盒 / 兴趣点，检查布局用
    json.dump(dict(cols=COL,pois=POIS),open('out/map.json','w')); print('map',len(COL),len(OB),sum(len(o.data.vertices) for o in OB)); sys.exit()
_n=[o for o in OB if not o['far']]; _f=[o for o in OB if o['far']]; print('objs',len(_n),len(_f),round(time.time()-T0,1),flush=True); nearO=join(_n,'near'); farO=join(_f,'far')
b=bmesh.new(); b.from_mesh(nearO.data); n0=len(b.faces); bmesh.ops.delete(b,geom=[f for f in b.faces if all(v.co.z<.6 for v in f.verts)],context='FACES'); print('underwater faces removed',n0-len(b.faces)); b.to_mesh(nearO.data); b.free()   # 水面不透明：水下的面永远看不见
tri=lambda o:(o.data.calc_loop_triangles(),len(o.data.loop_triangles))[1]
print('near',tri(nearO),'far',tri(farO),'col',len(COL),'t',round(time.time()-T0,1))
# 预览材质
for s in SLOTS:
    m=mat(s); nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=0; b.inputs['Roughness'].default_value=.8
    vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='tint'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; nt.links.new(vc.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.4,.38,.35,1) if s!='MET' else (1,1,1,1)
    p={'CONC':'concrete_wall_008_diff','ASPH':'asphalt_02_diff','CORR':'corrugated_iron_diff','CONT':'container_side_diff'}.get(s); f=None
    if s[0]=='F': f=f'tex/{s}_c.webp'
    elif p: f='../assets/tex/'+p+'.jpg'
    elif s=='SIGN' and SG: f='out/signs.png'
    elif s=='LEAF': f='out/leaf.png'
    if f and __import__('os').path.exists(f):
        ti=nt.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(__import__('os').path.abspath(f)); nt.links.new(ti.outputs[0],mx.inputs[7])
        uvn=nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map='UVMap'; nt.links.new(uvn.outputs[0],ti.inputs[0])
        if s=='LEAF': nt.links.new(ti.outputs[1],b.inputs['Alpha'])
    nt.links.new(mx.outputs[2],b.inputs['Base Color'])
S_=V((.608,-.778,.156))
def world(sun=True,sky=True):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    if sky:
        a=np.load('out/sky.npy')[::4,::4]; a=a[::-1]; H_,W_=a.shape[:2]; im=bpy.data.images.new('sky',W_,H_,float_buffer=True); im.colorspace_settings.name='Non-Color'
        im.pixels.foreach_set(np.concatenate([a,np.ones((H_,W_,1),np.float32)],-1).ravel()); e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=im
        tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Generated'],mp.inputs[0])
        # Blender: u=atan2(y,-x)/2π+.5 ；three: u=atan2(z,x)/2π+.5, z=-y → 把 (x,y,z) 映成 (-x,-y,z)
        mp.inputs['Rotation'].default_value=(0,0,math.pi); nt.links.new(mp.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.0
    else: bg.inputs[1].default_value=0
def sunlamp():
    l=bpy.data.lights.new('sun','SUN'); l.energy=6.5; l.color=(1,.56,.28); l.angle=math.radians(1.4); o=bpy.data.objects.new('sun',l); o.rotation_euler=S_.to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(o); return o
if MODE=='prev':
    world(); sunlamp(); me=bpy.data.meshes.new('w'); me.from_pydata([(-2500,-2500,.7),(2500,-2500,.7),(2500,2500,.7),(-2500,2500,.7)],[],[(0,1,2,3)]); g=bpy.data.objects.new('w',me); sc.collection.objects.link(g); m=mat('water'); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.05,.07,1); b.inputs['Roughness'].default_value=.06; b.inputs['Metallic'].default_value=0; me.materials.append(m)
    sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.cycles.transparent_max_bounces=6; sc.render.resolution_x,sc.render.resolution_y=900,460; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.6
    bpy.data.cameras
    G3=lambda x,y,z:(x,-z,y)
    def shot(path,loc,tgt,lens=50,ortho=0):
        c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=6000; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(tgt)-V(loc)).to_track_quat('-Z','Y').to_euler()
        if ortho: c.type='ORTHO'; c.ortho_scale=ortho; sc.render.resolution_x,sc.render.resolution_y=1400,1400
        else: sc.render.resolution_x,sc.render.resolution_y=900,460
        sc.camera=o; sc.render.filepath=path; sc.render.image_settings.file_format='JPEG'; bpy.ops.render.render(write_still=True)
    vs={'a':((8,190,17),(0,0,20),24),'b':((-60,-60,60),(60,60,0),24),'c':((30,70,12),(-150,-60,18),24),'d':((0,-60,120),(0,60,0),20),'e':((-60,40,14),(150,-30,30),24),'T':((0,0,900),(0,.01,0),50,1010),'n':(G3(15,14,262),G3(70,26,300),24),'m':(G3(120,9,285),G3(40,6,300),28),'p':(G3(225,15,-40),G3(338,6,-5),24),'q':(G3(255,10,130),G3(305,6,85),28),'r':(G3(-235,15,-60),G3(-300,22,-95),24),'s':(G3(-300,30,110),G3(-385,30,35),20),'h':(G3(40,16,-250),G3(158,22,-320),22),'i':(G3(0,16,-230),G3(0,20,-400),20),'w':(G3(-150,14,-215),G3(-210,3,-300),20),'S':(G3(0,14,-62),G3(0,14,-300),28),'N':(G3(0,14,-62),G3(0,14,200),28)}
    for k in sys.argv[2]: a,b,l,*o=vs[k]; sc.camera=None; shot(f'out/city_{k}.jpg',a,b,l,*o)
    sys.exit()
exec(open('city_bake.py').read())
