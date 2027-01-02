"""体积雕刻：形体用距离场拼（圆锥、凸包、弯角、筋腱），转网格后减面；裂纹、筋丝、板缝、磨损直接从同一个场算进贴图。
坐标就是游戏里的：x 机体左，y 上，z 前。side='L' 的零件在游戏里镜像出右边。"""
import numpy as np, numba as nb, math, sys, os, json, time
from scipy.spatial import ConvexHull
F=np.float32
@nb.njit(cache=True,fastmath=True)
def _h(i,j,k):
    n=(i*73856093)^(j*19349663)^(k*83492791); n=(n^(n>>13))*1274126177; n=n&0x7fffffff; n=((n^(n>>15))*1103515245+12345)&0x7fffffff
    return ((n>>7)&0xffff)/65535.0
@nb.njit(cache=True,fastmath=True)
def noise(P,s,o):
    """值噪声 0..1"""
    R=np.empty(len(P),np.float32)
    for q in range(len(P)):
        x=P[q,0]*s+o; y=P[q,1]*s+o*1.7; z=P[q,2]*s-o*.6; i=math.floor(x); j=math.floor(y); k=math.floor(z); u=x-i; v=y-j; w=z-k; u=u*u*(3-2*u); v=v*v*(3-2*v); w=w*w*(3-2*w); r=0.
        for a in range(2):
            for b in range(2):
                for c in range(2): r+=_h(i+a,j+b,k+c)*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)
        R[q]=r
    return R
def fbm(P,s,o,n=4):
    r=0; a=.5; t=0
    for i in range(n): r=r+a*noise(P,s*2**i,o+i*7.3); t+=a; a*=.5
    return r/t
@nb.njit(cache=True,fastmath=True)
def voro(P,s,o):
    """到格子边界的真实距离（以格为单位）和格子编号"""
    E=np.empty(len(P),np.float32); I=np.empty(len(P),np.float32)
    for q in range(len(P)):
        x=P[q,0]*s+o; y=P[q,1]*s+o*1.3; z=P[q,2]*s-o; i=math.floor(x); j=math.floor(y); k=math.floor(z); m=1e9; bx=by=bz=0.; bi=0.
        for a in range(-1,2):
            for b in range(-1,2):
                for c in range(-1,2):
                    g=_h(i+a,j+b,k+c); X=i+a+g-x; Y=j+b+_h(i+a+31,j+b,k+c)-y; Z=k+c+_h(i+a,j+b+57,k+c)-z; d=X*X+Y*Y+Z*Z
                    if d<m: m=d; bx=X; by=Y; bz=Z; bi=g
        e=1e9
        for a in range(-2,3):
            for b in range(-2,3):
                for c in range(-2,3):
                    X=i+a+_h(i+a,j+b,k+c)-x; Y=j+b+_h(i+a+31,j+b,k+c)-y; Z=k+c+_h(i+a,j+b+57,k+c)-z; dx=X-bx; dy=Y-by; dz=Z-bz; l=dx*dx+dy*dy+dz*dz
                    if l>1e-6:
                        d=((X+bx)*dx+(Y+by)*dy+(Z+bz)*dz)*.5/math.sqrt(l)
                        if d<e: e=d
        E[q]=e; I[q]=bi
    return E,I
@nb.njit(cache=True,fastmath=True)
def _chain(P,A,R):
    O=np.empty(len(P),np.float32)
    for q in range(len(P)):
        m=1e9
        for i in range(len(A)-1):
            bx=A[i+1,0]-A[i,0]; by=A[i+1,1]-A[i,1]; bz=A[i+1,2]-A[i,2]; px=P[q,0]-A[i,0]; py=P[q,1]-A[i,1]; pz=P[q,2]-A[i,2]; l=bx*bx+by*by+bz*bz+1e-9; t=min(1.,max(0.,(px*bx+py*by+pz*bz)/l))
            d=math.sqrt((px-bx*t)**2+(py-by*t)**2+(pz-bz*t)**2)-(R[i]+(R[i+1]-R[i])*t)
            if d<m: m=d
        O[q]=m
    return O
@nb.njit(cache=True,fastmath=True)
def _hull(P,E,k):
    O=np.empty(len(P),np.float32)
    for q in range(len(P)):
        m=-1e9
        for i in range(len(E)):
            d=E[i,0]*P[q,0]+E[i,1]*P[q,1]+E[i,2]*P[q,2]+E[i,3]
            if d>m: m=d
        s=0.
        for i in range(len(E)):
            d=E[i,0]*P[q,0]+E[i,1]*P[q,1]+E[i,2]*P[q,2]+E[i,3]; s+=math.exp((d-m)/k) if d-m>-9*k else 0.
        O[q]=m+k*math.log(s)
    return O
# ———————— 形体 ————————
class Sh:
    def __init__(s,f,lo,hi): s.f=f; s.lo=np.array(lo,float); s.hi=np.array(hi,float)
    def __call__(s,P): return s.f(P)
    def __or__(s,o): return U([s,o])
    def __sub__(s,o): return Sh(lambda P: np.maximum(s(P),-o(P)),s.lo,s.hi)
    def __and__(s,o): return Sh(lambda P: np.maximum(s(P),o(P)),np.maximum(s.lo,o.lo),np.minimum(s.hi,o.hi))
def cap(a,b,ra,rb=None): return chain([a,b],[ra,ra if rb is None else rb])
def chain(p,r):
    p=np.array(p,F); r=np.array(r,F); return Sh(lambda P: _chain(P,p,r),(p-r[:,None]).min(0),(p+r[:,None]).max(0))
def bez(ps,n=9):
    ps=[np.array(p,float) for p in ps]; o=[]
    for t in np.linspace(0,1,n):
        q=ps
        while len(q)>1: q=[q[i]*(1-t)+q[i+1]*t for i in range(len(q)-1)]
        o.append(q[0])
    return np.array(o)
def horn(ps,r,tip=.03,pw=1.,n=9): t=np.linspace(0,1,n); return chain(bez(ps,n),tip+(r-tip)*(1-t)**pw)
def hull(p,k=.05):
    p=np.array(p,float); E=ConvexHull(p,qhull_options='QJ').equations; E=np.unique(np.round(E,3),axis=0).astype(F); return Sh(lambda P: _hull(P,E,k),p.min(0),p.max(0))
def ell(c,r,R=None):
    c=np.array(c,F); r=np.array(r,F); m=max(r)
    def f(P):
        q=P-c
        if R is not None: q=q@np.array(R,F)
        a=np.linalg.norm(q/r,axis=1); b=np.linalg.norm(q/(r*r),axis=1)+1e-6; return a*(a-1)/b
    return Sh(f,c-(r if R is None else m),c+(r if R is None else m))
def box(c,h,R=None,k=.05):
    P=np.array([[x,y,z] for x in (-1,1) for y in (-1,1) for z in (-1,1)])*np.array(h)
    if R is not None: P=P@np.array(R).T
    return hull(P+np.array(c),k)
def cyl(a,b,ra,rb=None,n=16,k=.03):
    a=np.array(a,float); b=np.array(b,float); rb=ra if rb is None else rb; d=(b-a)/np.linalg.norm(b-a); u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u)
    return hull([c+(u*math.cos(t)+v*math.sin(t))*r for c,r in ((a,ra),(b,rb)) for t in np.arange(n)*math.tau/n],k)
def tor(c,ax,R,r):
    c=np.array(c,F); ax=np.array(ax,F); ax=ax/np.linalg.norm(ax)
    def f(P): q=P-c; h=q@ax; w=np.linalg.norm(q-h[:,None]*ax,axis=1)-R; return np.sqrt(w*w+h*h)-r
    return Sh(f,c-R-r,c+R+r)
def U(L,k=0):
    L=list(L)
    def f(P):
        d=L[0](P)
        for s in L[1:]:
            e=s(P)
            if k: h=np.clip(.5+.5*(e-d)/k,0,1); d=e+(d-e)*h-k*h*(1-h)
            else: d=np.minimum(d,e)
        return d
    return Sh(f,np.min([s.lo for s in L],0),np.max([s.hi for s in L],0))
def sym(s):
    def f(P): Q=P.copy(); Q[:,0]=np.abs(Q[:,0]); return s(Q)
    m=max(abs(s.lo[0]),abs(s.hi[0])); return Sh(f,[-m,*s.lo[1:]],[m,*s.hi[1:]])
def rot(ax,a):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mixc=lambda a,b,t: a+(b-a)*t[:,None]
C=lambda *c: np.array(c,F)
# ———————— 材质：disp 往里凹多少；paint 出颜色、粗糙、发光 ————————
class Mat:
    warp=.0
    def geo(s,P): return 0
class Cara(Mat):
    """龟裂甲壳：大裂缝切块、小裂纹、坑洼；热的地方裂缝里透光"""
    def __init__(s,cell=1.1,hot=0.,src=(),lo=(.022,.019,.019),hi=(.115,.098,.088),edge=(.36,.31,.275),seed=1.,rough=.02,warp=.16,groove=.075,step=.16): s.__dict__.update(step=step,cell=cell,hot=hot,src=src,lo=C(*lo),hi=C(*hi),edge=C(*edge),seed=seed,ro=rough,warp=warp,g=groove)
    def geo(s,P):
        d=s.warp*(noise(P,.9,s.seed)-.5)*1.6+s.warp*.6*(noise(P,2.1,s.seed+4)-.5)
        if s.step: c=s.cell*1.25; q=P+(np.stack([noise(P,1.2/c,s.seed+60+i*9) for i in range(3)],1)-.5)*c*.4; e,i=voro(q,1/c,s.seed+50); d=d+(i-.6)*s.step*min(1,c)-.10*s.step*sm(.05,.3,e)
        return d
    def cr(s,P):
        c=s.cell; q=P+(np.stack([noise(P,1.6/c,s.seed+i*9) for i in range(3)],1)-.5)*c*.55; e,i=voro(q,1/c,s.seed); e2,_=voro(q,2.9/c,s.seed+3); m=sm(.28,.5,noise(P,.8/c,s.seed+20)); m2=sm(.45,.62,noise(P,1.1/c,s.seed+30))
        return e*c,i,e2*c/2.9,m,m2
    def disp(s,P,A=None):
        e,i,e2,m,m2=s.cr(P); w=.045+.035*m; d=s.g*(.25+.75*m)*np.exp(-(e/w)**2)+.024*m2*np.exp(-(e2/.022)**2)+(i-.5)*.05+s.ro*(1-2*np.abs(fbm(P,3.2,s.seed+2,4)-.5)*2)
        pit=noise(P,5.5,s.seed+8); return d+.03*sm(.80,.95,pit)
    def paint(s,P,cv,A=None):
        e,i,e2,m,m2=s.cr(P); n=fbm(P,1.3,s.seed+5); n2=fbm(P,6,s.seed+6,3); col=mixc(s.lo,s.hi,np.clip(n*1.5-.4+(i-.5)*.35+(n2-.5)*.5,0,1)); col=mixc(col,C(.13,.055,.03),.55*sm(.55,.8,noise(P,1.9,s.seed+11))[:]); col=mixc(col,s.edge,np.clip(cv,0,1)*(.35+.65*n2))
        h=np.full(len(P),s.hot-.55,F)
        for c,r,k in s.src: h=np.maximum(h,k*(1-np.linalg.norm(P-C(*c),axis=1)/r))
        h=sm(.0,.5,h+(noise(P,.55/s.cell,s.seed+40)-.5)*.9); k1=np.exp(-(e/(.020+.030*h))**2)*(.3+.7*m); em=h*np.maximum(k1,.5*m2*h*np.exp(-(e2/.016)**2)); hal=h*np.exp(-(e/.16)**2)
        col=mixc(col,C(.16,.03,.012),.55*hal); col=col*(1-.75*np.exp(-(e/.05)**2)*(1-h))[:,None]
        return col,np.clip(.62+.25*(n2-.5)-.22*np.clip(cv,0,1),.3,.95),em+.05*hal*h
class Sinew(Mat):
    """筋腱：顺着轴向的一股股纤维"""
    def __init__(s,a,b,f=3.2,dep=.085,hot=.35,seed=1.,lo=(.018,.010,.010),hi=(.12,.048,.036),tw=.35): a=np.array(a,float);b=np.array(b,float);d=(b-a)/np.linalg.norm(b-a);u=np.cross(d,[0,0,1] if abs(d[2])<.9 else [1,0,0]);u/=np.linalg.norm(u); s.M=np.stack([u,np.cross(d,u),d],1).astype(F); s.__dict__.update(a=a.astype(F),f=f,dep=dep,hot=hot,seed=seed,lo=C(*lo),hi=C(*hi),tw=tw)
    def st(s,P): q=(P-s.a)@s.M; t=q[:,2]*s.tw; c,n=np.cos(t),np.sin(t); q=np.stack([q[:,0]*c-q[:,1]*n,q[:,0]*n+q[:,1]*c,q[:,2]*.10],1); return 1-np.abs(noise(q,s.f,s.seed)-.5)*2, noise(q,s.f*2.6,s.seed+3)
    def disp(s,P,A=None): a,b=s.st(P); return s.dep*(1-a**1.5)*1.5+s.dep*.35*b
    def paint(s,P,cv,A=None): a,b=s.st(P); g=sm(.5,.05,a); return mixc(s.lo,s.hi,np.clip(a**2.2*.9+(b-.5)*.5,0,1)),np.clip(.78-.25*a*b,.3,.9),s.hot*g*sm(.45,.75,noise(P,.7,s.seed+9))
class Horn(Mat):
    def __init__(s,lo=(.03,.024,.022),hi=(.27,.215,.18),seed=1.): s.lo=C(*lo); s.hi=C(*hi); s.seed=seed
    def disp(s,P,A=None): return .035*np.abs(fbm(P,2.6,s.seed,3)-.5)*2+.012*noise(P,11,s.seed)
    def paint(s,P,cv,A=None): n=fbm(P,2.2,s.seed+3); return mixc(s.lo,s.hi,np.clip(cv*.8+(n-.45)*.9,0,1)),np.clip(.5-.15*cv+.2*(n-.5),.25,.9),np.zeros(len(P),F)
class Glow(Mat):
    def __init__(s,k=1.): s.k=k
    def disp(s,P,A=None): return np.zeros(len(P),F)
    def paint(s,P,cv,A=None): return np.full((len(P),3),.05,F),np.full(len(P),.4,F),np.full(len(P),s.k,F)
class Plate(Mat):
    """硬表面装甲：板缝、铆钉、嵌板、边缘露底。cuts=[(点,法线)] 明确的缝；cell>0 再自动分板"""
    def __init__(s,col,cell=1.5,cuts=(),wear=.5,rust=0.,seed=1.,col2=None,k2=0.,rough=.5,bolts=1,grime=.4,R=None,stripe=(),decal=()): s.__dict__.update(decal=decal,col=C(*col),cell=cell,cuts=[(C(*p),C(*(np.array(n)/np.linalg.norm(n)))) for p,n in cuts],wear=wear,rust=rust,seed=seed,col2=None if col2 is None else C(*col2),k2=k2,r=rough,bolts=bolts,grime=grime,R=None if R is None else np.array(R,F),stripe=stripe)
    sw=.022; sd=.05; sk=.8
    def seam(s,P):
        e=np.full(len(P),9.,F); b=np.full(len(P),.5,F); bd=np.full(len(P),9.,F)
        for p,n in s.cuts: e=np.minimum(e,np.abs((P-p)@n))
        if s.cell:
            q=P if s.R is None else P@s.R; c=s.cell; q=q/np.array([c,c*.8,c*1.15],F)+s.seed*.37; row=np.floor(q[:,1]); q=q+np.stack([_hv(row,s.seed),0*row,_hv(row,s.seed+5)],1); i=np.floor(q); f=q-i; g=np.minimum(f,1-f)*np.array([c,c*.8,c*1.15],F); b=_hv(i[:,0]*3.1+i[:,1]*7.7+i[:,2]*13.3,s.seed); b2=_hv(i[:,0]*5.1+i[:,1]*2.7+i[:,2]*3.3,s.seed+2)
            e=np.minimum(e,np.where(b2>.28,g[:,1],9)); e=np.minimum(e,np.where(b2<.75,g[:,0],9)); e=np.minimum(e,np.where((b2>.15),g[:,2],9))
            bd=np.sort(np.abs(g-.17),1); bd=np.sqrt(bd[:,0]**2+bd[:,1]**2)
        return e,b,bd
    def disp(s,P,A=None):
        e,b,bd=s.seam(P); d=s.sd*np.exp(-(e/s.sw)**2)+.022*(b>.62)*sm(.07,.10,e)*(b<.86)+.006*fbm(P,4,s.seed,3)
        if s.bolts: d=d-.02*sm(.055,.035,bd)*(b>.4)
        return d
    def paint(s,P,cv,A=None):
        e,b,bd=s.seam(P); n=fbm(P,1.1,s.seed+3); n2=fbm(P,5.5,s.seed+4,3); col=np.tile(s.col,(len(P),1))
        if s.col2 is not None: col=np.where((b<s.k2)[:,None],s.col2,col)
        for p,nn,w,c in s.stripe: col=np.where((np.abs((P-C(*p))@C(*(np.array(nn)/np.linalg.norm(nn))))<w)[:,None],C(*c),col)
        col=col*(.82+.36*n+.10*(b-.5))[:,None]; w=np.clip(sm(.10,.55,cv*(.5+n2))*s.wear*1.5,0,1); col=mixc(col,C(.30,.30,.31),w); ru=s.rust*sm(.50,.72,n*.6+n2*.4+.25*np.exp(-(e/.12)**2)+.12*np.clip(cv,0,1)); col=mixc(col,mixc(C(.10,.035,.015),C(.26,.105,.035),n2),np.clip(ru,0,1))
        for ce,u,v,w_,h_,im,cc in s.decal:
            q=P-C(*ce); u=C(*u); v=C(*v); x=(q@u)/w_+.5; y=.5-(q@v)/h_; o=(x>0)&(x<.999)&(y>0)&(y<.999)&(np.abs(q@np.cross(u,v))<.5); al=np.zeros(len(P),F); al[o]=im[(y[o]*im.shape[0]).astype(int),(x[o]*im.shape[1]).astype(int)]; col=mixc(col,C(*cc),al*np.clip(1.25-ru-.5*(n2>.62),0,1))
        dk=np.exp(-(e/(s.sw*1.273))**2); col=col*(1-s.sk*dk)[:,None]*(1-s.grime*.55*np.exp(-(e/.20)**2)*n2*1.4)[:,None]; em=np.zeros(len(P),F)
        return col,np.clip(s.r+.25*(n2-.5)+.25*ru-.12*w,.2,.95),em
def _hv(x,s): v=np.sin(x*12.9898+s*78.233)*43758.5453; return (v-np.floor(v)).astype(F)
# ———————— 零件 ————————
class Part:
    def __init__(s,bone,side,layers,h=.075,w=1.,ax=None): s.bone=bone; s.side=side; s.L=[(l if isinstance(l,tuple) else (l,DEF)) for l in layers]; s.h=h; s.w=w; s.ax=ax; s.lo=np.min([a.lo for a,_ in s.L],0)-.3; s.hi=np.max([a.hi for a,_ in s.L],0)+.3
    def base(s,P): return np.stack([a(P)+m.geo(P) for a,m in s.L],1)
    def D(s,P):
        V=s.base(P); i=V.argmin(1); d=V.min(1)
        for k,(a,m) in enumerate(s.L):
            q=V[:,k]<d+.2
            if q.any(): t=np.full(len(P),9.,F); t[q]=V[q,k]+m.disp(P[q]); V[:,k]=t
        return V
DEF=Cara()
class Mem(Mat):
    """翼膜：暗红半透的皮，血管一样的光脉从肘节散开"""
    def __init__(s,o,R=11.,seed=1.): s.o=C(*o); s.R=R; s.seed=seed
    def pol(s,P): q=P-s.o; r=np.sqrt(q[:,0]**2+q[:,1]**2)+1e-4; return r,np.arctan2(q[:,1],q[:,0])
    def disp(s,P,A=None): r,a=s.pol(P); Q=np.stack([a*7,np.log(r+.6)*1.6,0*a],1).astype(F); return .05*np.abs(noise(Q,1.,s.seed)-.5)*2+.02*fbm(P,2,s.seed,3)
    def paint(s,P,cv,A=None):
        r,a=s.pol(P); Q=np.stack([a*7,np.log(r+.6)*1.6,0*a],1).astype(F); W=Q+(np.stack([noise(P,1.1,s.seed+3),noise(P,1.1,s.seed+5),0*a],1)-.5)*.9; v=np.abs(noise(W,1.,s.seed)-.5)*2; v2=np.abs(noise(W,2.6,s.seed+7)-.5)*2; n=fbm(P,1.2,s.seed+2); f=np.clip(1-r/s.R,0,1)
        em=f**1.1*(np.exp(-(v/.05)**2)+.45*np.exp(-(v2/.05)**2))+.30*f**2.6; return mixc(C(.020,.010,.012),C(.13,.022,.02),np.clip(f*1.1+(n-.5)*.7,0,1)),np.full(len(P),.55,F),np.clip(em,0,1)
def fan(o,a,b,z=0.,dip=.34,th=.055,seed=1.,tear=.70,curl=.012):
    """两根翼指之间的一片膜：a、b 是翼指尖（xy），后缘内收，边上有破洞"""
    o=np.array(o,float); A=np.array(a,float)-o[:2]; B=np.array(b,float)-o[:2]; ta=math.atan2(A[1],A[0]); tb=math.atan2(B[1],B[0]); la=np.hypot(*A); lb=np.hypot(*B)
    def f(P):
        q=P-o.astype(F); r=np.sqrt(q[:,0]**2+q[:,1]**2)+1e-5; t=np.arctan2(q[:,1],q[:,0]); t=np.where(t<tb-1.5,t+math.tau,t); u=(t-tb)/(ta-tb); uc=np.clip(u,0,1); L=(lb+(la-lb)*uc)*(1-dip*np.maximum(0,np.sin(math.pi*uc))**.8); d=np.maximum((r-L)*.75,np.maximum(-u,u-1)*(ta-tb)*r)
        n=noise(P*C(1,1,0),.95,seed); d=np.maximum(d,(n-tear-.55*(1-np.clip(r/(L+.01),0,1)))*1.4); zz=o[2]+z-curl*r*r*.5
        return np.maximum(d,np.abs(P[:,2]-zz)-th).astype(F)
    p=np.array([o[:2],o[:2]+A,o[:2]+B]); m=max(la,lb); return Sh(f,[*p.min(0),o[2]+z-curl*m*m*.5-.1],[*p.max(0),o[2]+z+.1])
def shards(L,n=1,seed=1,s=1.,k=.03):
    """一片片翘起的碎甲：L = [(根, 方向, 朝外的法线, 长, 宽)]"""
    R=np.random.RandomState(seed); o=[]
    for p,d,nn,l,w in L:
        p=np.array(p,float); d=np.array(d,float); d/=np.linalg.norm(d); nn=np.array(nn,float); nn-=d*nn.dot(d); nn/=np.linalg.norm(nn); e=np.cross(nn,d); j=lambda a:(R.rand()-.5)*a
        at=lambda a,b,c: p+d*a*l+e*b*w+nn*c*w; o.append(hull([at(0,-.5,-.25),at(0,.5,-.25),at(.05,j(.3),.32),at(.45,-.62+j(.2),-.1),at(.4,.6+j(.2),-.1),at(.55,j(.3),.30),at(1,j(.5),.12),at(.75,.35+j(.2),0)],k))
    return U(o)
def march(p):
    from skimage.measure import marching_cubes
    h=np.array([p.h]*3) if np.isscalar(p.h) else np.array(p.h); n=np.ceil((p.hi-p.lo)/h).astype(int)+1; ax=[p.lo[i]+np.arange(n[i])*h[i] for i in range(3)]; G=np.empty(n,F)
    for i in range(0,n[0],24):
        X=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1).reshape(-1,3).astype(F); G[i:i+24]=p.base(X).min(1).reshape(-1,n[1],n[2])
    v,f,_,_=marching_cubes(G,0,spacing=tuple(h)); return (v+p.lo).astype(F),f.copy(),G,h

def text(t,font,size=120,ratio=None):
    from PIL import Image,ImageDraw,ImageFont
    f=ImageFont.truetype(font,size); b=f.getbbox(t); im=Image.new('L',(b[2]-b[0]+16,b[3]-b[1]+16)); ImageDraw.Draw(im).text((8-b[0],8-b[1]),t,font=f,fill=255); return np.asarray(im,F)/255
