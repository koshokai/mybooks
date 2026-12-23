"""「蚀」的两种小型机（原创造型）：emote 蜂（蜂群机）/ ewing 蚀翼（截击机，换一套涂装就是信使）
蚀的造型语言：黑曜石质感的多棱甲壳（A）+ 正在被吞没的旧人类甲片（A2 骨灰色）+ 从关节和背上不对称长出来的粗晶刺（C / V）
+ 「灯笼」：几根肋条围成的空笼，里面关着收集来的光（G）。没有脸，只有一道缝眼。
用法（与 jets.py 相同）：工作目录里的 foes.py 只写一行 `from ejets import *`，然后
  python exporter.py emote 512 48     → out/emote.bin / .json / _mask.png
  python ejets.py pack emote 88       → 把 ext（喷口、尺寸）写进 json，遮罩转成 out/emote_mask.webp
Blender 坐标：Z 上、机头 = -Y、+X = 机体左侧（游戏里 +Z 前）。side='L' 的零件自动镜像；side='C' 的零件不镜像（晶刺故意只长一边）。
骨骼名与 jshi 相同：root body nose wing.L tip.L fin.L canard.L pod.L noz.L core。尺寸就是游戏里的实际尺寸（view.js 里 sc = 1）。"""
from lib import *
import lib
L='L'
SIZE=dict(emote=1.0,ewing=1.0)      # 整体缩放：改这里，喷口 / 骨骼位置一起跟着变

# ---------------------------------------------------------------- 蚀的基元
def shard(o,d,ln,r,m='C',bone='body',side='C',n=5,seed=1,lean=.5,sq=1.0,base=.62):
    """晶刺：不规则 n 棱柱，下腹最粗，尖端偏心；平直着色，远看是几个干净的面"""
    R=random.Random(seed*7919+n); o=V(o); d=V(d).normalized(); u=d.orthogonal().normalized(); w=d.cross(u)
    a0=R.uniform(0,math.tau); ang=[a0+math.tau*(i+R.uniform(-.2,.2))/n for i in range(n)]; rad=[R.uniform(.8,1.12) for i in range(n)]
    b=R.uniform(0,math.tau); off=(u*math.cos(b)+w*math.sin(b))*r*lean; rings=[]
    for t,k,s in ((0,base,0),(R.uniform(.14,.24),1,.1),(R.uniform(.60,.76),.70,.55),(1,1e-6,1)):
        c=o+d*(ln*t)+off*s; rings.append([c+(u*math.cos(a)+w*math.sin(a)*sq)*r*k*q for a,q in zip(ang,rad)])
    return put(loft(rings),m,bone,0,1,side,smooth=False)
def core(c,ax,R,Ln,bone='core',n=6,m='G'):
    """灯芯：一颗拉长的多面晶体"""
    return put(lathe([(0,-Ln*.5),(R*.78,-Ln*.2),(R,Ln*.06),(R*.5,Ln*.34),(0,Ln*.5)],n,c,ax),m,bone,0,smooth=False)
def cage(c,ax,up,R,Ln,angs,w,th,m,bone,r0=.5,r1=.5,k=6,pw=.62):
    """灯笼骨：弓形肋从前极绕到后极。angs = 各肋绕轴的角度（0 = up 方向，朝 +X 转）；落在中线上的肋不镜像，x>0 的镜像，x<0 的跳过"""
    c=V(c); ax=V(ax).normalized(); up=V(up); up=(up-ax*up.dot(ax)).normalized(); sd=ax.cross(up)
    if sd.x<0: sd=-sd
    for a in angs:
        e=up*math.cos(a)+sd*math.sin(a)
        if e.x<-1e-3: continue
        tg=ax.cross(e); rings=[]
        for i in range(k+1):
            t=i/k; rr=lp_(r0,r1,t)+(R-lp_(r0,r1,t))*math.sin(math.pi*t)**pw; p=c+ax*(Ln*(t-.5))+e*rr; s=.75+.25*math.sin(math.pi*t)
            rings.append([p-tg*w*.5*s,p+e*th*s,p+tg*w*.5*s,p-e*th*.45*s])
        put(loft(rings),m,bone,0,1,'C' if abs(e.x)<1e-3 else L,smooth=False)
lp_=lambda a,b,t: a+(b-a)*t
def ipl(x,pts):
    """折线插值 pts=[(x,y)...]"""
    if x<=pts[0][0]: return pts[0][1]
    for (a,A),(b,B) in zip(pts,pts[1:]):
        if x<=b: return A+(B-A)*(x-a)/(b-a)
    return pts[-1][1]
def blade(st,M=None):
    """镰翼 / 花瓣的实体：站位 [(s, 前缘, 后缘, 高, 厚, 棱线位置 0~1)]，截面是菱形 —— 一整片磨出来的晶体"""
    rings=[[(s,a,z),(s,a+(b-a)*u,z+t*.5),(s,b,z),(s,a+(b-a)*u,z-t*.5)] for s,a,b,z,t,u in st]
    bm=loft(rings); return xf(bm,M) if M else bm
def pieces(bm,cuts,ms,bone,side=L,gap=.07,inner='K',ks=.86):
    """按平面切成几色；缝里垫一层深色芯（缩小的同形体）"""
    if inner: put(grow(bm,ks),inner,bone,0,1,side,smooth=False)
    q=[bm]
    for co,no in cuts: q=[y for b in q for y in cut(b,co,no,gap)[::-1]]
    for i,p in enumerate(q): put(p,ms[i%len(ms)],bone,0,1,side,smooth=False)
def vein(pts,w,h,bone,side=L,up=(0,0,1),m='G'):
    """光脉：沿折线的一条发光细棱"""
    P=[V(p) for p in pts]; up=V(up); rings=[]
    for i,p in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); s=t.cross(up).normalized(); rings.append([p-s*w*.5,p+up*h,p+s*w*.5,p-up*h*.4])
    put(loft(rings),m,bone,0,1,side,smooth=False)
def hexr(y,w,h,zc=0,top=.3,bot=.5):
    """脊柱截面：竖长的六边形"""
    return [(0,y,zc+h),(w,y,zc+h*top),(w*.8,y,zc-h*bot),(0,y,zc-h),(-w*.8,y,zc-h*bot),(-w,y,zc+h*top)]
def plate(pts,m,bone,side=L): return put(hull(pts),m,bone,0,1,side,smooth=False)
def scale_all(k,bones):
    if k!=1:
        for o in PARTS:
            for v in o.data.vertices: v.co*=k
            o.data.update()
    return [(b,p,tuple(V(c)*k)) for b,p,c in bones]

# ================================================================ 蜂：会飞的灯笼
def emote():
    """一只笼着光的小灯笼：前面一根螫针，四片花瓣状的刃向后张开（上长下短），背上歪着长出几根晶刺。长约 13，宽约 10"""
    B='body'; N='nose'
    # 灯芯与灯笼骨：上下左右四根肋 + 斜向两对细肋
    core((0,.1,0),(0,1,0),1.55,4.4)
    cage((0,.1,0),(0,1,0),(0,0,1),2.12,5.4,[0,math.pi/2,math.pi],.46,.36,'A',B,r0=.62,r1=.55)
    cage((0,.1,0),(0,1,0),(0,0,1),1.96,5.2,[math.pi*.25,math.pi*.75],.30,.26,'B',B,r0=.6,r1=.5)
    # 前领：一圈多棱的壳，托着螫针
    put(lathe([(0,-1.5),(.46,-1.35),(.84,-.2),(.88,.35),(.66,.75),(0,.6)],6,(0,-2.75,0),(0,1,0)),'A',N,0,smooth=False)
    put(lathe([(.70,0),(.94,.05),(.94,.3),(.70,.35)],6,(0,-2.42,0),(0,1,0)),'A2',N,0,smooth=False)                      # 旧机体留下的一圈骨色箍
    shard((0,-3.6,0),(0,-1,.02),4.3,.50,'C',N,n=5,seed=3,lean=.25,base=.9)                                               # 螫针
    for a,ln in ((.9,1.7),(2.6,1.3),(4.4,1.5)): shard((.52*math.cos(a),-3.75,.52*math.sin(a)),(math.cos(a)*.34,-1,math.sin(a)*.34),ln,.26,'V',N,n=4,seed=int(a*10))
    plate([(.0,-3.25,.88),(.30,-3.2,.80),(.26,-2.6,.96),(0,-2.6,1.04),(-.30,-3.2,.80),(-.26,-2.6,.96),(0,-2.9,.76)],'G',N,'C')   # 缝眼：领口上方一道
    # 后领 + 尾口
    put(lathe([(0,-.5),(.62,-.6),(.84,-.15),(.80,.35),(.5,1.05),(0,1.0)],6,(0,2.95,0),(0,1,0)),'B','pod',0,smooth=False)
    put(lathe([(.50,0),(.62,.0),(.56,.5),(.42,.5)],6,(0,3.9,0),(0,1,0)),'A','noz',0,smooth=False); put(lathe([(0,0),(.44,0),(.40,.12),(0,.12)],6,(0,4.15,0),(0,1,0)),'G','noz',0,smooth=False)
    # 四片花瓣刃：贴着前领长出来，向后外方张开；上面一对长、下面一对短
    for bn,a,ln,wd,tk,ms in (('wing',math.radians(38),8.6,3.3,.70,('A','A','C')),('fin',math.radians(-44),6.3,2.6,.60,('A','B','C'))):
        e=V((math.cos(a),0,math.sin(a))); d=(V((0,1,0))*.80+e*.60).normalized()
        nn=V((0,1,0)).cross(e).normalized(); v=nn.cross(d); tw=math.radians(-38 if bn=='wing' else 38); nn,v=nn*math.cos(tw)+v*math.sin(tw),v*math.cos(tw)-nn*math.sin(tw)        # d 沿花瓣，v 在花瓣面内指向外缘，nn 是面法线；绕 d 拧一个角度，正面看也有宽度
        M=Matrix((d,v,nn)).transposed().to_4x4(); M.translation=V((0,-2.7,0))+e*.9
        st=[(0,-.34,.42,0,tk*.7,.5),(ln*.16,-.30*wd,.30*wd,0,tk,.42),(ln*.42,-.40*wd,.44*wd,0,tk*.92,.36),(ln*.70,-.16*wd,.46*wd,0,tk*.66,.34),(ln*.90,.16*wd,.52*wd,0,tk*.40,.4),(ln,.60*wd,.63*wd,0,.03,.5)]
        pieces(blade(st,M),[(M@V((ln*.30,0,0)),M.to_3x3()@V((1,.5,0))),(M@V((ln*.74,0,0)),M.to_3x3()@V((1,-.4,0)))],ms,bn,L,gap=.08)
        vein([M@V((s,ipl(s,[(q[0],q[1]+(q[2]-q[1])*q[5]) for q in st]),ipl(s,[(q[0],q[4]*.5) for q in st])+.01)) for s in (ln*.12,ln*.3,ln*.5,ln*.66)],.24,.07,bn,L,up=M.to_3x3()@V((0,0,1)))
        if bn=='wing': plate([M@V(p) for p in ((.2,-.5,.1),(1.9,-.86,.1),(2.4,-.2,.1),(.3,.2,.1),(.5,-.3,.50),(1.8,-.5,.52))],'A2',bn)      # 根部残留的旧甲片
    # 背上的晶簇：只长在一边
    shard((.25,2.3,.9),(.22,.72,.66),4.6,.52,'C',B,n=5,seed=11); shard((-.5,1.6,1.0),(-.42,.5,.75),2.9,.40,'V',B,n=4,seed=12); shard((.55,3.0,.4),(.5,.85,.2),2.6,.34,'C',B,n=4,seed=13)
    shard((-.2,2.4,-.9),(-.25,.8,-.55),2.4,.34,'V',B,n=4,seed=14)
    return scale_all(SIZE['emote'],[('root',None,(0,0,0)),('body','root',(0,0,0)),('nose','body',(0,-2.7,0)),('wing.L','body',(.8,-2.6,.6)),('tip.L','wing.L',(3.2,2.0,2.5)),('fin.L','body',(.8,-2.6,-.6)),('canard.L','body',(.6,-3.2,0)),('pod.L','body',(0,2.9,0)),('noz.L','pod.L',(0,3.9,0)),('core','body',(0,.1,0))])

# ================================================================ 蚀翼：两把镰
LE=[(.8,-4.4),(2.4,-5.3),(4.6,-5.5),(7.2,-4.2),(9.6,-1.4),(11.2,2.6),(12.0,6.6),(12.3,10.4)]       # 前缘 (x,y)
TE=[(.8,2.6),(2.4,.2),(4.6,-1.5),(7.2,-.9),(9.4,1.6),(10.6,4.6),(11.2,7.6),(12.3,10.6)]          # 后缘：比前缘弯得更急 → 新月
WZ=lambda x: .34+.13*x-.019*x*x                                                                        # 翼面先微微上拱再下垂
def ewing():
    """一根细长的脊（前端是针一样的艏），脊的中段敞开成灯笼；左右两把后掠的新月镰翼；尾下一对小镰；背上歪着长出晶簇。长约 25，宽约 24.5"""
    B='body'; N='nose'; W='wing'; T='tip'
    # ---- 艏：针尖 → 颈 ----
    nose=loft([hexr(-13.2,.02,.03,.16),hexr(-10.6,.26,.34,.16),hexr(-7.4,.52,.66,.22),(hexr(-4.4,.86,.96,.28)),hexr(-2.5,1.0,1.06,.3)])
    pieces(nose,[((0,-9.4,0),(0,1,.5)),((0,-5.4,0),(0,1,-.6))],['C','A','A2'],N,'C',gap=.08)
    vein([(0,-9.0,.64),(0,-7.4,.90),(0,-6.0,1.06)],.26,.10,N,'C')                                                         # 缝眼：艏背上一道
    plate([(.50,-7.0,.30),(.92,-4.6,.44),(1.08,-3.0,.5),(.70,-3.2,1.0),(.42,-6.0,.74),(.6,-4.4,.2),(.9,-3.1,.0)],'A',N)      # 颈两侧的颊片
    plate([(0,-5.2,-.62),(.5,-3.0,-.84),(-.5,-3.0,-.84),(0,-2.2,-1.5),(0,-3.0,-.5),(0,-4.6,-1.25)],'B',N,'C')                # 颈下的龙骨
    # ---- 灯笼：脊在这里裂成六根肋 ----
    c=(0,.6,.30); core(c,(0,1,0),1.5,4.8)
    cage(c,(0,1,0),(0,0,1),2.30,6.0,[0,math.pi],.56,.42,'A',B,r0=.8,r1=.7)
    cage(c,(0,1,0),(0,0,1),2.16,5.8,[math.pi/3,math.pi*2/3],.46,.36,'B',B,r0=.8,r1=.7)
    put(lathe([(.80,0),(1.10,.06),(1.10,.38),(.80,.44)],6,(0,-2.5,.30),(0,1,0)),'A2',B,0,smooth=False)                    # 前箍：旧机体的骨色环
    # ---- 尾：收成一根，末端是喷口 ----
    tail=loft([hexr(3.3,.92,.98,.30),hexr(5.4,.70,.80,.30),hexr(7.6,.50,.56,.30),hexr(8.7,.46,.50,.30)])
    pieces(tail,[((0,5.6,0),(0,1,.5))],['B','A'],B,'C',gap=.08)
    put(lathe([(.36,0),(.56,0),(.50,.6),(.34,.6)],6,(0,8.7,.30),(0,1,0)),'A','noz',0,smooth=False); put(lathe([(0,0),(.36,0),(.32,.12),(0,.12)],6,(0,9.0,.30),(0,1,0)),'G','noz',0,smooth=False)
    # ---- 镰翼 ----
    xs=[.8,2.4,4.6,7.2,9.6,11.2,12.0,12.3]; th=[.78,.86,.74,.62,.50,.40,.26,.03]; ru=[.42,.36,.32,.32,.34,.40,.45,.5]
    st=[(x,ipl(x,LE),ipl(x,TE),WZ(x),t,u) for x,t,u in zip(xs,th,ru)]
    inner=blade(st[:4]); outer=blade(st[3:])
    pieces(inner,[((2.9,0,0),(1,.45,0)),((5.6,0,0),(1,-.5,0))],['A','A','A'],W,L,gap=.08)
    pieces(outer,[((10.3,0,0),(1,-.7,0))],['A','C'],T,L,gap=.08)
    rz=lambda x: WZ(x)+ipl(x,list(zip(xs,th)))*.5+.01; ry=lambda x: ipl(x,LE)+(ipl(x,TE)-ipl(x,LE))*ipl(x,list(zip(xs,ru)))
    vein([(x,ry(x),rz(x)) for x in (3.2,4.6,6.9)],.30,.09,W); vein([(x,ry(x),rz(x)) for x in (7.6,8.6,9.6)],.28,.08,T)
    vein([(x,ry(x),2*WZ(x)-rz(x)) for x in (3.2,4.6,6.9)],.28,.08,W,up=(0,0,-1))
    # 后缘下面压着三片小一号的副镰，像一层层长出来的
    for i,(x0,y0,ln,wd) in enumerate(((1.5,.6,6.2,1.7),(3.2,-.6,5.0,1.4),(5.2,-.9,3.9,1.1))):
        d=V((.50+.10*i,.86,0)).normalized(); v=V((d.y,-d.x,0)); M=Matrix((d,v,V((0,0,-1)))).transposed().to_4x4(); M.translation=V((x0,y0,WZ(x0)-.30))
        fs=[(0,-wd*.5,wd*.5,0,.44,.4),(ln*.35,-wd*.5,wd*.42,0,.40,.36),(ln*.75,-wd*.42,.0,0,.26,.4),(ln,-wd*.50,-wd*.46,0,.03,.5)]
        pieces(blade(fs,M),[(M@V((ln*.55,0,0)),M.to_3x3()@V((1,.4,0)))],[['B','C'],['A','C'],['B','A']][i],W,L,gap=.07,inner=None)
    # 翼根：两块压在翼面上的旧甲片（骨色）+ 一条从脊伸出来的臂
    plate([(.7,-3.9,.62),(2.5,-4.5,.92),(3.5,-3.2,.98),(2.6,-1.6,1.0),(.7,-1.2,.8),(.9,-3.4,1.12),(2.6,-3.4,1.22)],'A2',W)
    plate([(.6,-2.6,.0),(1.4,-2.9,.1),(1.9,.9,.3),(.6,1.6,.1),(1.2,-1.0,-.5),(.7,-1,1.0)],'B',W)
    # ---- 尾下一对小镰（向后下方张开）----
    a=math.radians(-34); d=V((math.cos(a),0,math.sin(a))); M=Matrix((d,V((0,1,0)),d.cross(V((0,1,0))))).transposed().to_4x4(); M.translation=V((.35,5.0,.05))
    fs=[(0,-.9,1.3,0,.50,.4),(1.6,-.9,1.1,0,.46,.36),(3.4,.4,2.0,0,.36,.36),(4.8,2.6,3.9,0,.22,.4),(5.4,5.2,5.3,0,.03,.5)]
    pieces(blade(fs,M),[(M@V((2.2,0,0)),M.to_3x3()@V((1,-.5,0)))],['B','C'],'fin',L,gap=.07)
    # ---- 晶簇：背上、左翼根，只长一边 ----
    shard((.30,2.6,1.1),(.20,.62,.76),6.4,.62,'C',B,n=5,seed=21); shard((-.45,1.4,1.2),(-.30,.40,.86),4.0,.50,'V',B,n=5,seed=22); shard((.1,4.2,.9),(.05,.86,.5),4.4,.44,'C',B,n=4,seed=23)
    shard((-.2,-.4,1.3),(-.1,.2,1),2.4,.40,'V',B,n=4,seed=24); shard((.6,3.6,.8),(.6,.6,.5),2.8,.36,'V',B,n=4,seed=25)
    shard((2.6,-.6,.9),(.35,.75,.55),4.2,.48,'C',W,n=5,seed=26); shard((3.6,-1.3,.9),(.5,.6,.62),2.6,.36,'V',W,n=4,seed=27); shard((1.8,.2,.8),(.1,.8,.6),2.4,.34,'V',W,n=4,seed=28)
    return scale_all(SIZE['ewing'],[('root',None,(0,0,0)),('body','root',(0,0,0)),('nose','body',(0,-2.5,.3)),('wing.L','body',(.8,-1.0,.4)),('tip.L','wing.L',(7.2,-2.6,.3)),('fin.L','body',(.35,5.0,.05)),('canard.L','body',(.9,-4.0,.4)),('pod.L','body',(0,3.3,.3)),('noz.L','pod.L',(0,8.7,.3)),('core','body',c)])

# ---------- 附加信息（写进 json 的 ext，three 轴向：x 左 / y 上 / z 前）----------
Q=(0,0,-1)
EXT=dict(
 emote=dict(muzzle=(0,0,7.9),noz=[['noz',(0,0,-4.3),Q,.44,4]],size=dict(len=13.6,span=13.2,h=7.2,front=7.9,back=5.7)),
 ewing=dict(muzzle=(0,.16,13.2),noz=[['noz',(0,.3,-9.3),Q,.36,7]],size=dict(len=23.8,span=24.6,h=9.1,front=13.2,back=10.6)))
PAINT=dict(emote=dict(A=0x17181d,A2=0x8f897c,B=0x0b0b0e,C=0x7a1d12,G=0xff6a1e),         # 黑曜 / 骨灰 / 深底 / 石榴红晶 / 琥珀光
           ewing=dict(A=0x14151b,A2=0x9a9486,B=0x0a0a0d,C=0x86200f,G=0xff4a1c),
           ewingC=dict(A=0xb4bcc2,A2=0xe6e2d6,B=0x2a3038,C=0x6fb6cc,G=0x8fe8ff))         # 信使：霜白外壳、冰蓝晶、冷光

if __name__=='__main__':
    import sys, json, os
    cmd,n=sys.argv[1:3]
    if cmd=='pack':
        from PIL import Image
        p='out/'+n; j=json.load(open(p+'.json')); k=SIZE[n]; e=json.loads(json.dumps(EXT[n])); e['muzzle']=[x*k for x in e['muzzle']]
        for z in e['noz']: z[1]=[x*k for x in z[1]]; z[3]*=k; z[4]*=k
        e['size']={a:round(b*k,2) for a,b in e['size'].items()}; j['ext']=e; json.dump(j,open(p+'.json','w'),separators=(',',':'))
        Image.open(p+'_mask.png').convert('RGB').save(p+'_mask.webp',quality=int(sys.argv[3]),method=6); print(n,{x:os.path.getsize(p+x) for x in ('.bin','.json','_mask.webp')})
