"""蚀影一族的硬表面写法：黑钢甲片、深红副甲、刀刃一样的角、分节的液压管；红光只从拼缝和核心透出来"""
import sculpt, bio, armor, hero, crisp
from crisp import *
from crisp import _hv
_H0=hero._h0
def hull(p,k=.03): return _H0(p,.008)
@nb.njit(cache=True,fastmath=True)
def _blade(P,A,Uu,R,fl):
    """沿曲线走的菱形刃：每点到曲线最近处，按当地的宽、窄两个方向量"""
    O=np.empty(len(P),np.float32); ia=1/1.12; ib=1/fl; nn=1/math.sqrt(ia*ia+ib*ib)
    for q in range(len(P)):
        m=1e9
        for i in range(len(A)-1):
            bx=A[i+1,0]-A[i,0]; by=A[i+1,1]-A[i,1]; bz=A[i+1,2]-A[i,2]; l=math.sqrt(bx*bx+by*by+bz*bz)+1e-9; bx/=l; by/=l; bz/=l
            px=P[q,0]-A[i,0]; py=P[q,1]-A[i,1]; pz=P[q,2]-A[i,2]; s=px*bx+py*by+pz*bz; t=min(1.,max(0.,s/l)); ax=abs(s-t*l); r=R[i]+(R[i+1]-R[i])*t
            ux=Uu[i,0]+(Uu[i+1,0]-Uu[i,0])*t; uy=Uu[i,1]+(Uu[i+1,1]-Uu[i,1])*t; uz=Uu[i,2]+(Uu[i+1,2]-Uu[i,2])*t; k=ux*bx+uy*by+uz*bz; ux-=k*bx; uy-=k*by; uz-=k*bz; n=math.sqrt(ux*ux+uy*uy+uz*uz)+1e-9; ux/=n; uy/=n; uz/=n
            du=px*ux+py*uy+pz*uz; dv=px*(by*uz-bz*uy)+py*(bz*ux-bx*uz)+pz*(bx*uy-by*ux); d=(abs(du)*ia+abs(dv)*ib-r)*nn
            if ax>1e-6: d=math.sqrt(max(d,0.)**2+ax*ax) if d>0 else max(d,ax)
            if d<m: m=d
        O[q]=m
    return O
def horn(ps,r,tip=.03,pw=1.,n=9,fl=.58):
    """有棱的弯刃：根粗、收成尖，截面菱形，刃面连续"""
    q=bez(ps,10); d=np.gradient(q,axis=0); a=np.array(ps[0],float); b=np.array(ps[-1],float); mid=np.array(ps[len(ps)//2],float); up=(a+b)/2-mid
    if np.linalg.norm(up)<.05*np.linalg.norm(b-a): up=np.array([0,0,1.]) if abs(d[0][2])<abs(d[0][0])+abs(d[0][1]) else np.array([0,1.,0])
    u=np.tile(up/np.linalg.norm(up),(len(q),1)); t=np.linspace(0,1,len(q)); R=(.06+(r*1.18-.06)*(1-t)**max(.75,pw)); A=q.astype(F); u=u.astype(F); R=R.astype(F); return Sh(lambda P: _blade(P,A,u,R,fl),(q-R[:,None]*1.2).min(0),(q+R[:,None]*1.2).max(0))
def shards(L,n=1,seed=1,s=1.,k=.03):
    """一片片叠着翘起的箭形甲：左右对称、中脊一条棱，不再是碎石"""
    o=[]
    for p,d,nn,l,w in L:
        p=np.array(p,float); d=np.array(d,float); d/=np.linalg.norm(d); nn=np.array(nn,float); nn-=d*nn.dot(d); nn/=np.linalg.norm(nn); e=np.cross(nn,d); at=lambda a,b,c: p+d*a*l+e*b*w+nn*c*w
        o.append(hull([at(0,-.46,-.22),at(0,.46,-.22),at(0,-.30,.16),at(0,.30,.16),at(.42,-.60,-.08),at(.42,.60,-.08),at(.42,-.44,.12),at(.42,.44,.12),at(.10,0,.27),at(.46,0,.27),at(1,0,.02)]))
    return U(o)
for M_ in (sculpt,bio,armor): M_.hull=hull; M_.horn=horn; M_.shards=shards
INK=(.021,.023,.030); CRI=(.100,.0125,.0105); STL=(.060,.064,.075); IRN=(.020,.021,.024)
class DK(CP):
    """黑钢甲：hot 整体热度，src 热源 [(点,半径,强度)]，热的地方拼缝发红光"""
    hot=0; src=(); sw=.022; sd=.0055; sk=.93
    def disp(s,P,A=None): e,b,bd=s.seam(P); return s.sd*np.exp(-(e/s.sw)**2)
    def heat(s,P):
        h=np.full(len(P),s.hot,F)
        for c,r,k in s.src: h=np.maximum(h,k*np.clip(1.25-np.linalg.norm(P-C(*c),axis=1)/r,0,1))
        return h
    def paint(s,P,cv,A=None):
        cv=np.clip((cv-.42)/.58,0,1); col,r,em=CP.paint(s,P,cv,A); e,b,bd=s.seam(P); h=s.heat(P); ln=sm(.30,.62,cv)*(.62+.38*noise(P,1.6,s.seed+51)); col=mixc(col,s.edge,.62*ln); r=np.clip(r-.08*ln,.12,.95); g=(h>.05)*sm(.50,.30,noise(P,.75,s.seed+41)-h*.35)*np.clip(h*1.6,0,1)
        em=g*np.exp(-(e/.017)**2); hal=g*np.exp(-(e/.10)**2); col=mixc(col,C(.14,.016,.010),.5*hal); return col,r,np.clip(em,0,1)
def dk(col,s,cell,edge,**k):
    hot=k.pop('hot',0); src=k.pop('src',()); rim=k.pop('rim',.085); m=DK(col,cell,seed=s,**{'wear':0,'rust':0,'rough':.47,'grime':.35,'bolts':0,**k}); m.edge=C(*edge); m.rim=rim; m.hot=hot; m.src=src; return m
def BK(s,hot=.15,cell=1.1,src=(),**k):
    """主甲。原来的 warp/step 这些毛糙参数一律不要"""
    return dk(INK,s,max(.85,cell*1.35),(.40,.41,.46),col2=CRI,k2=.15,hot=max(0,hot-.12)*1.6,src=src)
def RC(s,hot=.1,cell=1.2,src=(),**k): return dk(CRI,s,cell,(.62,.20,.15),col2=INK,k2=.14,hot=hot,src=src,rough=.40)
def GM(s=4.,**k): return mk(IRN,s,.7,edge=(.27,.28,.31),**{'rough':.52,'grime':.25,'rim':.05,'wear':.7})
class Edge(DK):
    """角和爪：抛光黑钢，刃口亮，根部暗红"""
    def disp(s,P,A=None): return np.zeros(len(P),F)
    def paint(s,P,cv,A=None): n=fbm(P,2.,s.seed,3); n2=noise(P*C(2.,.5,2.),3.,s.seed+5); return np.tile(s.col,(len(P),1))*(.75+.5*n)[:,None],np.clip(.34+.16*(n2-.4),.24,.6),np.zeros(len(P),F)
def Horn(seed=1.,**k): return Edge((.030,.032,.039),0,seed=seed,wear=0,rust=0,rough=.24,grime=.1,bolts=0)
class Sinew(Mat):
    """液压软管：沿轴一圈圈的节，隔几节一圈箍"""
    def __init__(s,a,b,f=3.2,dep=.085,hot=.35,seed=1.,**k): a=np.array(a,float); b=np.array(b,float); s.a=a.astype(F); s.d=((b-a)/np.linalg.norm(b-a)).astype(F); s.p=max(.13,min(.24,.62/f)); s.hot=hot; s.seed=seed
    def st(s,P): t=(P-s.a)@s.d/s.p; i=np.floor(t); f=t-i; return np.abs(f-.5)*2,np.mod(i,6)<1
    def disp(s,P,A=None): x,c=s.st(P); return np.where(c,.0,.036*sm(.45,1.,x)+.008)
    def paint(s,P,cv,A=None):
        x,c=s.st(P); n=fbm(P,2.2,s.seed,3); g=sm(.55,1.,x); col=mixc(C(.026,.027,.031),C(.006,.006,.007),g*~c); col=np.where(c[:,None],C(.075,.078,.088),col); col=col*(.8+.4*n)[:,None]; col=mixc(col,C(.20,.21,.24),np.clip((cv-.3)*1.2,0,1)*.3)
        em=(~c)*np.exp(-((1-x)/.10)**2)*sm(.62,.80,noise(P,.8,s.seed+9))*s.hot*.9; return col,np.where(c,.32,.52)+.1*(n-.5),np.clip(em,0,1)
SH=BK
def SW(a,b,**k): return Sinew(a,b,**k)
def seg(a,b,L,k=.05): return bio.seg(a,b,L)
def claws(*a,**k): return bio.claws(*a,**k)
class Mem(Mat):
    """翼面：一块块拼起来的深红薄板，从翼肩放射出去的亮线"""
    def __init__(s,o,R=11.,seed=1.): s.o=C(*o); s.R=R; s.seed=seed
    def pol(s,P):
        q=P-s.o; r=np.sqrt(q[:,0]**2+q[:,1]**2)+1e-4; a=np.arctan2(q[:,1],q[:,0]); A=a/.155+s.seed*.37; i=np.floor(A); fa=A-i; da=np.minimum(fa,1-fa)*.155*r; rr_=r/1.9+_hv(i,s.seed)*.9+np.abs(fa-.5)*.5; j=np.floor(rr_); fr=rr_-j; dr=np.minimum(fr,1-fr)*1.9; return r,da,dr,_hv(i*3.3+j*7.1,s.seed)
    def disp(s,P,A=None): r,da,dr,b=s.pol(P); e=np.minimum(da,dr); return .030*np.exp(-(e/.022)**2)+.012*(b>.6)
    def paint(s,P,cv,A=None):
        r,da,dr,b=s.pol(P); f=np.clip(1-r/s.R,0,1); n=fbm(P,1.4,s.seed+2,3); col=mixc(C(.020,.0045,.005),C(.085,.0080,.0065),np.clip(f*.9+(b-.5)*.55,0,1))*(.85+.3*n)[:,None]; e=np.minimum(da,dr); col=col*(1-.85*np.exp(-(e/.030)**2))[:,None]
        em=np.exp(-(da/.022)**2)*np.clip(f*1.25-.10,0,1)+.55*np.exp(-(dr/.020)**2)*(b>.72)*np.clip(f*1.3-.2,0,1)+.22*f**3; return col,np.full(len(P),.34,F)+.1*(b-.5),np.clip(em,0,1)
def fan(o,a,b,z=0.,dip=.34,th=.055,seed=1.,tear=.70,curl=.012):
    """翼指之间的一片：后缘是两段折线，不再是撕破的布"""
    o=np.array(o,float); A=np.array(a,float)-o[:2]; B=np.array(b,float)-o[:2]; ta=math.atan2(A[1],A[0]); tb=math.atan2(B[1],B[0]); la=np.hypot(*A); lb=np.hypot(*B)
    def f(P):
        q=P-o.astype(F); r=np.sqrt(q[:,0]**2+q[:,1]**2)+1e-5; t=np.arctan2(q[:,1],q[:,0]); t=np.where(t<tb-1.5,t+math.tau,t); u=(t-tb)/(ta-tb); uc=np.clip(u,0,1); k=np.minimum(uc/.5,(1-uc)/.5); L=(lb+(la-lb)*uc)*(1-dip*np.minimum(1,k*1.25)*.92); d=np.maximum((r-L)*.75,np.maximum(-u,u-1)*(ta-tb)*r); zz=o[2]+z-curl*r*r*.5
        return np.maximum(d,np.abs(P[:,2]-zz)-th).astype(F)
    p=np.array([o[:2],o[:2]+A,o[:2]+B]); m=max(la,lb); return Sh(f,[*p.min(0),o[2]+z-curl*m*m*.5-.1],[*p.max(0),o[2]+z+.1])
HARDEN=dict(HARD=26,UVA=56)
