"""三台机体共用的造型件（2026-12 翼装改版）：省面版基元 + 翎羽 / 喷口 / 整段放大。
曲面工具（Wing / patch / knife / engine …）直接取自 jets.py；lan / ting / sui 都 `from kit import *`"""
import lib, jets
from lib import *
from jets import Wing,Hull,knife,inset,brk,two,lp,ip,patch,oc,disc,intake,PF,FXY,FYZ
import jets as _J
L='L'
# ---------- 省面：倒角一段、圆件按半径给段数 ----------
_put=lib.put
def put(bm,m='A',bone='chest',bev=.045,seg=1,side='C',smooth=True,ang=28,name=None,det=None):
    return _put(bm,m,bone,bev,1,side,smooth,ang,name,det)
_lathe=lib.lathe
def lathe(profile,seg=24,at=(0,0,0),axis=(0,0,1),start=0,sweep=math.tau):
    R=max(r for r,h in profile); return _lathe(profile,min(seg,8 if R<.12 else 10 if R<.22 else 12 if R<.34 else 16 if R<.7 else 22),at,axis,start,sweep)
lib.put=put; lib.lathe=lathe; lib.groove=_J.groove; _J.LITE=.8      # lib 里的 cyl / piston / nozzle 也跟着省
_J.put=put; _J.lathe=lathe
ring,vent=_J.ring,_J.vent
def armor(bm,cuts=(),m='A',bone='chest',core='F',gap=.055,bev=.045,mats=None,side='C',cs=.93,seg=1): _J.armor(bm,cuts,m,bone,core,gap,bev,mats,side,cs,1)
def bar(p0,p1,w,h,m='C',bone='chest',side='C',up=(0,0,1),bev=.012): _J.bar(p0,p1,w,h,m,bone,side,up,bev)
# ---------- 整段变形：swell(起点, {骨骼}, f) 把 f(co) 作用到新建零件上 ----------
def mark(): return len(PARTS)
def swell(n0,bones,f,n1=None):
    for o in PARTS[n0:n1]:
        if bones and o['bone'] not in bones: continue
        for v in o.data.vertices: v.co=f(v.co)
        o.data.update()
def sc(c,s):
    c=V(c); return lambda p: V((c.x+(p.x-c.x)*s[0],c.y+(p.y-c.y)*s[1],c.z+(p.z-c.z)*s[2]))
def axisM(at,axis,up=(1,0,0)):
    """局部 +Y → axis 的摆放矩阵"""
    y=V(axis).normalized(); x=(V(up)-y*V(up).dot(y)).normalized(); z=x.cross(y); return Matrix.Translation(V(at))@Matrix((x,y,z)).transposed().to_4x4()
def blade2(poly,t,M,co,no,mats,bone,side='L',ins=.08):
    """双色刀片：同一块刀形板沿 co/no（局部坐标）切成两色，不叠片（叠片会在远处闪点）"""
    for i,p in enumerate(cut(knife(poly,t,M,ins),M@V(co),M.to_3x3()@V(no),.03)): put(p,mats[i%len(mats)],bone,0,side=side)
def bell(at,axis,R,Ln,bone,side='L',n=10,mats=('A2','F'),seg=16):
    """带花瓣罩的大喷口，朝 axis 喷"""
    k=mark(); _J.engine((0,0,0),R,Ln,bone,side,None,n,mats,seg); M=axisM(at,axis)
    for o in PARTS[k:]: o.data.transform(M); o.data.update()
def plateM(o,d,lead): 
    """翎羽坐标：x=翼展 d，y=由前缘指向后缘，z=朝后（追尾镜头看到的那面）"""
    d=V(d).normalized(); y=-(V(lead)-d*V(lead).dot(d)).normalized(); z=d.cross(y); return Matrix.Translation(V(o))@Matrix((d,y,z)).transposed().to_4x4()
def feather(bn,M,ln,w,th,m=('A','A2','A','C'),r0=.9,curve=.18,lite=False,glow=(.17,.86),stripe=True,side=L):
    """主翎：暗色骨架上扣前缘 / 主甲 / 后缘三条甲带，中间一道发光槽，甲带之间露出骨架。厚度是真的翼型"""
    P,Q,E,C=m; st=[(r0,-.30*w,.28*w,0,.95*th),(ln*.20,-.50*w,.48*w,0,th),(ln*.52,-.44*w,.50*w,0,.80*th),(ln*.78,-.24*w,.40*w,0,.52*th),(ln,(curve)*w,(curve+.05)*w,0,.10*th)]
    a=Wing(st,M); p=lambda *q,**k: a.piece(*q,bone=bn,side=side,**k) if False else a.piece(*q[:4],q[4],bn,side,**k)
    p(.17,.735,r0-.2,ln*.90,'F',kt=.36,bev=0)
    # 前缘
    p(0,.16,r0,ln*.40,Q,sl1=-.5,bev=.02); p(0,.16,ln*.405,ln*.995,C,sl0=-.5,bev=.015)
    # 主甲带
    p(.18,.60,r0+.1,ln*.31,P,sl1=-w*.7,bev=.03,det=not lite); p(.18,.60,ln*.32,ln*.60,Q if not lite else P,sl0=-w*.7,sl1=w*.5,bev=.025); p(.18,.62,ln*.61,ln*.955,P,sl0=w*.5,bev=.018)
    # 后缘：三段依次探出，像错开的羽片
    p(.725,(.98,1.0),r0+.25,ln*.27,'B',sl1=w*.4,bev=.02); p(.725,(1.0,1.10),ln*.28,ln*.52,P,sl0=w*.4,sl1=w*.5,bev=.02); p(.725,(1.0,1.14),ln*.53,ln*.80,E,sl0=w*.5,sl1=w*.6,bev=.018)
    for t in (1,-1):
        a.skin((.628,.69),(ln*glow[0],ln*glow[1]),'G',bn,side,t,.03,-.055,0)
        if t<0 and lite: continue
        # 第二层甲：抬起来的一块，带橙色截边
        a.skin((.22,.56),((ln*.10,ln*.10-w*.18),(ln*.275,ln*.275-w*.22)),P if t>0 else Q,bn,side,t,.10,.02,.03)
        if stripe: a.skin((.20,.60),((ln*.635,ln*.635+w*.2),(ln*.665,ln*.665+w*.2)),C,bn,side,t,.035,0,0); a.skin((.20,.60),((ln*.685,ln*.685+w*.2),(ln*.695,ln*.695+w*.2)),C,bn,side,t,.035,0,0)
    if not lite: a.skin((.24,.54),((ln*.36,ln*.36-w*.2),(ln*.47,ln*.47+w*.1)),'B',bn,side,1,.05,0,.015); a.skin((.29,.49),((ln*.375,ln*.375-w*.12),(ln*.455,ln*.455+w*.05)),P,bn,side,1,.09,0,.015)
    return a
def quill(bn,M,ln,w,th,m=('A2','C'),r0=.8,curve=.2,side=L):
    """副翎：短、薄一档，只有主片 + 色边 + 光缝"""
    a=Wing([(r0,-.32*w,.30*w,0,.9*th),(ln*.4,-.50*w,.46*w,0,th),(ln*.75,-.26*w,.40*w,0,.6*th),(ln,curve*w,(curve+.05)*w,0,.12*th)],M)
    a.piece(.17,.735,r0-.15,ln*.9,'F',bn,side,kt=.36,bev=0); a.piece(0,.60,r0,ln*.45,m[0],bn,side,sl1=-w*.6,bev=.025); a.piece(0,.60,ln*.46,ln*.995,m[0],bn,side,sl0=-w*.6,bev=.018); a.piece(.72,(1.0,1.08),r0+.2,ln*.82,m[1],bn,side,sl1=w*.5,bev=.018)
    for t in (1,-1): a.skin((.628,.695),(ln*.22,ln*.84),'G',bn,side,t,.03,-.05,0)
    return a
