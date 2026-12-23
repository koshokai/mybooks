"""「霜」的飞行形态 jshuang（原创造型，写实可变战机）—— 与 shuang.py 是同一台机体：
机翼（内段 wing + 外段 tip）、垂尾 fin、鸭翼 canard、发动机短舱的尺寸全部取自 shuang.py（翼面站位表原样照搬，整副机翼绕翼根后掠 15°
—— 正是人形时 spread 拉满的角度）；涂装槽同 shuang：A 暖白 / A2 中灰 / B 枪灰 / C 橙黄 / G 冰青。
布局：尖机头（带棱线的喙）+ 长座舱 → 两侧斜切进气口（肩）+ 前掠鸭翼 → 机背甲板，两台短舱并排骑在后机身上，外侧一对外倾高垂尾
→ 机腹：盾牌贴在前腹当腹板，步枪倒挂在中线当机炮吊舱，两条腿向后折平，脚掌张开夹住主喷口。
用法（与 ejets.py 相同）：exporter.py 里把 jshuang 指到本模块（见文件末尾注释），然后
  python exporter.py jshuang 2048 48    → out/jshuang.bin / .json / _mask.png
  python jshuang.py pack 88             → 把 ext（喷口、枪口、尺寸）写进 json，遮罩后处理并缩到 1024 存 webp
  python jshuang.py count               → 只建模，按部位统计三角面
Blender 坐标：Z 上、机头 = -Y、+X = 机体左侧（游戏里 +Z 前）。side='L' 的零件自动镜像。
骨骼名同 jlan：root body nose wing.L tip.L fin.L canard.L pod.L noz.L core。尺寸 = 人形的实际尺寸（view.js 里 scale 用 1）。"""
from kit import *
import lib, jets as _J
import shuang as SH
from shuang import Panel,slc,pp,blk,lo,slab,hatch,slit,stencil,hazard,oct_,rect
from robo import sym
L='L'; c='C'
FWD=V((0,-1,0)); X0=V((1,0,0)); UP=V((0,0,1))
SW=math.radians(15)                 # 机翼后掠（= 人形 spread 1.3 × .20 rad）
HB=V((1.8,.8,.42))                  # 翼根（wing 骨骼）
FOLDT=SH.FOLDT; NR=SH.NR
DW=2.35; IX=2.5                     # 机背甲板半宽 / 进气口中线
RZ=Matrix.Rotation(SW,3,'Z')
def rot(p): return HB+RZ@(V(p)-HB)
CNT={}
def sect(n): CNT.setdefault(n,len(PARTS))
def split(bm,cuts,ms,B,side=L,bev=.04,gap=.05,det=False,core=None,cs=.94):
    if core: put(grow(bm,cs),core,B,0,1,side)
    q=[bm]
    for co,no in cuts: q=[y for b in q for y in cut(b,co,no,gap)[::-1]]
    for i,p in enumerate(q): put(p,ms[i%len(ms)],B,bev,1,side,det=det)
def strip(P,t0,t1,u0,u1,m,B,side=L,th=.02,sd=1): put(hull([P.top(t,u,sd,o_) for t in (t0,t1) for u in (u0,u1) for o_ in (-.01,th)]),m,B,0,1,side,det=False)
def pad(P,t,u,w,h,B,m='A2',sd=1,th=.04,side=L):
    """检修盖：贴在翼面上的长方薄板（w 沿展向，h 沿弦向）"""
    le,te,_=P.at(t); du=h/2/abs(te-le)
    put(hull([P.top(t+dt,u+du_,sd,o_) for dt in (-w/2,w/2) for du_ in (-du,du) for o_ in (-.01,th)]),m,B,0,1,side,det=False)

# ================================================================ 翼：与 shuang.wingset 同一张站位表
def wings():
    h=HB; n0=mark(); sect('wing')
    B='wing'; P=Panel(h,X0,FWD,[(.42,2.9,-2.0,.56),(1.7,1.75,-2.1,.52),(5.8,-.10,-2.85,.42),(FOLDT,-1.78,-3.55,.30)])
    put(P.body(.5),'F',B,0,1,L,det=False)
    le,rest=slc(P.body(),*P.line(.10,1.7)); box_,flap=slc(rest,*P.line(.70,1.7))
    a,b_=slc(le,h+X0*7.2,X0); pp(b_,'A2',B,.02); a,b_=slc(a,h+X0*8.9,X0); pp(b_,'C',B,.0); pp(a,'A2',B,.0)                 # 前缘缝翼：灰，外端一段橙
    a,r_=slc(box_,h+X0*6.6,X0); r1,r2=slc(r_,h+X0*3.3,X0); pp(a,'A',B,.03,True); pp(r1,'A',B,.03,True); pp(r2,'A',B,.03,True)
    a,r_=slc(flap,h+X0*6.9,X0); r1,r2=slc(r_,h+X0*4.7,X0); pp(a,'A',B,.02); pp(r1,'A2',B,.02); pp(r2,'A',B,.02)
    for t in (2.6,5.6,8.2): put(hull([P.top(t+dx,u,1,o_) for dx in (-.10,.10) for u,o_ in ((.56,-.02),(.62,.11),(.90,.11),(1.03,-.0))]),'B',B,0,1,L,det=False)     # 襟翼滑轨整流罩
    P.patch(.9,1.25,.14,.66,'C',B,sk=.5); P.patch(1.55,1.72,.14,.66,'C',B,sk=.5)                                           # 翼根的橙色人字纹
    pad(P,2.9,.42,.9,.6,B); pad(P,7.85,.42,.6,.4,B)
    strip(P,2.0,9.2,.685,.70,'B',B,th=.03)
    for u in (.25,.5,.72): put(hull([P.top(t,u+du,1,o_) for t in (FOLDT-.5,FOLDT-.04) for du in (-.03,.03) for o_ in (-.02,.08)]),'B',B,0,1,L,det=False)   # 折叠铰链
    for t in (2.0,4.2,5.0,6.6,7.9): strip(P,t,t+.05,.115,.69,'B',B,th=.018)                                                 # 弦向板缝
    strip(P,1.9,9.3,.395,.405,'B',B,th=.018); strip(P,.75,1.75,.30,.62,'B',B,th=.02)                                         # 展向板缝 + 翼根防滑踏面
    for t,u in ((3.75,.27),(4.6,.55),(7.25,.27),(8.7,.55)): pad(P,t,u,.5,.26,B)
    pad(P,3.0,.5,.6,.7,B,sd=-1); pad(P,6.2,.5,.6,.7,B,sd=-1)
    # —— 外段（tip）：收尖、斜削翼尖、航行灯；左翼上表面喷「01」
    sect('tip'); B='tip'; P1=Panel(h,X0,FWD,[(FOLDT+.1,-1.82,-3.57,.30),(12.6,-3.25,-4.45,.20),(14.9,-4.40,-5.20,.12),(15.6,-5.05,-5.42,.06)])
    put(P1.body(.5),'F',B,0,1,L,det=False)
    le,rest=slc(P1.body(),*P1.line(.12,FOLDT+.1,14.9)); box_,ail=slc(rest,*P1.line(.70,FOLDT+.1,14.9)); pp(le,'A2',B,.0)
    main,tip=slc(box_,h+X0*14.3,-X0); a,b_=slc(main,h+X0*12.1,-X0); pp(a,'A',B,.03,True); pp(b_,'A',B,.025,True); pp(tip,'C',B,.0)
    a,b_=slc(ail,h+X0*14.3,-X0); pp(a,'A2',B,.0); pp(b_,'C',B,.0)
    P1.patch(13.3,13.55,.14,.68,'C',B,sk=.3); P1.patch(13.75,13.86,.14,.68,'C',B,sk=.3)
    put(hull([P1.pt(15.6,u,hh)+X0*dx for u in (.0,.6) for hh in (-1.6,1.6) for dx in (0,.12)]),'G',B,0,1,L,det=False)        # 翼尖航行灯
    stencil('01',P1.top(11.9,.64,1,.03),-X0,FWD,.80,B,th=.03)                                                               # 只在左翼
    for t in (10.9,12.1,13.1): strip(P1,t,t+.05,.135,.69,'B',B,th=.018)
    pad(P1,10.45,.30,.5,.26,B); pad(P1,12.6,.5,.4,.24,B)
    swell(n0,None,rot)                                                                                                      # 整副机翼绕翼根后掠
    # —— 翼下挂架 + 导弹（弹体顺着飞行方向，不跟着机翼后掠）
    sect('missile')
    for PP,t,s,B in ((P,8.1,1.5,'wing'),(P1,11.6,1.3,'tip')): missile(B,[rot(PP.pt(t+dx,u,-1)) for dx in (-.08,.08) for u in (.3,.7)],rot(PP.pt(t,.45,-1)),s)
    return P,P1
def missile(B,top,q,s=1.0):
    o=q-UP*.62*s; a=FWD; r=.15*s
    put(lathe([(0,1.6*s),(r*.6,1.4*s),(r,1.05*s),(r,-1.15*s),(r*.7,-1.25*s),(0,-1.25*s)],8,o,a),'A2',B,0,side=L); put(ring(o+a*.72*s,a,r*1.08,r*.8,.14*s,8,0),'C',B,0,side=L)
    for dd in (X0,UP):
        ee=dd.cross(a); put(hull([o+a*y*s+dd*x*s+ee*z for y,x in ((-1.2,.40),(-.7,.40),(-.4,0),(-1.2,0),(-1.2,-.40),(-.7,-.40)) for z in (-.035,.035)]),'B',B,0,1,L,det=False)
    put(hull(top+[q+a*y+X0*dx-UP*.48*s for y in (-.55*s,.55*s) for dx in (-.08,.08)]),'B',B,0,1,L,det=False)

FINO=V((3.0,5.5,.50)); FIND=V((.38,.133,.92)).normalized()
CANO=V((IX+.62,-4.3,.47))
def tails():
    # —— 垂尾：外倾的高尖尾翼，翼尖橙色（站位表同 shuang 的 w2）
    sect('fin'); B='fin'; F=Panel(FINO,FIND,FWD,[(.3,1.9,-1.5,.40),(2.4,.70,-1.75,.30),(5.6,-1.35,-2.75,.14),(6.5,-2.2,-3.0,.06)])
    put(F.body(.5),'F',B,0,1,L,det=False)
    le,rest=slc(F.body(),*F.line(.12,.3,5.6)); box_,rud=slc(rest,*F.line(.66,.3,5.6)); pp(le,'A2',B,.0)
    main,tip=slc(box_,F.o+F.d*5.2,-F.d); a,b_=slc(main,F.o+F.d*2.6,-F.d); pp(a,'A',B,.03,True); pp(b_,'A',B,.03,True); pp(tip,'C',B,.0)
    a,b_=slc(rud,F.o+F.d*5.2,-F.d); r1,r2=slc(a,F.o+F.d*2.9,-F.d); pp(r1,'A2',B,.02); pp(r2,'A',B,.02); pp(b_,'C',B,.0)
    F.patch(3.9,4.02,.14,.64,'C',B,sk=.25)
    for sd in (1,-1): strip(F,1.3,1.35,.14,.64,'B',B,th=.018,sd=sd); pad(F,1.95,.40,.7,.34,B,sd=sd)
    stencil('01',F.top(3.0,.20,-1,.0),(0,1,0),F.d,.70,B,th=.03)                                                            # 只在左垂尾外侧
    lo([[F.pt(-.5,u,hh*2.0) for u,hh in ((.1,1),(.9,1),(.9,-1),(.1,-1))],[F.pt(.6,u,hh*1.4) for u,hh in ((.12,1),(.88,1),(.88,-1),(.12,-1))]],'B',B,L,.04)
    # —— 鸭翼：前掠小翼（同 w3）
    sect('canard'); B='canard'; T=Panel(CANO,X0+FWD*.42,FWD,[(.2,.62,-.70,.24),(1.6,.36,-.55,.18),(3.3,.10,-.30,.08)])
    put(T.body(.5),'F',B,0,1,L,det=False)
    main,tip=slc(T.body(),T.o+T.d*2.8,-T.d); pp(main,'A',B,.025,True); pp(tip,'C',B,.0)
    put(cyl(CANO-X0*.3,CANO+X0*.3,.24,seg=8,ch=.03),'F',B,0,side=L)

# ================================================================ 短舱：骑在后机身上（外形同 shuang.nacelle）
NX,NZ_,NY=1.72,1.32,4.9
def nacelle(B='body',r=NR):
    sect('nacelle'); o=V((NX,NY,NZ_)); a=FWD; k=r/.56*.96
    put(lathe([(r*.70,3.0*k),(r*.90,2.88*k),(r*1.0,2.3*k),(r*1.0,.9*k)],14,o,a),'A',B,0,side=L)
    put(lathe([(r*.70,3.0*k),(r*.62,2.8*k),(r*.5,2.1*k),(0,2.1*k)],14,o,a),'K',B,0,side=L); put(cyl(o+a*2.1*k,o+a*2.6*k,.2,.03,8),'S',B,0,side=L)
    put(ring(o+a*(2.94*k),a,r*.78,r*.66,.08,14,0),'S',B,0,side=L)
    put(lathe([(r*1.0,.82*k),(r*1.03,.6*k),(r*1.03,-.9*k)],14,o,a),'A2',B,0,side=L)
    put(lathe([(r*1.0,-.98*k),(r*.98,-1.6*k),(r*.82,-2.4*k),(r*.68,-2.4*k)],14,o,a),'A',B,0,side=L)
    for y in (.86,-.94): put(ring(o+a*(y*k-.04),a,r*.97,r*.8,.08,14,0),'B',B,0,side=L)
    put(ring(o+a*(1.9*k),a,r*1.035,r*.9,.2,14,0),'C',B,0,side=L)
    e=o-a*(2.3*k); lib.nozzle(e,-a,r*.72,.9,B,L,14); put(cyl(e-a*.22,e-a*.30,r*.42,seg=10),'G',B,0,side=L)
    # 鞍座：把短舱托在机背上；背上一条散热百叶
    lo([[(NX-.62,y,.50),(NX+.66,y,.50),(NX+.52,y,z1),(NX-.50,y,z1)] for y,z1 in ((NY-3.0,.80),(NY-2.2,1.0),(NY+2.2,1.0),(NY+3.1,.78))],'B',B,L,.0)
    for i in range(4): y=NY-.55+i*.34; put(hull([(NX+dx,y+dy,NZ_+r*1.03+dz) for dx in (-.26,.26) for dy,dz in ((0,-.03),(.2,-.03),(.26,.06),(.06,.06))]),'B',B,0,1,L,det=False)
    put(hull([(NX+dx,NY+dy,NZ_+r*.99+ (0 if abs(dx)<.3 else -.06)+dz) for dx in (-.34,-.2,.2,.34) for dy in (1.15,2.0) for dz in (0,.05)]),'A2',B,0,1,L,det=False)
    return e-a*.9

# ================================================================ 机身
def fuselage():
    B='body'; N='nose'
    # ---- 机头：带棱线的喙。棱线以上圆润，以下收成龙骨 ----
    sect('nose')
    K_=Hull([(-14.3,[(.02,.0),(.05,-.04),(.04,-.07),(.02,-.09)]),(-13.5,[(.10,.14),(.28,-.04),(.22,-.17),(.08,-.26)]),(-11.9,[(.26,.44),(.68,-.02),(.56,-.34),(.22,-.54)]),(-10.0,[(.44,.72),(1.06,.08),(.92,-.46),(.40,-.78)]),(-8.2,[(.62,.88),(1.36,.18),(1.22,-.50),(.56,-.90)])])
    put(K_.solid(-14.2,-8.15,.95),'F',N,0)
    for a,b,m,s0,s1,bv,dt in ((-14.3,-12.95,'A2',0,-.5,.02,False),(-12.90,-12.68,'C',-.5,-.5,0,False),(-12.63,-10.4,'A',-.5,-.35,.035,True),(-10.34,-8.22,'A',-.35,0,.04,True)): put(K_.solid(a,b,1,s0,s1),m,N,bv,1,det=dt)
    put(cyl((0,-14.25,-.04),(0,-15.1,-.04),.035,.015,6),'S',N,0)                                                           # 空速管
    K_.skin((1.50,1.58),((-12.0,-11.9),(-11.0,-11.0)),'G',N,L,.035,.0,0)                                                    # 棱线上方的冰青光缝（呼应人形头部的环形光带）
    K_.skin((2.25,3.0),((-12.0,-11.6),(-8.6,-8.6)),'A2',N,L,.05,0,0)                                                        # 棱线下的灰色腮板
    blk(sym([(0,-12.3,-.44),(.18,-11.8,-.50),(0,-11.9,-.84),(.22,-11.0,-.90),(.24,-10.0,-.86),(0,-9.6,-.76),(.26,-10.0,-.66),(0,-11.0,-1.0)]),'B',N,c,.03)     # 颏下传感器舱
    put(cyl((0,-12.12,-.64),(0,-12.20,-.66),.09,seg=8),'G',N,0)
    # ---- 座舱：长而低的整体舱盖，两道框，舱盖下透出头部光带 ----
    sect('canopy')
    G_=Hull([(-11.6,[(.06,.50),(.14,.47),(.2,.38)]),(-10.6,[(.18,1.04),(.42,.86),(.54,.54)]),(-9.1,[(.26,1.52),(.60,1.24),(.78,.68)]),(-7.6,[(.28,1.72),(.66,1.38),(.90,.80)]),(-6.2,[(.26,1.62),(.64,1.32),(.92,.86)]),(-3.6,[(.14,1.14),(.42,1.02),(.66,.84)])])
    put(G_.solid(-11.6,-6.85),'V',N,.02,1,det=False); put(G_.solid(-6.9,-3.6,1.03),'A',B,.03,1,det=False)
    for y,w in ((-10.3,.06),(-8.5,.05)): put(G_.solid(y-w,y+w,1.03),'B',N,0)
    G_.skin((1.9,3.02),((-11.5,-11.6),(-6.8,-6.8)),'A2',N,L,.07,.0,0)                                                       # 舱盖下沿的窗框
    G_.skin((-.55,.55),(-10.98,-10.92),'G',N,c,.025,.0,0)                                                                     # 头部光带
    put(G_.solid(-5.8,-5.65,1.05),'C',B,0)
    # ---- 机身主体 ----
    sect('body')
    F_=Hull([(-8.2,[(.62,.88),(1.36,.18),(1.22,-.50),(.56,-.90)]),(-5.6,[(.95,1.0),(1.78,.32),(1.66,-.54),(.86,-.98)]),(-2.2,[(1.25,.96),(2.10,.34),(1.98,-.58),(1.05,-1.0)]),(2.0,[(1.4,.84),(2.22,.30),(2.05,-.50),(1.1,-.88)]),(6.2,[(1.3,.76),(2.10,.28),(1.85,-.40),(1.0,-.64)]),(9.2,[(.5,.56),(.9,.26),(.7,-.10),(.4,-.28)])])
    put(F_.solid(-8.15,9.1,.955),'F',B,0)
    for a,b,m,s0,s1,dt in ((-8.2,-5.9,'A',0,.3,True),(-5.83,-2.6,'A',.3,-.3,True),(-2.53,1.2,'A2',-.3,.3,False),(1.27,6.4,'A',.3,.3,False),(6.47,9.2,'B',.3,0,False)): put(F_.solid(a,b,1,s0,s1),m,B,.04,1,det=dt)
    # 机背甲板（= 人形背上的翼中段）：把两翼连成一体，中央一道背脊，后端收成尾锥
    yc,zc=1.0,.42; at=lambda x,a,z_: V((x,yc-a,zc+z_)); W=DW
    bm=hull([at(x,a,z_) for x,a,zs in ((0,3.0,(-.30,.48)),(W*.6,3.3,(-.26,.42)),(W,2.6,(-.24,.30)),(0,-2.4,(-.30,.46)),(W,-1.2,(-.24,.30)),(W*.5,-3.3,(-.16,.3)),(0,-4.0,(-.14,.34)),(0,-.3,(-.4,.60)),(W,.6,(-.3,.34))) for z_ in zs for x in ((x,-x) if x else (0,))])
    split(bm,[(at(0,-.2,0),FWD),(V((.8,0,0)),X0),(V((-.8,0,0)),X0)],['A','A2','A','A','A2','A'],B,c,.04,.05,det=True)
    blk(sym([tuple(at(x,a,z_)) for x,a,z_ in ((0,2.4,.64),(.34,2.3,.52),(.5,-1.6,.50),(0,-1.9,.84),(0,-3.2,.60),(.24,-3.0,.4),(0,2.4,.4),(0,-3.2,.2))]),'B',B,c,.03)         # 背脊
    hazard(at(-.5,2.75,.465),X0,UP,.14,1.0,B,c,4)
    lo([[(-.5,y,z0),(.5,y,z0),(.3,y,z1),(-.3,y,z1)] for y,z0,z1 in ((3.9,.5,1.0),(7.0,.5,.96),(9.2,.3,.66),(10.1,.22,.42))],'A2',B,c,.03)                                      # 尾锥：夹在两台短舱之间
    lo([[(-.21,y,z1-.02),(.21,y,z1-.02),(.15,y,z1+.06),(-.15,y,z1+.06)] for y,z1 in ((4.6,1.0),(6.9,.96),(8.5,.74))],'A',B,c,0)
    lo([[(-.25,y,z1-.04),(.25,y,z1-.04),(.2,y,z1+.05),(-.2,y,z1+.05)] for y,z1 in ((8.75,.71),(9.05,.67))],'C',B,c,0)
    put(cyl((0,10.08,.32),(0,10.2,.32),.11,seg=6),'G','core',0)
    put(lathe([(0,.14),(.12,.11),(.18,0),(.24,0),(.24,-.05),(0,-.05)],8,at(0,1.2,.66),UP),'G','core',0); put(ring(at(0,1.2,.60),UP,.34,.22,.1,8,0),'B','core',0)                # 背上的信标（core）
    # 短舱前的进气斜坡：甲板上一道下陷的暗色坡面 + 橙色唇线
    x0,x1=NX-.56,NX+.56
    put(hull([(x+dx*k,y,z) for x,dx in ((x0,.2),(x1,-.2)) for y,z,k in ((-1.7,.86,1),(1.1,.74,0),(1.1,.90,0),(-1.7,.90,1))]),'B',B,0,1,L,det=False); put(hull([(x,y,z) for x in (x0+.2,x1-.2) for y,z in ((-1.82,.86),(-1.7,.86),(-1.7,.93),(-1.82,.93))]),'C',B,0,1,L,det=False)
    # ---- 进气口（= 人形的肩）：斜切唇口，橙色唇边；上面是翼套，把翼根前缘接到机身 ----
    sect('intake')
    ix=IX
    _J.intake(ix,-.10,-5.7,-.6,.72,.56,'A',B,sl=.55,c=.16,w1=.8,h1=.52,tp=.8,bt=.9)
    put(hull([(x,y+.55*z,-.10+z) for x,y in ((ix-.66,-5.77),(ix+.66,-5.77),(ix-.66,-5.65),(ix+.66,-5.65)) for z in (.54,.60)]),'C',B,0,1,L,det=False)
    glove=[(1.2,-7.6),(1.75,-6.9),(ix+.78,-4.7),(HB.x+1.5,-1.75),(HB.x+1.2,.9),(1.5,.9)]                                      # 边条：从座舱侧一直掠到翼根前缘
    gz=lambda x,y: .44+.30*min(1,max(0,(ix+.4-x)/1.2))
    bm=hull([(x,y,z) for x,y in glove for z in (.40,.54)]+[(x,y,gz(x,y)+.02) for x,y in ((1.3,-6.6),(1.6,.8),(ix-.2,-4.6),(ix-.3,-1.6))])
    split(bm,[((0,-3.2,0),(-.35,1,0))],['A','A2'],B,L,.035,.05,det=True)
    hatch((ix+.1,-3.0,.56),(0,1,0),UP,.5,.8,B,L,'B',.04,bolt=False)
    # ---- 折在翼根下的手臂：上臂 + 小臂（外侧白色护甲）----
    sect('arm')
    ax,az=ix+.3,-.56
    put(loft([_J.oc(y,ax,az,w,h,.12) for y,w,h in ((-.4,.40,.40),(.2,.52,.50),(1.7,.50,.48),(2.2,.40,.40))]),'A2',B,.03,1,L,det=False)
    put(cyl((ax-.5,2.45,az),(ax+.5,2.45,az),.40,seg=10,ch=.04),'F',B,0,side=L)
    split(loft([_J.oc(y,ax,az-.02,w,h,.14) for y,w,h in ((2.8,.42,.42),(3.6,.56,.54),(5.2,.52,.50),(5.8,.40,.40))]),[((0,4.9,0),(0,1,.3))],['A2','B'],B,L,.03,.05)
    slab((ax+.50,2.2,az),(0,1,0),(1,0,-.1),[(0,-.06),(0,.10),(.7,.44),(2.3,.50),(3.1,.30),(3.1,-.30),(2.3,-.50),(.7,-.42)],.18,'A',B,ch=.06,bev=.02)
    put(loft([_J.oc(y,ax,az,w,w,.08) for y,w in ((5.8,.34),(6.5,.36),(6.7,.28))]),'B',B,0,1,L,det=False)                                                   # 握拳的手

def belly():
    B='body'
    # ---- 盾牌：贴在前腹当腹板（轮廓同 shuang.shield）----
    sect('shield')
    o=(0,-6.9,-.90); d=(0,1,0); n=(0,0,-1)
    slab(o,d,n,[(0,-.90),(0,.90),(.55,1.42),(3.95,1.42),(4.95,.95),(5.20,.50),(5.20,-.50),(4.95,-.95),(3.95,-1.42),(.55,-1.42)],.26,'A2',B,c,ch=.10,bev=.02)
    f=lambda a0,a1,w0,w1,m,th=.42: slab(o,d,n,[(a0,-w0),(a0,w0),(a1,w1),(a1,-w1)],th,m,B,c,ch=.08,base=.2,bev=0)
    f(.12,.52,.78,1.24,'A'); f(.60,2.30,1.26,1.26,'A')
    for i in range(3): a=2.44+.52*i; w=1.22-(0 if i<2 else .10); slab(o,d,n,[(a,-w),(a,w),(a+.44,w-(0 if i<2 else .34)),(a+.44,-w+(0 if i<2 else .34))],.50,'A',B,c,ch=.10,base=.2,bev=0)
    f(4.04,4.50,.86,.66,'B',.40); f(4.62,5.10,.56,.42,'C',.40)
    # ---- 步枪：倒挂在中线，当机炮吊舱 ----
    sect('rifle')
    z0=-1.92; q=lambda y,x,za,zb,cc=.07: [(-x+cc,y,z0+za),(x-cc,y,z0+za),(x,y,z0+za+cc),(x,y,z0+zb-cc),(x-cc,y,z0+zb),(-x+cc,y,z0+zb),(-x,y,z0+zb-cc),(-x,y,z0+za+cc)]
    split(loft([q(3.0,.22,.0,.74),q(-1.3,.22,.0,.74)]),[((0,.7,0),(0,1,.35))],['B','A2'],B,c,.03,.05)
    put(loft([q(2.9,.25,.50,.86),q(-1.2,.25,.50,.86)]),'A',B,.03,1,det=False)
    put(loft([q(-1.36,.28,-.02,.80,.1),q(-3.9,.24,.04,.72,.1)]),'A',B,.03,1,det=False)
    put(loft([q(3.0,.18,.10,.64),q(4.4,.18,.20,.60),(q(5.4,.20,.26,.56))]),'B',B,0,1,det=False)
    put(cyl((0,-3.8,z0+.36),(0,-8.9,z0+.36),.17,.14,8),'F',B,0)
    for y in (-4.8,-6.6): put(cyl((0,y,z0+.36),(0,y-.3,z0+.36),.22,seg=8),'B',B,0)
    put(loft([q(-8.8,.22,.14,.58,.08),q(-9.85,.24,.12,.60,.08)]),'B',B,0,1,det=False); put(cyl((0,-9.84,z0+.36),(0,-9.90,z0+.36),.12,seg=8),'G',B,0)
    put(lathe([(0,0),(.17,0),(.17,.5),(.13,.7),(.13,1.9),(.22,2.3),(.24,3.1),(0,3.1)],8,(0,2.5,z0-.28),(0,-1,0)),'B',B,0); put(cyl((0,-.6,z0-.28),(0,-.64,z0-.28),.19,seg=8),'G',B,0)   # 瞄准镜（朝下）
    for y in (1.9,.6): put(box((0,y,z0-.06),(.24,.22,.28)),'F',B,0,1,det=False)
    for y in (-.2,2.2): put(box((0,y,z0+.96),(.3,.5,.36)),'F',B,0,1,det=False)                                             # 挂架

# ================================================================ 腿：向后折平，膝甲朝下，脚掌张开夹住主喷口
HY,HZ,CX=.9,-1.16,1.6
MLEG=Matrix(((1,0,0,0),(0,0,-1,HY+10.2),(0,1,0,HZ),(0,0,0,1)))        # 人形腿坐标 → 飞行形态（绕髋轴向后折 90°）
NOZY=10.55; NOZR=.62
def legs():
    sect('leg'); n0=mark(); x=CX; T_=H=K='pod'
    from general import sec
    put(cyl((x,0,6.3),(x-.04,0,10.0),.42,.46,8),'F',T_,0,side=L)
    hx=lambda z,w,f,b:[(x-w,-f*.6,z),(x,-f,z),(x+w,-f*.6,z),(x+w+.05,b*.7,z),(x,b,z),(x-w-.02,b*.7,z)]
    split(loft([hx(6.95,.58,.90,.66),hx(8.7,.76,1.10,.82),(hx(9.92,.62,.86,.70))]),[((0,0,7.44),(0,.3,1)),((0,0,7.58),(0,.3,1))],['A2','B','A'],T_,L,.04,.05)
    slab((x+.78,-.16,9.6),(.02,.02,-1),(1,-.14,0),[(0,-.36),(0,.40),(1.6,.44),(2.4,.0),(1.6,-.40)],.15,'A',T_,ch=.06,bev=0)
    put(cyl((x-.64,0,6.05),(x+.64,0,6.05),.50,seg=10,ch=.05),'F',T_,0,side=L)
    for s in (1,-1): put(lathe([(.46,0),(.46,.08),(.28,.08),(.24,.03),(0,.03)],10,(x+s*.64,0,6.05),(s,0,0)),'S',T_,0,side=L)
    # 护膝
    blk([(x,-.92,7.86),(x-.36,-.84,7.0),(x+.36,-.84,7.0),(x,-1.26,7.0),(x-.50,-1.10,6.30),(x+.50,-1.10,6.30),(x,-1.52,6.24),(x-.46,-.86,5.58),(x+.46,-.86,5.58),(x,-1.22,5.46),(x-.46,-.42,6.9),(x+.46,-.42,6.9),(x-.5,-.42,5.62),(x+.5,-.42,5.62)],'A',K,L,.035)
    blk([(x-.26,-1.34,6.5),(x+.26,-1.34,6.5),(x,-1.60,6.22),(x-.22,-1.30,5.86),(x+.22,-1.30,5.86),(x,-1.2,6.6),(x,-1.2,5.8)],'A2',K,L,0)
    # 小腿：踝圈灰 / 主甲白 / 膝下灰，正面一片长尖甲；外侧小腿肚的带棱甲翼 + 橙色百叶
    rows=[(1.60,x,.82,1.04,.74,.08),(2.10,x,.90,1.16,.84,.09),(3.3,x,.80,1.0,.78,.10),(4.6,x,.64,.82,.60,.09),(5.44,x,.48,.56,.44,.05)]
    split(loft([sec(*r) for r in rows]),[((x,0,2.46),(0,.4,1)),((x,0,2.60),(0,.4,1)),((x,0,4.80),(0,-.3,1))],['A2','B','A','A2'],H,L,.04,.045,det=True)
    slab((x,-.84,5.30),(0,-.09,-1),(0,-1,0),[(0,-.10),(0,.10),(.9,.36),(2.1,.40),(3.0,.0),(2.1,-.40),(.9,-.36)],.24,'A',H,ch=.07,bev=.02)
    blk([(x+.70,-.30,4.90),(x+.86,-.20,4.70),(x+.74,.50,5.0),(x+.92,.60,4.6),(x+.98,-.36,3.2),(x+1.12,.30,3.4),(x+1.20,1.30,3.3),(x+1.04,1.72,2.5),(x+.90,-.2,2.2),(x+1.0,1.0,2.1),(x+.76,-.3,3.2),(x+.8,1.3,3.2),(x+.78,1.5,2.5),(x+.7,.9,2.1)],'A',H,L,.04,det=True)
    for i in range(3): put(hull([(x+1.14+dx,.10+dy,3.18+.2*i+dz) for dx,dz in ((0,0),(.06,.03),(0,.12),(.06,.10)) for dy in (0,.56)]),'C',H,0,1,L,det=False)
    hazard((x-.3,-1.18,2.30),(1,0,0),(0,-1,.1),.1,.6,H,L,3)
    put(cyl((x-.5,.05,1.4),(x+.5,.05,1.4),.40,seg=10,ch=.04),'F',H,0,side=L)
    swell(n0,None,lambda p: MLEG@p)
    # ---- 脚 = 夹住喷口的上下两片：下片是尖头靴（向后伸出），上片是后跟 ----
    sect('foot'); D='noz'; z=HZ+.02; y0=NOZY-.9
    r=lambda y,w,z0,z1,s:[(x-w,y,z+s*z0),(x-w*.6,y,z+s*z1),(x+w*.6,y,z+s*z1),(x+w,y,z+s*z0),(x+w*.8,y,z+s*(z0-.08)),(x+w*.45,y,z+s*(z1-.16)),(x-w*.45,y,z+s*(z1-.16)),(x-w*.8,y,z+s*(z0-.08))]
    split(loft([r(y0,.70,.34,.86,-1),r(y0+1.2,.74,.36,.92,-1),r(y0+2.6,.56,.30,.70,-1),r(y0+3.7,.16,.30,.40,-1)]),[((0,y0+1.5,0),(0,1,-.5))],['A2','A'],D,L,.035,.05)
    blk([(x-.3,y0+1.7,z-.92),(x+.3,y0+1.7,z-.92),(x-.16,y0+3.3,z-.52),(x+.16,y0+3.3,z-.52),(x-.3,y0+1.7,z-1.02),(x+.3,y0+1.7,z-1.02),(x-.16,y0+3.3,z-.6),(x+.16,y0+3.3,z-.6)],'B',D,L,0)
    split(loft([r(y0,.70,.34,.84,1),r(y0+.9,.72,.36,.88,1),r(y0+1.55,.52,.36,.70,1)]),[((0,y0+.8,0),(0,1,.5))],['B','A'],D,L,.035,.05)
    lib.nozzle((x,NOZY-.55,z),(0,1,0),NOZR,1.0,D,L,14); put(cyl((x,NOZY-.35,z),(x,NOZY-.27,z),NOZR*.46,seg=10),'G',D,0,side=L)
    put(cyl((x,y0-.3,z),(x,NOZY-.4,z),.52,seg=10),'F',D,0,side=L)

# ================================================================ 组装
def jshuang():
    lib.RNG.seed(11)
    P,P1=wings(); tails(); nz=nacelle(); fuselage(); belly(); legs()
    return [('root',None,(0,0,0)),('body','root',(0,0,0)),('nose','body',(0,-8.2,.1)),('wing.L','body',tuple(HB)),('tip.L','wing.L',tuple(rot(HB+X0*FOLDT+V((0,2.66,0))))),
            ('fin.L','body',tuple(FINO)),('canard.L','body',tuple(CANO)),('pod.L','body',(CX,HY,HZ)),('noz.L','pod.L',(CX,NOZY-.9,HZ)),('core','body',(0,0,1.0))]

# ---------- 附加信息（写进 json 的 ext；three 轴向：x 左 / y 上 / z 前，模型坐标）----------
Q=(0,0,-1); _k=NR/.56*.96; _t=rot(HB+V((15.6,5.16,0))); _tip=(round(_t.x,2),round(_t.z,2),round(-_t.y,2))      # 翼尖航行灯
EXT=dict(muzzle=(0,-1.56,9.9),
         noz=[['noz',(CX,round(HZ+.02,3),-(NOZY+.45)),Q,.56,8],['body',(NX,NZ_,-round(NY+2.3*_k+.9,3)),Q,.50,7]],
         tip=_tip)
PAINT=dict(A=0xd2d0c8,A2=0x7d838b,B=0x2c3037,C=0xe08a1e,G=0x66dcff)

def mask_post(src,dst,size=1024,q=88):
    """同 shuang.mask_post：白甲上掉漆亮边看不出来，所以把缝隙压深、缝里积污，再缩到 size 存 webp"""
    import numpy as np
    from PIL import Image
    a=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)/255; r=a[...,0]
    a[...,2]=np.clip(a[...,2]+(1-r)*.55,0,1); a[...,0]=np.clip(r**1.45,0,1)
    im=Image.fromarray((a*255+.5).astype(np.uint8))
    if im.size[0]!=size: im=im.resize((size,size),Image.LANCZOS)
    im.save(dst,quality=q,method=6)

if __name__=='__main__':
    import sys, json, os
    cmd=sys.argv[1]
    if cmd=='count':
        reset(); jshuang(); dg=bpy.context.evaluated_depsgraph_get(); ks=sorted(CNT.items(),key=lambda q:q[1]); tot=[0,0]
        for i,(n,a) in enumerate(ks):
            b=ks[i+1][1] if i+1<len(ks) else len(PARTS); t=[0,0]
            for o in PARTS[a:b]:
                me=o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); t[0 if o['side']=='L' else 1]+=len(me.loop_triangles)
            print('%-8s parts %3d  L %5d  C %5d'%(n,b-a,t[0],t[1])); tot[0]+=t[0]; tot[1]+=t[1]
        print('stored',sum(tot),'drawn',tot[0]*2+tot[1])
    if cmd=='pack':
        import numpy as np
        p='out/jshuang'; j=json.load(open(p+'.json')); b=open(p+'.bin','rb').read()
        v=np.frombuffer(b,'<i2',j['nv']*3,j['off']['pos']).reshape(-1,3)/32767*j['scale']; lo_,hi=v.min(0),v.max(0)
        e=json.loads(json.dumps(EXT)); e['size']=dict(len=round(float(hi[2]-lo_[2]),2),span=round(float(hi[0])*2,2),h=round(float(hi[1]-lo_[1]),2),front=round(float(hi[2]),2),back=round(float(-lo_[2]),2))
        j['ext']=e; json.dump(j,open(p+'.json','w'),separators=(',',':')); mask_post(p+'_mask.png',p+'_mask.webp',1024,int(sys.argv[2]) if len(sys.argv)>2 else 88)
        print({x:os.path.getsize(p+x) for x in ('.bin','.json','_mask.webp')},e)
# exporter.py 需要的改动（一行）：
#   foes=__import__('ejets' if NAME in ('emote','ewing') else 'jshuang' if NAME=='jshuang' else 'foes'); ...
