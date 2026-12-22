"""归墟 MAW：最终首领。陨石带来的外星母体，长穿了一座报废的环形挖泥平台。
约 70m 高、90m 宽，原点在水面、主塔正下方。Blender：Z 上，正面 -Y，+X 机体左侧。

导出：exporter.py 里 `import foes_maw as foes`，然后 `python exporter.py maw 2048 10`。
因为体量是普通敌人的十倍，烘焙参数也要放大（否则 AO / 磨损的尺度不对）：
AO 距离 6.5 / 0.9，bevel 半径 0.22，噪声 scale 0.42，mapping (1.3, 1.3, .13)。
成品：79,431 顶点 / 68,890 三角，27 根骨骼（.L 运行时镜像出 .R）。"""
from lib import *
import lib
L='L'; TAU=math.tau; rad=math.radians
RN=random.Random(23)
def ru(a,b): return RN.uniform(a,b)
def pol(r,a,z=0): return V((r*math.sin(a),-r*math.cos(a),z))      # 方位角 a：从正面(-Y)转向 +X
def RZ(a): return Matrix.Rotation(a,4,'Z')
XF=[Matrix.Identity(4)]
def P(bm,m='A',bone='base',bev=0,seg=1,side='C',det=False,ang=28,smooth=True,sh=None):
    if isinstance(bm,list): return [P(b,m,bone,bev,seg,side,det,ang,smooth,sh) for b in bm]
    bm.transform(XF[0]); ob=put(bm,m,bone,bev,seg,side,smooth,ang,None,det)
    if not bev: ob.data.set_sharp_from_angle(angle=rad(sh or 62))
    return ob
def bp(v): return tuple(XF[0]@V(v))
def groove_big(bm, amin=16, chance=.85, gw=.26, gd=.2):
    for f in [f for f in bm.faces if f.calc_area()>amin and len(f.verts)>=4]:
        if RNG.random()>chance: continue
        A=f.calc_area(); per=f.calc_perimeter()
        if A/(per*per)<.03: continue
        if min(l.calc_angle() for l in f.loops)<rad(50): continue
        m=min(1.3,.36*2*A/per)*RNG.uniform(.6,1.0)
        if min(e.calc_length() for e in f.edges)<m*1.9 or 2*A/per<m*1.7: continue
        kw=dict(use_even_offset=True)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=m, depth=0, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.35, depth=-gd, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.6, depth=0, **kw)
        bmesh.ops.inset_individual(bm, faces=[f], thickness=gw*.35, depth=gd*RNG.choice((.35,1,1,1.4)), **kw)
lib.groove=groove_big
def armor2(bm,cuts=(),m='A',bone='base',core='F',gap=.28,bev=.2,mats=None,side='C',cs=.95,seg=1,det=True):
    if core: P(grow(bm,cs),core,bone,0,1,side)
    ps=[bm]
    for co,no in cuts: ps=cut(ps,co,no,gap)
    for i,p in enumerate(ps): P(p,(mats or {}).get(i,m),bone,bev,seg,side,det)
def gs(p,d,w,h,c=.3,nx=(1,0,0)):
    """垂直于 d 的倒角矩形截面；w 沿 nx，h 沿 u=nx×d"""
    p=V(p); nx=V(nx).normalized(); d=V(d).normalized(); u=nx.cross(d).normalized(); a=w/2; b=h/2; c=min(c,a*.6,b*.6)
    return [p+nx*x+u*y for x,y in ((-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c))]
def arcseg(prof,a0,a1,n=5): return loft([[pol(r,a0+(a1-a0)*i/n,z) for r,z in prof] for i in range(n+1)])
def bar(p0,p1,r,seg=6): return cyl(p0,p1,r,seg=seg)
SH=80
def truss(p0,p1,w0,w1,bays,m='A2',bone='base',side='C',rc=.22,rd=.13,nx=(1,0,0),tri=False,skip=()):
    """格构桁架：四(三)根弦杆 + 斜撑"""
    p0,p1=V(p0),V(p1); d=(p1-p0).normalized(); nx=V(nx).normalized(); nx=(nx-d*nx.dot(d)).normalized(); u=d.cross(nx)
    cs=[(1,1),(-1,1),(-1,-1),(1,-1)] if not tri else [(0,1.15),(-1,-.58),(1,-.58)]
    def node(k,i): t=k/bays; w=(w0+(w1-w0)*t)/2; return p0.lerp(p1,t)+nx*cs[i][0]*w+u*cs[i][1]*w
    n=len(cs)
    for i in range(n): P(bar(node(0,i),node(bays,i),rc,7),m,bone,0,side=side,sh=SH)
    for k in range(bays):
        for i in range(n):
            if (k,i) in skip: continue
            j=(i+1)%n; a,b=(node(k,i),node(k+1,j)) if (k+i)%2 else (node(k,j),node(k+1,i))
            P(bar(a,b,rd,5),m,bone,0,side=side,sh=SH); P(bar(node(k,i),node(k,j),rd,5),m,bone,0,side=side,sh=SH)
    for i in range(n): P(bar(node(bays,i),node(bays,(i+1)%n),rd,5),m,bone,0,side=side,sh=SH)
def crystal(p,d,Ln,r,m='V',bone='base',side='C',n=6,tw=None):
    """六棱晶柱：根部略细，四分之三处最粗，尖顶"""
    p=V(p); d=V(d).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); a0=ru(0,1) if tw is None else tw
    R=lambda t,k: [p+d*Ln*t+(u*math.cos(a0+TAU*i/n)+w*math.sin(a0+TAU*i/n))*r*k for i in range(n)]
    P(loft([R(-.06,.7),R(.62,1.0),R(.8,.72),R(1,.03)]),m,bone,0,side=side,sh=30)
def cluster(p,d,n,Ln,r,bone='base',side='C',spread=.6,glow=True):
    p=V(p); d=V(d).normalized(); u=d.orthogonal().normalized(); w=d.cross(u)
    crystal(p,d,Ln,r,'V',bone,side)
    for i in range(n):
        a=TAU*i/n+ru(-.4,.4); k=ru(.35,.75); dd=(d+(u*math.cos(a)+w*math.sin(a))*spread*ru(.6,1.3)).normalized()
        crystal(p+(u*math.cos(a)+w*math.sin(a))*r*ru(.7,1.3),dd,Ln*k,r*k*ru(.7,1.0),'G' if glow and i%3==1 else 'V',bone,side)
def pod(p,r,bone='base',side='C',m='G'):
    P(lathe([(0,-r),(r*.7,-r*.7),(r,0),(r*.7,r*.7),(0,r)],8,p),m,bone,0,side=side)

EYE=V((0,-6,34)); FW=V((0,-1,0)); RE=9.0
def sdir(th,ph): return FW*math.cos(th)+(V((1,0,0))*math.cos(ph)+V((0,0,1))*math.sin(ph))*math.sin(th)

def pontoon(ac,side='C',M=None,Ro=41.0,span=28,trim=0,deck=True):
    Ri=25.5; XF[0]=M or Matrix.Identity(4); B='base'; a0=ac-rad(span/2)+rad(trim); a1=ac+rad(span/2)
    prof=[(Ri,-3),(Ro-2.5,-3),(Ro,-.8),(Ro,3.3),(Ro-.9,4.2),(Ri+.9,4.2),(Ri,3.4)]
    P(arcseg(prof,a0,a1,5),'A' if Ro>40 else 'B',B,.3,1,side,det=True)
    P(arcseg([(Ro-.1,1.5),(Ro+.55,1.7),(Ro+.55,2.7),(Ro-.1,2.9)],a0+.01,a1-.01,5),'F',B,0,side=side)
    P(arcseg([(Ri-.25,4.0),(Ri+1.3,4.0),(Ri+1.3,5.0),(Ri+.4,5.2),(Ri-.25,5.0)],a0+.02,a1-.02,5),'B',B,.12,1,side)
    if deck:
        for s in (-1,1):
            a=ac+s*rad(span*.24); c=pol(33.2+s*1.5,a,4.2)
            P(xf(box((0,0,0),(4.6,3.4,.9)),Matrix.Translation(c)@RZ(a)),'A2' if s>0 else 'B',B,.12,1,side)
            P(xf(cyl((0,0,.4),(0,0,.75),.9,seg=10),Matrix.Translation(c)),'F',B,0,side=side)
            for q in (-.9,.9):
                b=pol(Ro-2.2,a+rad(q*2.6),4.2); P(cyl(b,b+V((0,0,1.5)),.5,.42,8),'F',B,0,side=side); P(cyl(b+V((0,0,1.5)),b+V((0,0,1.75)),.72,seg=8),'F',B,0,side=side)
            t=pol(Ro+.9,a,1.4); P(ring(t-pol(.45,a),pol(1,a),1.5,.75,.9,12,.2),'K',B,0,side=side)
    XF[0]=Matrix.Identity(4)
def tilt(ac,r,ax,ang,sink):
    c=pol(r,ac,0); return Matrix.Translation(c+V((0,0,-sink)))@Matrix.Rotation(ang,4,V(ax))@Matrix.Translation(-c)

def base():
    B='base'
    # ---- 环形浮箱：左 45/75/135 镜像完好；其余各自破损 ----
    for a in (45,75,135): pontoon(rad(a),L)
    pontoon(rad(15),'C',tilt(rad(15),33,pol(1,rad(105)),rad(-9),2.6))                        # 前左：前倾下沉
    pontoon(rad(-15),'C',tilt(rad(-15),33,pol(1,rad(-15)),rad(7),1.2),Ro=35.5,span=20,trim=4,deck=False)   # 前右：外半边被撕掉
    pontoon(rad(105),'C')
    pontoon(rad(-105),'C',tilt(rad(-105),33,pol(1,rad(-105)),rad(-11),1.0))                  # 右后：翘起
    pontoon(rad(165),'C',tilt(rad(165),33,pol(1,rad(255)),rad(13),3.4),deck=False)           # 后左：半沉
    pontoon(rad(-165),'C',None,span=17,trim=0,Ro=41)
    # 浮箱之间的铰接梁
    for a in (30,60,90,120,150):
        for r in (28.5,38):
            c=pol(r,rad(a),2.6); P(xf(box((0,0,0),(1.4,3.2,1.2)),Matrix.Translation(c)@RZ(rad(a)+math.pi/2)),'F',B,.1,1,L)
    # 撕裂处露出的肋骨
    for i in range(5):
        a=rad(-15)+rad(-9+i*4.4); p=pol(35.2,a,ru(-.5,.5)); P(xf(box((0,0,0),(.5,ru(2.5,5.5),.5)),Matrix.Translation(p+pol(1.6,a))@RZ(a)@Matrix.Rotation(ru(-.4,.3),4,'X')),'F',B,0)
    # ---- 中央根瘤 + 旧回转吊座 ----
    rings=[]; RN.seed(5)
    for z,r in ((-3.5,16.5),(.2,14.5),(2.6,11.8),(5.2,9.6),(7.4,8.2),(8.6,7.6)):
        rings.append([pol(r*(1+ru(-.13,.13)),TAU*i/14+z*.07,z+ru(-.4,.4)) for i in range(14)])
    P(loft(rings),'B',B,.35,1)
    P(cyl((0,0,7.6),(0,0,9.3),7.3,7.1,28,.15),'A2',B,0); P(ring((0,0,9.3),(0,0,1),7.9,6.2,.75,36,.12),'S',B,0)
    for i in range(24): b=pol(7.45,TAU*(i+.5)/24,10.02); P(cyl(b,b+V((0,0,.22)),.2,seg=6),'F',B,0)
    for i in range(6):   # 吊座加强肋
        a=TAU*i/6+.3; P(xf(plate([(0,0),(2.6,0),(.5,2.4),(0,2.4)],.4,Matrix.Identity(4)),Matrix.Translation(pol(7.2,a,6.6))@RZ(a)@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(math.pi/2,4,'Y')),'A2',B,.08,1)
    # ---- 寄生根缆：从根瘤爬向浮箱 / 扎进水里 ----
    RN.seed(9)
    def root(a0,a1,r1,z1,rr_,bone=B,side='C',lift=4,dive=False,m='B'):
        p0=pol(7.6,a0,ru(5.5,8)); pm=pol((7.6+r1)*.42,(a0+a1)/2+ru(-.1,.1),ru(4,6)+lift); pn=pol(r1-3,a1,z1+2.2+ru(0,1)); p1=pol(r1,a1,z1)
        pts=[pol(5,a0,7),p0,pm,pn,p1]+([pol(r1+3.5,a1+.05,-3)] if dive else [])
        P(tube(pts,rr_,8,4),m,bone,0,side=side)
        for t in (.3,.55,.8):
            if RN.random()<.5: q=V(pts[2]).lerp(V(pts[3]),t); pod(q+V((0,0,rr_*.8)),rr_*.5,bone,side)
        return p1
    for a0,a1,r1,z1,rr_ in ((20,28,29,4.4,.9),(52,45,30,5.0,1.1),(75,82,27.5,4.6,.7),(100,96,31,4.5,.85),(128,135,30,5.0,1.1),(150,158,27,4.3,.75)):
        root(rad(a0),rad(a1),r1,z1,rr_,B,L)
    for a0,a1,r1,z1,rr_ in ((2,-4,27,-2,1.2),(178,184,26,-2,1.0),(-62,-70,28,4.6,.8),(-118,-112,34,4.8,.7)):
        root(rad(a0),rad(a1),r1,z1,rr_,B,'C',dive=z1<0)
    for a0,a1,rr_ in ((38,34,.8),(66,62,.6)): root(rad(a0),rad(a1),23.5,-1.5,rr_,'rootA',L,lift=5,dive=True)
    for a0,a1,rr_ in ((112,117,.8),(142,147,.65)): root(rad(a0),rad(a1),23.5,-1.5,rr_,'rootB',L,lift=5,dive=True)
    # 根缆爬上吊臂基座
    for a in (45,135):
        for s in (-1,1):
            c=rad(a+s*7); P(tube([pol(29.5,c,4.6),pol(31,c+s*.03,6.2),pol(33,c+s*.08,7.4),pol(35.5,c+s*.1,6.6)],.5,7,4),'B',B,0,side=L)
    # ---- 吊臂基座（45°/135°）----
    for a in (45,135):
        c=pol(34,rad(a),4.2); M=Matrix.Translation(c)@RZ(rad(a))
        P(xf(loft([S(0,-5.6,5.6,-5.6,5.6,1.6),S(1.5,-5.0,5.0,-5.0,5.0,1.5)]),M),'B',B,.2,1,L,det=True)
        P(xf(cyl((0,0,1.5),(0,0,2.25),4.9,seg=28,ch=.12),M),'S',B,0,side=L)
        for i in range(16): b=M@pol(4.45,TAU*i/16,2.25); P(cyl(b,b+V((0,0,.2)),.22,seg=6),'F',B,0,side=L)
        cluster(pol(39.2,rad(a+9),4.2),pol(.5,rad(a+20),1),4,5.5,.7,B,L)
    # ---- 残骸：桩腿、控制室、绞车、倒塌的吊臂、输泥管 ----
    for a,h,lean,sd in ((75,25,0,L),(-105,14.5,.11,'C'),(105,19,-.05,'C')):
        q=pol(38.2,rad(a),-4); t=q+V((0,0,h+4))+pol(lean*h,rad(a)+1.2)
        P(cyl(q,t,1.35,seg=14),'A2' if a!=105 else 'F',B,0,side=sd); P(ring(t-V((0,0,.5)),(0,0,1),1.6,1.0,.7,14,.1),'F',B,0,side=sd)
        for z in (4.2,7.4): P(xf(box((0,0,0),(4.4,4.4,.7)),Matrix.Translation(pol(38.2,rad(a),z+.35))@RZ(rad(a))),'F' if z>5 else 'B',B,.1,1,sd)
        for sx,sy in ((1,1),(-1,1),(1,-1),(-1,-1)): g=Matrix.Translation(pol(38.2,rad(a),0))@RZ(rad(a)); P(bar(g@V((sx*1.9,sy*1.9,4.3)),g@V((sx*1.9,sy*1.9,7.5)),.22),'F',B,0,side=sd)
    M=Matrix.Translation(pol(32.5,rad(105),4.2))@RZ(rad(105)+.25)@Matrix.Rotation(.06,4,'X')       # 控制室
    P(xf(loft([S(0,-3.4,3.4,-2.4,2.4,.3),S(3.3,-3.4,3.4,-2.7,2.4,.3),S(4.1,-3.0,3.0,-1.9,2.2,.4)]),M),'C',B,.14,1,det=True)
    P(xf(box((0,-2.62,2.5),(5.6,.2,1.1)),M),'K',B,0); P(xf(box((0,-2.45,2.5),(6.0,.25,.16)),M),'G',B,0)
    P(bar(M@V((2.4,1.2,4.1)),M@V((2.9,1.6,10.5)),.12),'F',B,0); P(xf(box((-1.6,.6,4.4),(1.6,1.2,.6)),M),'F',B,.08,1)
    M=Matrix.Translation(pol(32.8,rad(-75),4.2))@RZ(rad(-75))                                      # 绞车
    for x in (-2.2,2.2):
        P(xf(cyl((x-1.5,0,2.0),(x+1.5,0,2.0),1.7,seg=16),M),'F',B,0); 
        for e in (-1.6,1.6): P(xf(cyl((x+e-.12,0,2.0),(x+e+.12,0,2.0),2.3,seg=16),M),'A2',B,0)
    P(xf(box((0,0,.4),(9.5,4.6,.8)),M),'B',B,.12,1); P(xf(box((0,2.6,1.9),(2.2,1.6,3.0)),M),'A2',B,.14,1)
    for a,r in ((45,27.2),(75,26.6),(135,27.2),(105,40.2),(45,40.3),(135,40.3)):   # 栏杆残段
        for i in range(4):
            q=pol(r,rad(a-9+i*6),4.2 if r>30 else 5.1); P(bar(q,q+V((0,0,1.5)),.09,4),'F',B,0,side=L if a!=105 else 'C',sh=SH)
        P(tube([pol(r,rad(a-9+i*6),(5.7 if r>30 else 6.6)-(.5 if i==3 and a==75 else 0)) for i in range(4)],.08,4,1),'F',B,0,side=L if a!=105 else 'C')
    for a,r,sz,m_ in ((122,34,(2.6,6.0,2.6),'A'),(127,31.5,(2.6,6.0,2.6),'C'),(-45,29.5,(2.4,2.4,2.4),'A2'),(-128,36,(2.6,6.0,2.6),'A2')):   # 集装箱 / 货箱
        P(xf(box((0,0,sz[2]/2),sz),Matrix.Translation(pol(r,rad(a),4.2))@RZ(rad(a)+ru(-.5,.5))),m_,B,.1,1,det=False)
    for a in (-135,-131.5): P(cyl(pol(31,rad(a),4.2),pol(31,rad(a),8.4),1.5,seg=14,ch=.3),'C' if a<-133 else 'A2',B,0)   # 储罐
    truss(pol(36.5,rad(-103),5.2),pol(12.5,rad(-140),9.6),3.4,2.2,7,'A2',B,'C',.26,.15,nx=(0,0,1))  # 倒塌的吊臂
    P(tube([pol(12.5,rad(-140),9.6),pol(10,rad(-150),7.5),pol(11,rad(-165),3),pol(14,rad(-172),-2)],.16,5,3),'F',B,0)
    pp=[pol(39.4,rad(a),5.15) for a in (58,66,74,82,92,100,108)]                                    # 输泥管
    P(tube(pp,.95,10,2),'F',B,0,side=L)
    for q in pp[1:-1:2]: P(ring(V(q)-V((0,0,.25)),(0,0,1),0,0,0,4) if False else xf(box((0,0,0),(.6,2.6,1.2)),Matrix.Translation((q[0],q[1],4.75))@RZ(math.atan2(q[0],-q[1]))),'B',B,.08,1,L)
    P(tube([pol(39.4,rad(-58),5.15),pol(39.6,rad(-48),5.2),pol(40.5,rad(-40),4.4),pol(42.5,rad(-33),1.0),pol(43.5,rad(-28),-2)],.95,10,3),'F',B,0)
    for a,r,z,n_,Ln in ((-20,31,1.5,6,13),(160,31,1.0,5,10.5),(8,27.5,1,3,5),(-128,28,5,3,5.5),(-88,27.5,4.5,3,4),(-52,37,4.2,3,6.5),(100,28,4.5,3,5)):   # 从破口里长出来的晶簇
        cluster(pol(r,rad(a),z),pol(.35,rad(a)+ru(-1,1),1),n_,Ln,Ln*.13,B,'C')
    for a,r in ((24,12.5),(70,13),(118,12),(163,12.5)): cluster(pol(r,rad(a),2.4),pol(.7,rad(a),1),3,ru(3.5,5.5),.55,B,L)
    return [('base','root',(0,0,0)),('rootA.L','base',tuple(pol(7.6,rad(52),7))),('rootB.L','base',tuple(pol(7.6,rad(127),7)))]

def spire():
    Sp='spire'
    P(cyl((0,0,10.05),(0,0,10.9),7.5,7.2,28,.12),'F',Sp,0)
    # 旧吊机机房 + 配重，已被主干吞掉一半
    P(loft([S(10.9,-2.9,2.9,2.2,8.4,.5),S(14.8,-2.9,2.9,2.6,8.4,.5),S(15.9,-2.3,2.3,3.4,8.0,.5)]),'A2',Sp,.16,1,det=True)
    P(box((0,9.6,12.4),(7.4,2.6,2.8)),'B',Sp,.2,1); P(box((0,5.3,13.5),(6.05,2.2,1.2)),'K',Sp,0)
    # 主干：带凹槽的扭转柱，绕到眼球后方再回到轴线
    CL=[(10.7,0,6.3),(15,1.2,5.6),(20,3.6,5.0),(25,7.6,4.5),(30,10.7,4.1),(34,11.7,3.9),(38,10.9,3.8),(42,8.3,3.7),(46,4.5,3.5),(50,1.3,3.2),(53.4,0,3.0)]
    C_=[V((0,y,z)) for z,y,r in CL]; rings=[]
    def fr(i):
        t=(C_[min(i+1,len(C_)-1)]-C_[max(i-1,0)]).normalized(); u=V((1,0,0)); w=t.cross(u).normalized(); return t,u,w
    for i,(z,y,r) in enumerate(CL):
        t,u,w=fr(i); tw=i*.16
        rings.append([C_[i]+(u*math.cos(tw+TAU*k/14)+w*math.sin(tw+TAU*k/14))*r*(1.1 if k%2 else .86) for k in range(14)])
    P(loft(rings),'B',Sp,.12,1)
    # 脊椎甲片（背侧）+ 背刺
    for i in range(1,len(CL)-1):
        t,u,w=fr(i); c=C_[i]; r=CL[i][2]; out=-w if (-w).y>0 or i<3 else -w
        out=w if w.y>0 else -w
        pts=[]
        for a in (-1.0,-.5,0,.5,1.0):
            dd=(out*math.cos(a)+u*math.sin(a))
            for h,k in ((-1.7,1.02),(1.5,1.02),(-1.2,1.3),(1.9,1.34)): pts.append(c+dd*r*k*(1 if abs(a)<.9 else .96)+t*h)
        P(hull(pts),'A' if i%3 else 'A2',Sp,.16,1,det=False)
        if i%2==0 and i>2: crystal(c+out*r*1.2+t*.5,out+t*.5,ru(3.5,5.5),.55,'V',Sp)
        if i in (3,6,8): pod(c+out*r*1.38-t*2.2,.55,Sp)
    # 主干上的光脉
    for s in (-1,1):
        P(tube([C_[i]+V((s*CL[i][2]*.98,-CL[i][2]*.45*(1 if i<3 else .2),0)) for i in range(1,len(CL)-1)],.22,5,2),'G',Sp,0)
    # 旧井架：主干从里面长出来
    truss((0,0,10.9),(0,3.4,23.5),9.6,6.0,4,'A2',Sp,'C',.28,.15,nx=(1,0,0),skip=((3,0),(2,2),(3,2)))
    truss((0,8.6,25),(4.5,22,32.5),2.6,1.6,5,'A2',Sp,'C',.2,.11,nx=(0,0,1))       # 折断的副臂
    P(bar((4.5,22,32.5),(4.6,22.2,21),.07,4),'F',Sp,0); P(xf(box((0,0,0),(1.0,.5,1.8)),Matrix.Translation((4.6,22.2,20.2))),'A2',Sp,.1,1)
    P(ring((4.6,22.45,19.1),(0,1,0),.7,.42,.3,10,.05),'F',Sp,0)
    # 眼窝：后半球壳 + 颈环 + 撑杆
    pr=[(9.62*math.sin(rad(a)),9.62*math.cos(rad(a))) for a in range(180,96,-7)]+[(9.62*math.sin(rad(97)),9.62*math.cos(rad(97)))]
    P(lathe(pr,36,EYE,FW),'F',Sp,0)
    P(lathe([(9.3,-1.9),(9.84,-1.75),(9.84,-.95),(9.3,-.8),(9.3,-1.9)],40,EYE,FW),'S',Sp,0)
    P(cyl((0,8.2,34),(0,2.8,34),3.3,3.6,18,.2),'F',Sp,0); P(ring((0,4.6,34),(0,1,0),4.2,3.0,.9,20,.15),'A2',Sp,0)
    for sx,sz in ((1,1),(-1,1),(1,-1),(-1,-1)):
        P(tube([(sx*2.6,10.5,34+sz*6.5),(sx*5.2,7.5,34+sz*6.8),(sx*6.2,2.2,34+sz*5.6)],.62,7,4),'B',Sp,0)
        P(bar((sx*2.2,9.5,34+sz*2.5),(sx*5.6,1.6,34+sz*2.2),.4,6),'S',Sp,0)
    RN.seed(41)
    for k in range(7):
        an=rad(-70+k*23+ru(-6,6)); x=math.sin(an)*ru(2.5,5.5); y=1.5-math.cos(an)*ru(2,4.5); Ln=ru(7,13); rr_=ru(.28,.5)
        pts=[(x*.8,y+1.5,26.2),(x,y,24.5),(x*1.15+ru(-.6,.6),y-ru(.3,1.2),24.5-Ln*.5),(x*1.1+ru(-.8,.8),y-ru(.5,2),24.5-Ln)]
        P(tube(pts,rr_,6,3),'B',Sp,0)
        if k%2: pod(V(pts[-1])-V((0,0,.3)),rr_*1.7,Sp)
        else: crystal(V(pts[-1])+V((0,0,.2)),(0,-.1,-1),ru(1.8,3),rr_*1.1,'V',Sp)
    cluster((0,6.8,48.5),(0,.75,1),5,6.5,.8,Sp); cluster((2.6,12.5,29),(.5,1,.4),3,4.5,.6,Sp); cluster((-3,4,19),(-1,.6,.5),3,4,.55,Sp)
    cluster((3.5,-3.5,14.5),(.8,-1,.6),3,3.6,.5,Sp)
    return [('spire','base',(0,0,10)),('mast','spire',(0,0,53.4))]

def mast():
    M='mast'
    P(cyl((0,0,53.2),(0,0,55.2),3.3,2.4,16,.15),'A2',M,0); P(ring((0,0,55.2),(0,0,1),2.9,1.6,.5,16,.1),'S',M,0)
    truss((0,0,55.5),(0,0,66.5),4.0,1.5,6,'A2',M,'C',.17,.1,nx=(1,0,0),tri=True)
    # 外星信标：穿过旧天线塔的晶刺
    crystal((0,0,54),(0,0,1),19.5,1.7,'V',M,tw=.2)
    for k in range(3):
        a=TAU*k/3+.5; crystal(pol(1.3,a,59.5),pol(.3,a,1),ru(7,10),.75,'V',M)
        P(xf(box((0,0,0),(.22,.22,10.5)),Matrix.Translation(pol(1.5,a+1.05,61.5))),'G',M,0)
    P(lathe([(0,-1.7),(1.2,-1.25),(1.75,0),(1.2,1.25),(0,1.7)],12,(0,0,58.3)),'G',M,0)
    for k in range(6):
        a=TAU*k/6; P(tube([pol(.6,a,55.6),pol(2.3,a,57.2),pol(2.45,a,59.2),pol(.9,a,60.9)],.14,5,3),'F',M,0)
    P(ring((0,0,58.0),(0,0,1),2.6,2.3,.5,18,.08),'S',M,0)
    # 横桁、抛物面天线、鞭状天线
    P(xf(box((0,0,0),(9.6,.36,.36)),Matrix.Translation((.9,0,63.2))),'F',M,.06,1)
    for x,sg in ((4.9,1),(-3.3,-1)):
        f=V((sg*.5,-1,.25)); P(lathe([(0,0),(.8,.12),(1.5,.5),(1.85,1.0),(1.8,1.05),(1.4,.6),(.7,.24),(0,.14)],14,V((x,-.2,63.2)),f),'C',M,0); P(bar((x,-.2,63.2),V((x,-.2,63.2))+f.normalized()*1.3,.07,4),'F',M,0)
    P(bar((5.6,0,63.2),(5.9,0,69.5),.07,4),'F',M,0); P(bar((-3.8,0,63.2),(-4.6,.2,67.2),.07,4),'F',M,0); P(bar((0,0,66.5),(0,0,71.2),.1,5),'S',M,0)
    P(xf(box((0,0,0),(.5,.5,.5)),Matrix.Translation((0,0,66.6))),'G',M,0)

def crown():
    Rg='ring'; z=48
    P(ring((0,0,z-.65),(0,0,1),13.7,12.25,1.3,56,.18),'B',Rg,0)
    P(lathe([(13.6,.5),(13.82,.56),(13.82,.74),(13.6,.8),(13.6,.5)],56,(0,0,z-.65)),'G',Rg,0)
    P(ring((0,0,z+.65),(0,0,1),13.35,12.6,.22,56,.05),'S',Rg,0)
    for k in range(4):   # 8 个发射节点（存左侧 4 个）
        a=rad(22.5+45*k); M=Matrix.Translation(pol(12.95,a,z))@RZ(a)   # 局部：-Y 朝外
        P(xf(loft([S(-1.25,-1.45,1.45,-1.55,1.25,.4),S(.2,-1.6,1.6,-1.9,1.3,.5),S(1.25,-1.1,1.1,-1.2,1.0,.4)]),M),'A' if k%2 else 'A2',Rg,.14,1,L)
        f=V((0,-1,-.35)).normalized(); o=V((0,-1.62,-.25))
        P(xf(lathe([(.95,-.3),(1.05,.25),(.8,.42),(.72,.3),(0,.3)],12,o,f),M),'F',Rg,0,side=L); P(xf(lathe([(0,.31),(.7,.31),(.5,.5),(0,.58)],12,o,f),M),'G',Rg,0,side=L)
        XF[0]=M; crystal((0,.1,1.0),(0,-.18,1),5.6 if k%2 else 3.6,.5,'V',Rg,L); crystal((0,.2,-1.0),(0,.1,-1),2.2,.36,'V',Rg,L); XF[0]=Matrix.Identity(4)
    return [('ring','spire',(0,0,z))]

def eye():
    Co='core'; Ir='iris'; R=RE
    P(lathe([(R*math.sin(rad(a)),R*math.cos(rad(a))) for a in range(0,156,9)],40,EYE,FW),'V',Co,0)
    P(lathe([(0,8.78),(2.4,8.72),(3.9,8.42),(4.65,7.95),(4.72,7.6)],36,EYE,FW),'K',Co,0)          # 蚀：黑盘
    P(lathe([(4.7,7.62),(4.74,8.02),(5.02,8.0),(5.36,7.62),(5.4,7.25)],36,EYE,FW),'G',Co,0)          # 燃烧的日环
    def ray(ph,th0,th1,w,bone,swirl=0,lift=.16):
        rs=[]
        for k in range(5):
            t=k/4; th=th0+(th1-th0)*t; p_=ph+swirl*t*t; n=sdir(th,p_); tp=(V((1,0,0))*-math.sin(p_)+V((0,0,1))*math.cos(p_)); ww=w*(1-t)**.8+.02
            c=EYE+n*(R+.06); rs.append([c+tp*ww/2,c+n*lift*(1-t*.6),c-tp*ww/2,c-n*.04])
        P(loft(rs),'G',bone,0,sh=30)
    RN.seed(3)
    for i in range(26): ray(TAU*i/26+ru(-.05,.05),rad(36.6),rad(ru(46,60) if i%3 else ru(64,82)),ru(.55,.95),Ir,swirl=.22)
    for i in range(13): ray(TAU*(i+.5)/13,rad(36.6),rad(ru(41,47)),1.5,Co,swirl=-.1,lift=.1)
    P(lathe([(0,-.62),(.45,-.42),(.62,0),(.45,.42),(0,.62)],8,EYE+sdir(rad(35.5),rad(52))*(R+.25)),'G',Ir,0)   # “钻石环”亮珠
    return [('core','spire',tuple(EYE)),('iris','core',tuple(EYE))]

def lid(phc,bone,side='C'):
    """一片眼睑：三层叠甲 + 中脊 + 接缝光带。绕眼球中心滑开"""
    def tier(t0,t1,r0,r1,n,m,mm=4,inner=9.93):
        rs=[]
        for j in range(mm+1):
            th=rad(t0+(t1-t0)*j/mm); half=math.pi/4-min(.6,.2/(RE*math.sin(th))); ro=r0+(r1-r0)*j/mm
            ph=[phc-half+2*half*i/n for i in range(n+1)]
            rs.append([EYE+sdir(th,p_)*ro for p_ in ph]+[EYE+sdir(th,p_)*inner for p_ in reversed(ph)])
        P(loft(rs),m,bone,.12,1,side)
    tier(6,39,10.2,10.5,4,'A'); tier(35,69,10.62,10.85,6,'A2' if bone=='lidS' else 'A'); tier(65,98,11.0,11.2,8,'B')
    # 中脊，根部翘成角
    rs=[]
    for th,h,w in ((8,.35,.5),(30,.75,1.0),(60,1.0,1.3),(84,1.25,1.5),(97,2.0,1.3),(104,3.6,.5)):
        n=sdir(rad(th),phc); tp=(V((1,0,0))*-math.sin(phc)+V((0,0,1))*math.cos(phc)); ro={8:10.2,30:10.45,60:10.8,84:11.1,97:11.2,104:11.2}[th]
        c=EYE+n*ro; rs.append([c+tp*w/2-n*.3,c+tp*w*.25+n*h,c-tp*w*.25+n*h,c-tp*w/2-n*.3])
    P(loft(rs),'B' if bone!='lidS' else 'F',bone,.1,1,side)
    for sg in (-1,1):   # 接缝光带
        rs=[]
        for th in range(8,99,10):
            t=rad(th); half=math.pi/4-min(.6,.2/(RE*math.sin(t)))+.006; n=sdir(t,phc+sg*half); rs.append([EYE+n*9.96,EYE+n*10.3,EYE+sdir(t,phc+sg*(half+.012))*10.3,EYE+sdir(t,phc+sg*(half+.012))*9.96])
        P(loft(rs),'G',bone,0,side=side)
        n=sdir(rad(82),phc+sg*.5); P(cyl(EYE+n*11.1,EYE+n*11.5,.5,.4,8),'S',bone,0,side=side)
def lids():
    lid(math.pi/2,'lidU'); lid(-math.pi/2,'lidD'); lid(0,'lidS',L)
    return [('lidU','spire',tuple(EYE)),('lidD','spire',tuple(EYE)),('lidS.L','spire',tuple(EYE))]

NX=V((1,0,0))
def Q(rho,z,n=0): return V((n,-rho,z))          # 臂的规范平面：径向朝 -Y，法线 X；之后整体绕 Z 转到方位角
def piston2(p0,p1,r,bone,side,f=.55):
    p0,p1=V(p0),V(p1); m=p0.lerp(p1,f); d=(p1-p0).normalized()
    P(cyl(p0,m,r,seg=10,ch=.06),'F',bone,0,side=side); P(cyl(m,p1,r*.58,seg=8),'S',bone,0,side=side); P(cyl(m-d*.3,m+d*.15,r*1.2,seg=10),'B',bone,0,side=side)
    for q in (p0,p1): P(cyl(q-NX*r*1.1,q+NX*r*1.1,r*.9,seg=8),'F',bone,0,side=side)
def helix(c0,d,Ln,o,a,b,t0,t1,turns,r,bone,side,m='B',n=16,ph=0,pods=True):
    pts=[]
    for i in range(n+1):
        t=t0+(t1-t0)*i/n; f=ph+turns*TAU*i/n; cs,sn=math.cos(f),math.sin(f); R_=1/max(abs(cs)/a,abs(sn)/b)+r*.7+.25*math.sin(i*2.1)
        pts.append(c0+d*Ln*t+(NX*cs+o*sn)*R_)
    P(tube(pts,r,7,2),m,bone,0,side=side)
    P(tube([q+(q-(c0+d*Ln*(t0+(t1-t0)*i/n))).normalized()*r*.55+d*r*1.1 for i,q in enumerate(pts)],r*.3,4,2),'G',bone,0,side=side)
    if pods:
        for i in (3,8,12): pod(pts[i]+(pts[i]-(c0+d*Ln*(t0+(t1-t0)*i/n))).normalized()*r*.9,r*.6,bone,side)
def hang(bone,side,hp,specs):
    for dx,dy,Ln,kind in specs:
        p=hp+NX*dx+V((0,dy,0)); e=p-V((0,0,Ln)); P(bar(p,e,.13,5),'F',bone,0,side=side,sh=SH)
        if kind=='hook':
            P(xf(loft([S(-1.3,-.9,.9,-.45,.45,.25),S(1.0,-.7,.7,-.45,.45,.25)]),Matrix.Translation(e)),'A2',bone,.1,1,side); P(cyl(e+V((-.5,0,-.2)),e+V((.5,0,-.2)),.85,seg=10),'F',bone,0,side=side)
            P(tube([e+V((0,0,-1.3)),e+V((0,0,-2.3)),e+V((.9,0,-3.1)),e+V((1.5,0,-2.3)),e+V((1.3,0,-1.7))],.26,6,3),'S',bone,0,side=side)
        elif kind=='cr': crystal(e+V((0,0,.3)),(ru(-.1,.1),ru(-.1,.1),-1),ru(2.2,3.4),.42,'V',bone,side)
        elif kind=='pod': pod(e,.6,bone,side); P(tube([p+V((.3,0,0)),p+V((.5,.2,-Ln*.5)),e+V((.2,0,.5))],.2,5,3),'B',bone,0,side=side)
        else: P(cyl(e,e+V((0,0,.9)),.4,.3,7),'F',bone,0,side=side)

def arm(name,az,J1,J2,J3,front):
    XF[0]=RZ(az); a1,a2,a3=[name+str(i) for i in (1,2,3)]; sd=L; BN=[]
    j1,j2,j3=Q(*J1),Q(*J2),Q(*J3); d1=(j2-j1).normalized(); d2=(j3-j2).normalized(); L1=(j2-j1).length; L2=(j3-j2).length
    o1=NX.cross(d1); o2=NX.cross(d2)              # 背侧（弯曲的外侧）
    # ---------- 一节：重型箱梁 ----------
    P(cyl(Q(J1[0],6.5),Q(J1[0],7.1),4.7,4.4,24,.1),'F',a1,0,side=sd)
    for s in (-1,1):
        P(hull([Q(J1[0]+a,J1[1]+b,s*n) for a,b in ((-3.9,-1.0),(3.9,-1.0),(3.4,1.4),(1.4,3.5),(-1.4,3.5),(-3.4,1.4)) for n in (2.75,3.5)]),'A2',a1,.14,1,sd)
        P(cyl(j1+NX*s*3.5,j1+NX*s*3.85,1.7,1.5,14),'C',a1,0,side=sd)
        P(hull([j2+NX*s*n+d1*a+o1*b for a,b in ((-5.5,-1.6),(-5.5,1.6),(0,-3.3),(0,3.3),(2.4,-2.3),(2.4,2.3),(3.3,0)) for n in (2.6,3.3)]),'A2',a1,.14,1,sd)
        P(cyl(j2+NX*s*3.3,j2+NX*s*3.65,1.9,1.6,14),'C',a1,0,side=sd)
    P(cyl(j1-NX*3.9,j1+NX*3.9,2.4,seg=18,ch=.15),'S',a1,0,side=sd)
    boom=loft([gs(j1+d1*1.2,d1,4.6,4.2,.6),gs(j1+d1*8-o1*.5,d1,4.5,6.2,.8),gs(j1+d1*L1*.62-o1*.2,d1,4.1,5.2,.7),gs(j2-d1*3.2,d1,3.5,3.9,.6)])
    armor2(boom,[(j1+d1*L1*.34,d1+o1*.35),(j1+d1*L1*.66,d1-o1*.25)],m='A',bone=a1,side=sd,bev=.22,gap=.32,mats={1:'B',2:'A',3:'A2'} if front else {0:'A2',1:'A',2:'B',3:'A'})
    for t in (.2,.5,.8): P(loft([gs(j1+d1*(L1*t-.35)-o1*.3,d1,5.0,6.2 if t==.5 else 5.4,.7),gs(j1+d1*(L1*t+.35)-o1*.3,d1,5.0,6.2 if t==.5 else 5.4,.7)]),'F',a1,.1,1,sd)
    for s in (-1,1): piston2(j1+d1*2.6-o1*3.0+NX*s*1.5,j1+d1*L1*.6-o1*3.5+NX*s*1.5,.75,a1,sd)
    for k,s in enumerate((-1.2,0,1.2)): P(tube([j1+d1*3+o1*2.5+NX*s,j1+d1*9+o1*(3.5+.2*k)+NX*s,j1+d1*15+o1*(3.2-.15*k)+NX*s,j2-d1*4.5+o1*2.4+NX*s],.3,6,3),'K',a1,0,side=sd)
    for t in (3,9,15): P(box((0,0,0),(4.2,.5,.9)).copy() if False else xf(box((0,0,0),(4.0,.7,.5)),frame(j1+d1*t+o1*3.3,NX,d1)),'F',a1,.08,1,sd)
    helix(j1,d1,L1,o1,2.5,3.3,.18,.86,1.35,.55,a1,sd,ph=1.0 if front else 3.0)
    cluster(j1+d1*L1*.78+o1*2.6+NX*1.2,o1+d1*.5+NX*.4,4,5.2 if front else 6.5,.62,a1,sd)
    cluster(j1+d1*L1*.3-NX*2.4-o1*1,(-1,0,.5),2,3.2,.45,a1,sd)
    BN.append((a1+'.L','base',bp(j1)))
    # ---------- 二节：格构臂 + 背甲 ----------
    P(cyl(j2-NX*2.6,j2+NX*2.6,3.0,seg=20,ch=.15),'S',a2,0,side=sd)
    P(cyl(j2+d2*1.5,j3-d2*1.5,.95,.8,10),'F',a2,0,side=sd)
    XFs=XF[0]; 
    truss(j2+d2*2.2,j3-d2*2.2,4.2,3.0,6,'A2',a2,sd,.3,.16,nx=NX)
    for i,(t0,t1) in enumerate(((.12,.36),(.4,.62),(.66,.9))):
        w=4.6-i*.5; P(hull([j2+d2*L2*t+o2*h+NX*x for t in (t0,t1) for x,h in ((-w/2,1.7),(w/2,1.7),(-w/2+.7,2.7),(w/2-.7,2.7))]+[j2+d2*L2*(t1+.03)+o2*3.3,j2+d2*L2*(t0+.05)+o2*2.9]),('A','B','A')[i] if front else ('A','A2','A')[i],a2,.18,1,sd,det=False)
    piston2(j2+d2*2.4-o2*2.5,j3-d2*3.0-o2*1.9,.6,a2,sd,.5)
    helix(j2,d2,L2,o2,2.1,2.2,.12,.9,1.6,.42,a2,sd,ph=2.2 if front else .6)
    for s in (-1,1): P(hull([j3+NX*s*n+d2*a+o2*b for a,b in ((-4.5,-1.3),(-4.5,1.3),(0,-2.7),(0,2.7),(2.2,-1.5),(2.2,1.5)) for n in (2.1,2.7)]),'A2',a2,.12,1,sd); P(cyl(j3+NX*s*2.7,j3+NX*s*3.0,1.5,1.3,12),'C',a2,0,side=sd)
    BN.append((a2+'.L',a1+'.L',bp(j2)))
    hp=j2+d2*L2*.52-o2*1.8; hb='hang'+name[-1]
    hang(hb,sd,hp,((-1.3,-1.0,7.5,'w'),(1.1,.8,12.5,'hook'),(.2,-2.6,9.5,'cr'),(-.6,2.4,6,'pod'),(1.5,-1.6,5,'cr')) if front else ((1.2,.6,9,'pod'),(-1.0,-1.2,13,'cr'),(.3,2.2,7,'w'),(-1.4,1.4,5.5,'cr')))
    BN.append((hb+'.L',a2+'.L',bp(hp)))
    # ---------- 三节 ----------
    P(cyl(j3-NX*2.1,j3+NX*2.1,2.5,seg=18,ch=.12),'S',a3,0,side=sd)
    if front:   # 橘瓣抓斗：三根弯爪 + 掌心发射口
        b3=rad(198); d3=V((0,-math.cos(b3),math.sin(b3))); o3=NX.cross(d3)
        P(lathe([(1.8,-.6),(2.7,.6),(3.5,1.8),(4.0,3.6),(3.8,5.0),(3.1,5.5),(2.8,5.0),(0,5.0)],18,j3,d3),'A',a3,0,side=sd)
        P(ring(j3+d3*3.0,d3,4.25,3.6,.9,18,.15),'B',a3,0,side=sd); P(ring(j3+d3*5.0,d3,2.9,2.3,.75,18,.1),'S',a3,0,side=sd)
        P(lathe([(0,5.82),(1.3,5.7),(2.3,5.3),(2.3,5.0),(0,5.0)],16,j3,d3),'G',a3,0,side=sd)
        for k in range(6): a=TAU*k/6; e=o3*math.cos(a)+NX*math.sin(a); P(xf(box((0,0,0),(.5,1.6,.3)),frame(j3+d3*5.55+e*2.55,d3.cross(e),e)),'F',a3,0,side=sd)
        BN.append((a3+'.L',a2+'.L',bp(j3))); BN.append(('palmF.L',a3+'.L',bp(j3+d3*5.8))); BN.append(('aimF.L',a3+'.L',bp(j3+d3*15.8)))
        for k,fn in enumerate(('fgA','fgB','fgC')):
            a=TAU*k/3; e=o3*math.cos(a)+NX*math.sin(a); t=d3.cross(e); pv=j3+d3*4.0+e*3.7
            path=[(3.7,4.0),(7.7,7.4),(9.1,12.6),(7.3,17.6),(3.3,21.2)]; W_=[3.1,3.0,2.4,1.5,.12]; H_=[1.8,2.1,1.6,1.0,.12]; pp=[j3+e*x+d3*y for x,y in path]
            sec=[gs(pp[i],(pp[min(i+1,4)]-pp[max(i-1,0)]),W_[i],H_[i],.35,nx=t) for i in range(5)]
            mid=[(a_+b_)/2 for a_,b_ in zip(sec[2],sec[3])]
            P(loft([sec[0],sec[1],sec[2],mid]),'A' if k==0 else 'A2',fn,.16,1,sd,det=False); P(loft([[q+(pp[3]-pp[2])*.03 for q in mid],sec[3],sec[4]]),'S',fn,.06,1,sd)
            P(cyl(pv-t*1.6,pv+t*1.6,1.25,seg=12,ch=.1),'F',fn,0,side=sd)
            for i_,tt in ((1,.5),(2,.3),(2,.75)):   # 内侧锯齿
                c=pp[i_].lerp(pp[i_+1],tt); inn=(j3+d3*(c-j3).dot(d3)-c).normalized(); P(hull([c+inn*.55+t*.55,c+inn*.55-t*.55,c+inn*.55+(pp[i_+1]-pp[i_]).normalized()*.8,c+inn*.55-(pp[i_+1]-pp[i_]).normalized()*.6,c+inn*1.9+(pp[i_+1]-pp[i_]).normalized()*.5]),'S',fn,0,side=sd)
            P(tube([pp[0]+e*.9,pp[1]+e*1.1+t*.4,pp[2]+e*.75-t*.3],.3,6,3),'B',fn,0,side=sd)
            P(tube([pp[1]-e*.75+d3*.6,pp[2]-e*.85,pp[3]-e*.3-d3*.5],.16,4,3),'G',fn,0,side=sd)
            BN.append((fn+'.L',a3+'.L',bp(pv)))
        cluster(j3-d3*1.2+o3*2.2,o3-d3*.6,3,4.2,.55,a3,sd)
    else:       # 臼炮簇：六管 + 中心炉芯
        b3=rad(131.6); d3=V((0,-math.cos(b3),math.sin(b3))); o3=NX.cross(d3)
        armor2(loft([gs(j3-d3*1.6,d3,4.4,4.4,1.0),gs(j3+d3*1.2,d3,6.0,6.0,1.4),gs(j3+d3*4.2,d3,5.6,5.6,1.6)]),[(j3+d3*1.4,d3+o3*.4)],m='A',bone=a3,side=sd,bev=.2,mats={1:'B'},det=False)
        for k in range(6):
            a=TAU*(k+.5)/6; e=o3*math.cos(a)+NX*math.sin(a); c=j3+e*2.35
            P(cyl(c+d3*4.0,c+d3*12.0,.86,.8,10),'F',a3,0,side=sd); P(ring(c+d3*10.9,d3,1.08,.6,1.15,10,.1),'S',a3,0,side=sd); P(cyl(c+d3*11.6,c+d3*11.7,.6,seg=8),'G',a3,0,side=sd)
        P(cyl(j3+d3*4,j3+d3*10.4,.8,seg=8),'F',a3,0,side=sd)
        P(lathe([(0,-1.7),(1.1,-1.2),(1.5,0),(1.1,1.2),(0,1.7)],10,j3+d3*7.2,d3),'G',a3,0,side=sd)
        for h in (5.2,9.3): P(ring(j3+d3*h,d3,3.55,3.0,.8,18,.12),'B',a3,0,side=sd)
        for k in range(3):
            a0=TAU*k/3-.45; pts=[]
            for a in (a0,a0+.45,a0+.9):
                e=o3*math.cos(a)+NX*math.sin(a)
                for h,r_ in ((4.4,3.7),(8.6,3.65),(4.6,4.3),(8.0,4.2)): pts.append(j3+d3*h+e*r_)
            P(hull(pts),'A' if k else 'A2',a3,.16,1,sd,det=False)
        P(cyl(j3+o3*3.6-NX*2.2+d3*.8,j3+o3*3.6+NX*2.2+d3*.8,1.7,seg=14,ch=.15),'A2',a3,0,side=sd)
        cluster(j3-d3*1.5-o3*1.6,-d3*.8-o3,3,4.6,.6,a3,sd)
        BN.append((a3+'.L',a2+'.L',bp(j3))); BN.append(('muzB.L',a3+'.L',bp(j3+d3*12))); BN.append(('aimB.L',a3+'.L',bp(j3+d3*22)))
    XF[0]=Matrix.Identity(4); return BN

def maw():
    RNG.seed(7)
    BN=[('root',None,(0,0,0))]+base()+spire()
    mast(); BN+=crown()+eye()+lids()
    BN+=arm('armF',rad(45),(34,7.5),(45,31),(33,55),True)
    BN+=arm('armB',rad(135),(34,7.5),(46,28),(37,52),False)
    # 父骨骼必须先于子骨骼：按依赖排序
    order=[]; names={b[0] for b in BN}
    def add(b):
        if b in order: return
        if b[1] and b[1] in names: add(next(x for x in BN if x[0]==b[1]))
        order.append(b)
    for b in BN: add(b)
    return order
