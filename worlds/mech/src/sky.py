import numpy as np, numba as nb, sys, time, math
from PIL import Image
t0=time.time(); W=int(sys.argv[1]); H=W//2
rng=np.random.default_rng(11); N=96
def worley(n,cells):
    pts=rng.random((cells,cells,cells,3)); return _w(n,cells,pts)
@nb.njit(parallel=True,fastmath=True)
def _w(n,c,pts):
    o=np.empty((n,n,n),np.float32)
    for i in nb.prange(n):
        for j in range(n):
            for k in range(n):
                x=(i+.5)/n*c;y=(j+.5)/n*c;z=(k+.5)/n*c; a=int(x);b=int(y);d=int(z); m=9.
                for u in range(-1,2):
                    for v in range(-1,2):
                        for w in range(-1,2):
                            q=pts[(a+u)%c,(b+v)%c,(d+w)%c]; dx=a+u+q[0]-x;dy=b+v+q[1]-y;dz=d+w+q[2]-z
                            r=dx*dx+dy*dy+dz*dz
                            if r<m:m=r
                o[i,j,k]=1-min(1.,math.sqrt(m))
    return o
A=.58*worley(N,4)+.27*worley(N,8)+.15*worley(N,16)
Bn=.6*worley(N,6)+.4*worley(N,13)
def val(n,c):
    g=rng.random((c,c)); y,x=np.mgrid[0:n,0:n]/n*c; i=x.astype(int);j=y.astype(int);u=x-i;v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
    return (g[j%c,i%c]*(1-u)+g[j%c,(i+1)%c]*u)*(1-v)+(g[(j+1)%c,i%c]*(1-u)+g[(j+1)%c,(i+1)%c]*u)*v
C=(.5*val(512,5)+.27*val(512,11)+.15*val(512,23)+.08*val(512,47)).astype(np.float32); C=(C-C.min())/(C.max()-C.min())
el=math.radians(9); az=math.radians(38)   # 方位：three 坐标，x=sin·cos… 见下
S=np.array([math.cos(el)*math.sin(az),math.sin(el),math.cos(el)*math.cos(az)])
@nb.njit(fastmath=True)
def tri(V,x,y,z):
    n=V.shape[0]; x=(x%1.)*n;y=(y%1.)*n;z=(z%1.)*n; i=int(x);j=int(y);k=int(z);u=x-i;v=y-j;w=z-k; i%=n;j%=n;k%=n;a=(i+1)%n;b=(j+1)%n;c=(k+1)%n
    return (((V[i,j,k]*(1-w)+V[i,j,c]*w)*(1-v)+(V[i,b,k]*(1-w)+V[i,b,c]*w)*v)*(1-u)+((V[a,j,k]*(1-w)+V[a,j,c]*w)*(1-v)+(V[a,b,k]*(1-w)+V[a,b,c]*w)*v)*u)
@nb.njit(fastmath=True)
def bil(V,x,z):
    n=V.shape[0]; x=(x%1.)*n;z=(z%1.)*n;i=int(x);k=int(z);u=x-i;w=z-k;i%=n;k%=n;a=(i+1)%n;c=(k+1)%n
    return (V[i,k]*(1-u)+V[a,k]*u)*(1-w)+(V[i,c]*(1-u)+V[a,c]*u)*w
@nb.njit(fastmath=True)
def dens(x,y,z,A,B,C,fine):
    if y<1.1 or y>9.5: return 0.
    r=math.sqrt(x*x+z*z)
    cv=bil(C,x/64+.13,z/64+.37)
    far=min(1.,max(0.,(r-11.)/9.))
    top=1.6+ (max(0.,cv-.44)/.56)**1.1*13.*far + max(0.,cv-.52)*.6
    h=(y-1.1)/(top-1.1+1e-3)
    if h>1: return 0.
    prof=min(1.,h*9.)*(1-h)**.42
    c=(cv-.42-(1-far)*.10)*2.7*prof
    if c<=0: return 0.
    s=tri(A,x/7.5,y/7.5,z/7.5)
    d=c-(1-s)*.62
    if d<=0: return 0.
    if fine: d-=(1-tri(B,x/1.9,y/1.9,z/1.9))*.20*(1-min(1.,d*1.6))
    return min(1.,max(0.,d)*5.)
@nb.njit(parallel=True,fastmath=True)
def render(W,H,A,B,C,S):
    out=np.zeros((H,W,4),np.float32)
    for j in nb.prange(H):
        e=math.pi/2-(j+.5)/H*math.pi
        if e<-.02: continue
        se=math.sin(e);ce=math.cos(e)
        for i in range(W):
            p=((i+.5)/W-.5)*2*math.pi; dx=ce*math.cos(p);dz=ce*math.sin(p);dy=max(se,.004)
            t=1.1/dy; tm=min(9.5/dy,70.); 
            if t>70: continue
            T=1.;L=0.;Am=0.;D=0.; cs=dx*S[0]+dy*S[1]+dz*S[2]
            ph=.55+1.5*max(0.,cs)**8*.5+2.4*max(0.,cs)**60
            st=max(.09,(tm-t)/150); t+=st*(math.sin(i*12.9898+j*78.233)*43758.5453%1.)
            while t<tm and T>.02:
                x=dx*t;y=dy*t;z=dz*t
                q=dens(x,y,z,A,B,C,False)
                if q>0:
                    q=dens(x,y,z,A,B,C,True)
                if q>0:
                    o=0.;ls=.10;u=0.
                    for k in range(6):
                        u+=ls; o+=dens(x+S[0]*u,y+S[1]*u,z+S[2]*u,A,B,C,k<2)*ls; ls*=1.75
                    li=math.exp(-o*3.2)*.72+math.exp(-o*.8)*.28
                    pw=1-math.exp(-q*3.)*.55
                    a=1-math.exp(-q*st*6.5); hh=min(1.,(y-1.1)/5.)
                    L+=T*a*li*ph*pw; Am+=T*a*(.35+.65*hh); D+=T*a*t; T*=1-a
                    t+=st*.55
                else: t+=st*1.1
            out[j,i,0]=L;out[j,i,1]=Am;out[j,i,2]=1-T;out[j,i,3]=D/max(1e-4,1-T)
    return out
R=render(W,H,A.astype(np.float32),Bn.astype(np.float32),C,S); print('march',time.time()-t0)
j,i=np.mgrid[0:H,0:W]; e=np.pi/2-(j+.5)/H*np.pi; p=((i+.5)/W-.5)*2*np.pi
d=np.stack([np.cos(e)*np.cos(p),np.sin(e),np.cos(e)*np.sin(p)],-1); cs=np.clip(d@S,-1,1); y=np.clip(d[...,1],0,1)
# ---- 手绘式天空渐变：地平线金橙 → 珊瑚粉 → 群青 ----
def grad(t,st):
    ks=np.array([s[0] for s in st]); cl=np.array([s[1] for s in st]); return np.stack([np.interp(t,ks,cl[:,k]) for k in range(3)],-1)
g_sun=grad(y,[(0,(2.6,1.02,.30)),(.05,(2.2,.78,.27)),(.14,(1.35,.52,.33)),(.28,(.58,.36,.46)),(.5,(.20,.30,.56)),(1,(.055,.115,.32))])
g_anti=grad(y,[(0,(.66,.32,.32)),(.06,(.54,.30,.40)),(.16,(.30,.25,.44)),(.32,(.19,.25,.48)),(.6,(.085,.155,.38)),(1,(.045,.10,.29))])
w=((cs*.5+.5)**2.2)[...,None]; sky=g_anti*(1-w)+g_sun*w
sky+=np.array([2.6,1.15,.36])*(np.clip(cs,0,1)**18)[...,None]*.5+np.array([6,3.2,1.3])*(np.clip(cs,0,1)**220)[...,None]
# 高空卷云
def fb(u,v):
    o=np.zeros_like(u);a=.5;f=1.
    for k in range(5): o+=a*C[((u*f*512).astype(int))%512,((v*f*512).astype(int))%512]; a*=.5; f*=2.1
    return o
from scipy.ndimage import gaussian_filter
yy=np.maximum(d[...,1],.03); cu=d[...,0]/yy*.05; cv=d[...,2]/yy*.05; ci=fb(cu*.35+cv*.2+3,cv*1.3-cu*.5+3); ci=gaussian_filter(ci,W/3200); ci=np.clip((ci-.50)*3.2,0,1)*np.clip((y-.10)*5,0,1)
cc=(np.array([1.9,.86,.62])*w+np.array([.62,.42,.58])*(1-w)); sky=sky*(1-ci[...,None]*.6)+cc*ci[...,None]*.6
# 云：受光=金粉，背光=紫蓝；远处融进天色
L,Am,Al,D=[R[...,k:k+1] for k in range(4)]
sun=np.array([3.7,1.42,.56]); amb=np.array([.20,.22,.50]); warm=np.array([.85,.28,.30])
cl=(L*sun*1.25+Am*amb*.62+Al*warm*.17*(.4+.6*w))/np.maximum(Al,1e-3)
hz=1-np.exp(-np.maximum(D-6,0)/34); cl=cl*(1-hz)+sky*hz*1.02
img=sky*(1-Al)+cl*Al
img=gaussian_filter(img,(.55,.55,0))
bl=d[...,1]<0; mir=img[H//2-1:H//2,:,:]; img[bl]=np.broadcast_to(mir,img.shape)[bl]*.9
np.save('out/sky.npy',img.astype(np.float32))
enc=(img/(1+img))**(1/2.2); Image.fromarray((np.clip(enc,0,1)*255+.5).astype(np.uint8)).save('out/sky_enc.png')
a=img*.8; tm=np.clip((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0,1)**(1/2.2); pv=Image.fromarray((tm*255).astype(np.uint8)); pv.crop((0,int(H*.12),W,int(H*.53))).save('out/sky_prev.jpg',quality=90)
print('done',time.time()-t0)
