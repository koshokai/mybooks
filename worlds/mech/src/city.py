import sys; sys.path.insert(0,'.')
from lib import *; import json, time, numpy as np
T0=time.time(); MODE=sys.argv[1]; R=random.Random(20)
reset(); sc=bpy.context.scene
OB=[]; COL=[]; SLOTS=['F1','F2','F3','F4','CONC','MET','ASPH','CORR','CONT','SIGN','LEAF']; SCALE={'CONC':6.,'MET':5.,'ASPH':9.,'CORR':4.,'CONT':6.}
def W(x,z,y=0,rot=0): return Matrix.Translation((x,-z,y))@Matrix.Rotation(rot,4,'Z')   # three 坐标 → Blender
def add(bm,m,xf=Matrix(),tint=(1,1,1),scale=None,uvs=None,far=False,keep=False):
    ul=(bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')); bm.normal_update(); s=1/(scale or SCALE.get(m,16.)); ox,oy=R.random()*4//1/4,0
    if not keep:
        for f in bm.faces:
            n=f.normal; a=max(range(3),key=lambda i:abs(n[i]))
            for l in f.loops:
                c=l.vert.co; u,v=((c.y,c.z) if a==0 else (c.x,c.z) if a==1 else (c.x,c.y)); l[ul].uv=((u if not(a==0 and n.x<0 or a==1 and n.y>0) else -u)*s+ox,v*s)
    bm.transform(xf); me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('m',me); sc.collection.objects.link(o); me.materials.append(mat(m))
    a=me.color_attributes.new('tint','BYTE_COLOR','CORNER'); t=(*tint,1.); a.data.foreach_set('color',np.tile(np.array(t,np.float32),len(me.loops)))
    o['far']=far; OB.append(o); return o
def bx(x0,x1,y0,y1,z0,z1,m,xf,tint=(1,1,1),**k): return add(box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(abs(x1-x0),abs(y1-y0),abs(z1-z0))),m,xf,tint,**k)
def beam(a,b,w,m,xf,tint,h=None):
    a,b=V(a),V(b); d=b-a; f=frame(a,d.orthogonal() if abs(d.normalized().z)>.95 else V((0,0,1)).cross(d),d); h=h or w; L=d.length
    add(box((0,L/2,0),(w,L,h)),m,xf@f,tint)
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
 (-156,-96,30,32,70,'F1'),(160,-104,30,30,58,'F2'),(-160,-150,34,30,64,'F3'),(164,-160,30,34,92,'F1'),(-54,-206,30,28,78,'F2'),(58,-212,30,30,70,'F4'),(0,-262,40,26,60,'F1'),(-112,-206,30,30,56,'F1'),(116,-212,32,30,66,'F3'),(158,176,30,30,62,'F2'),(-160,180,32,30,74,'F1'),(-52,238,30,28,96,'F2'),(62,242,30,30,80,'F4')]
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
for x in list(range(-318,-30,36))+list(range(46,330,36)): pier(x,HW); abs(x)<240 and col(x,130,2.6,3.6,0,20)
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
def crane(x,z,rot,broken=False):
    X=W(x,z,-1,rot); t=(.62,.17,.06); 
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
        for sy in(-13,13): q=X@V((sx,sy,0)); col(q.x,-q.y,1.8,1.8,rot,44)
crane(168,-10,math.pi/2+.1); crane(172,46,math.pi/2-.06,True)
def stack(x,z,rot,nx,nz,hh):
    for i in range(nx):
        for j in range(nz):
            for k in range(R.randint(1,hh)): cont(W(x,z,-.4,rot)@Matrix.Translation(((i-(nx-1)/2)*6.4,(j-(nz-1)/2)*2.7,k*2.62))@Matrix.Rotation(R.uniform(-.03,.03),4,'Z'),R.choice(CC))
    col(x,z,nx*3.2,nz*1.35,rot,hh*2.6)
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
# ===== 远景 =====
for k in range(74):
    a=R.uniform(0,6.283); r=R.uniform(330,720); x,z=math.sin(a)*r,math.cos(a)*r
    if abs(a-.66)<.20 and r<600: continue      # 太阳方向留一道海口
    building(x,z,R.uniform(24,44),R.uniform(24,44),R.uniform(40,120)+ (r-330)*.12,R.uniform(0,3),R.choice(('F1','F2','F4','F2')),0,(R.uniform(-.05,.05),R.uniform(-.05,.05)),TINT[k%5],far=True)
def ferris(x,z,rot,r=44):
    X=W(x,z,0,rot)@Matrix.Rotation(.10,4,'X'); c=V((0,0,30))
    for s in(-1.6,1.6):
        for k in range(24): a,b=k*math.tau/24,(k+1)*math.tau/24; beam((math.cos(a)*r,s,30+math.sin(a)*r),(math.cos(b)*r,s,30+math.sin(b)*r),.8,'MET',X,(.6,.62,.62)); beam((0,s,30),(math.cos(a)*r,s,30+math.sin(a)*r),.35,'MET',X,(.6,.62,.62))
        for t in(-20,20): beam((0,s*3,30),(t,s*5,-4),1.6,'MET',X,(.5,.52,.53))
    for k in range(24):
        a=k*math.tau/24; p=(math.cos(a)*(r+2),0,30+math.sin(a)*(r+2)-3)
        if p[2]>0 and R.random()<.85: add(lathe([(0,-1.8),(2,-1.4),(2.2,.6),(1.4,2),(0,2.4)],10,p),'MET',X,CC[k%6])
n0=len(OB); ferris(-150,300,.5)
X=W(70,300,0); add(lathe([(9,-2),(8,6),(5.2,8),(4.2,46),(5.6,47),(5.6,49),(3.6,49),(3.6,55),(4.6,55.4),(0,60)],20),'MET',X,(.8,.78,.74)); 
for k in range(3): add(lathe([(5.35-.3*k,14+k*11),(5.2-.3*k,19+k*11)],20),'MET',X,(.55,.12,.08))
for k in range(14): chunk(70+R.uniform(-16,16),300+R.uniform(-16,16),R.uniform(0,3),R.uniform(3,7))
for o in OB[n0:]: o['far']=True

# ===== 合并 =====
def join(lst,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in lst: o.select_set(True)
    bpy.context.view_layer.objects.active=lst[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=name; return o
_n=[o for o in OB if not o['far']]; _f=[o for o in OB if o['far']]; print('objs',len(_n),len(_f),round(time.time()-T0,1),flush=True); nearO=join(_n,'near'); farO=join(_f,'far')
tri=lambda o:(o.data.calc_loop_triangles(),len(o.data.loop_triangles))[1]
print('near',tri(nearO),'far',tri(farO),'col',len(COL),'t',round(time.time()-T0,1))
# 预览材质
for s in SLOTS:
    m=mat(s); nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=0; b.inputs['Roughness'].default_value=.8
    vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='tint'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; nt.links.new(vc.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.4,.38,.35,1) if s!='MET' else (1,1,1,1)
    p={'CONC':'concrete_wall_008_diff','ASPH':'asphalt_02_diff','CORR':'corrugated_iron_diff','CONT':'container_side_diff'}.get(s); f=None
    if s[0]=='F': f=f'tex/{s}_c.webp'
    elif p: f='/home/user/mybooks/worlds/mech/assets/tex/'+p+'.jpg'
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
    vs={'a':((8,190,17),(0,0,20),24),'b':((-60,-60,60),(60,60,0),24),'c':((30,70,12),(-150,-60,18),24),'d':((0,-60,120),(0,60,0),20),'e':((-60,40,14),(150,-30,30),24)}
    for k in sys.argv[2]: a,b,l=vs[k]; sc.camera=None; shot(f'out/city_{k}.jpg',a,b,l)
    sys.exit()
exec(open('city_bake.py').read())
