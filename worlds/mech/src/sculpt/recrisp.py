"""recrisp.py 模型 出图边长：外形、骨骼、uv 一点不动，只把贴图重画一遍：
真实棱边 → 亮边 + 小倒角；凹缝 → 压黑；甲片按黑钢 / 深红 / 钢色分块重上色，拼缝重刻；旧图里的细节（窗格、警示条、灯）留下来"""
import sys,os,json,math,time
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,distance_transform_edt
from scipy.spatial import cKDTree
from dark import *
@nb.njit
def raster(uv,f,R):
    T=np.full((R,R),-1,np.int32); B=np.zeros((R,R,2),np.float32)
    for t in range(len(f)):
        a=uv[f[t,0]]*R; b=uv[f[t,1]]*R; c=uv[f[t,2]]*R; D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(D)<1e-9: continue
        x0=max(0,int(min(a[0],b[0],c[0])-1)); x1=min(R-1,int(max(a[0],b[0],c[0])+1)); y0=max(0,int(min(a[1],b[1],c[1])-1)); y1=min(R-1,int(max(a[1],b[1],c[1])+1))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                px=x+.5; py=y+.5; u=((px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]))/D; v=((b[0]-a[0])*(py-a[1])-(px-a[0])*(b[1]-a[1]))/D; e=-1e-4 if T[y,x]<0 else 0
                if u>=e-.02 and v>=e-.02 and u+v<=1.02 and (T[y,x]<0 or (u>=0 and v>=0 and u+v<=1)): T[y,x]=t; B[y,x,0]=u; B[y,x,1]=v
    return T,B
D='/home/user/mybooks/worlds/mech/assets/lan/'; H='/tmp/claude-0/s/818713859262/scratchpad/sculpt/'; NAME=sys.argv[1]; OUT=int(sys.argv[2]); RES=OUT*2 if OUT<=1024 else OUT*4//3
opt=dict(a.split('=') for a in sys.argv[3:]); SRC=H+'orig/' if os.path.exists(H+'orig/'+NAME+'.json') else D
J=json.load(open(SRC+NAME+'.json')); b=open(SRC+NAME+'.bin','rb').read(); o=J['off']; nv=J['nv']; rd=lambda k,t,n: np.frombuffer(b,t,n,o[k])
V=rd('pos',np.int16,nv*3).reshape(-1,3)/32767.*J['scale']; N=rd('nor',np.int8,nv*3).reshape(-1,3)/127.; UV=rd('uv',np.uint16,nv*2).reshape(-1,2)/65535.; bone=rd('bone',np.uint8,nv); I=rd('idx',np.uint32 if J['idx32'] else np.uint16,J['ni']).reshape(-1,3).astype(np.int64)
u=float(opt.get('u',np.clip(J['scale']/13,.30,1.7)))
# ---- 棱边
fn=np.cross(V[I[:,1]]-V[I[:,0]],V[I[:,2]]-V[I[:,0]]); ar=np.linalg.norm(fn,axis=1); ok=ar>1e-9; fn/=ar[:,None]+1e-12; key=np.concatenate([np.round(V/J['scale']*6000).astype(np.int64),bone[:,None]],1); _,w=np.unique(key,axis=0,return_inverse=True); w=w.reshape(-1); F3=w[I]; ce=V[I].mean(1)
E={}
for t in np.nonzero(ok)[0]:
    for k in range(3):
        a,c=F3[t,k],F3[t,(k+1)%3]
        if a!=c: E.setdefault((min(a,c),max(a,c)),[]).append((t,k))
pc=[];pn=[];pk=[]
for L in E.values():
    if len(L)!=2: continue
    (t,k),(s,_)=L; d=fn[t]@fn[s]
    if d>.90: continue
    a=V[I[t,k]]; c=V[I[t,(k+1)%3]]; n=max(2,int(np.linalg.norm(c-a)/(.02*u))); q=a+(c-a)*np.linspace(0,1,n)[:,None]; cx=(ce[s]-ce[t])@fn[t]<0; pc.append(q); pn.append(np.tile(np.concatenate([fn[t],fn[s]]),(n,1))); pk.append(np.full(n,cx))
pc=np.concatenate(pc); pn=np.concatenate(pn); pk=np.concatenate(pk)
# ---- 光栅
T,B=raster(UV,I,RES); ys,xs=np.nonzero(T>=0); t=T[ys,xs]; bb=B[ys,xs]; W=np.stack([1-bb.sum(1),bb[:,0],bb[:,1]],1); P=(V[I[t]]*W[:,:,None]).sum(1); Nn=(N[I[t]]*W[:,:,None]).sum(1); Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9
def near(m):
    """离最近一条棱多远（只认自己这一面的棱），以及那条棱两面的平均朝向"""
    if not m.any(): return np.full(len(P),9.),Nn
    X=pc[m]; M=pn[m]; d,i=cKDTree(X).query(P,k=6,distance_upper_bound=.5*u,workers=4); best=np.full(len(P),9.); av=Nn.copy(); G=fn[t]
    for k in range(5,-1,-1):
        g=i[:,k]<len(X); q=M[np.minimum(i[:,k],len(X)-1)]; g&=np.maximum((q[:,:3]*G).sum(1),(q[:,3:]*G).sum(1))>.93; best[g]=d[g,k]; av[g]=(q[g,:3]+q[g,3:])
    return best/u,av/(np.linalg.norm(av,axis=1)[:,None]+1e-9)
dv,av=near(pk); dc,_=near(~pk)
# ---- 旧图
img=lambda s: np.asarray(Image.open(SRC+f'{NAME}_{s}.webp').convert('RGB').resize((RES,RES),Image.BICUBIC),np.float32)[::-1]/255.
lin=lambda x: np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4); A0=lin(img('a')); M0=img('m'); N0=img('n')*2-1; k=RES/1024
lum=A0.mean(2); det=np.clip((lum+.004)/(gaussian_filter(lum,5*k)+.004),.35,1.5)[ys,xs]; As=gaussian_filter(A0,(2.2*k,2.2*k,0))[ys,xs]; a0=A0[ys,xs]; m0=M0[ys,xs]; n0=N0[ys,xs]; Ls=As.mean(1)
red=sm(1.55,2.6,As[:,0]/(As[:,1:].mean(1)+.006)); yel=sm(1.7,2.6,As[:,1]/(As[:,2]+.004))*(As[:,0]>.12); hi=sm(float(opt.get('hi',.22)),float(opt.get('hi',.22))*1.6,Ls)*(1-red)
Q=(P/u*float(opt.get('q',.8))).astype(F); ed=(dv*.8).astype(F); cv=np.zeros(len(P),F); cell=float(opt.get('cell',2.6)); sd=float(len(NAME))+ord(NAME[1])%7
mats=[dk(INK,sd,cell,(.40,.41,.46),col2=CRI if 'rp' in opt else (.040,.044,.056),k2=float(opt.get('rp',.3)),bolts=1,rim=.10),dk(CRI,sd+3,cell,(.62,.20,.15),col2=(.060,.010,.009),k2=.3,rough=.42,rim=.10),dk((.115,.119,.132),sd+5,cell*.7,(.74,.75,.80),rough=.38,rim=0)]
col=np.zeros((len(P),3)); ro=np.full(len(P),float(opt.get('ro',0))); ds=[]; ww=[(1-red)*(1-hi),red*(1-hi),hi]; e_=.008
T3=[]
for m,w_ in zip(mats,ww): m.ed=ed; c,r,_=m.paint(Q,cv,None); col+=c*w_[:,None]; ro+=r*w_
ht=sm(0,1,np.clip(det,.4,1.35)); col*=(.30+.70*np.clip(det,0,1.4)**1.3)[:,None]
n3=noise(Q,1.6,7.); ln=np.exp(-(dv/.020)**2)*(.55+.45*n3); rr=np.clip(col[:,0]/(col[:,1:].mean(1)+1e-4)/4-.4,0,1); egc=np.array([.40,.41,.46])*(1-rr)[:,None]+np.array([.62,.20,.15])*rr[:,None]; col=col*(1-.72*ln[:,None])+egc*.72*ln[:,None]; ro-=.08*ln
cr=np.exp(-(dc/.035)**2); col*=(1-.62*cr)[:,None]; ro+=.1*cr
col=col*(1-yel[:,None])+np.clip(a0*1.0,0,1)*yel[:,None]*(.8+.2*det[:,None]); em=sm(.35,.62,m0[:,2]); col=np.where((em>.3)[:,None],a0,col)
# ---- 法线
e1=V[I[t,1]]-V[I[t,0]]; e2=V[I[t,2]]-V[I[t,0]]; u1=UV[I[t,1]]-UV[I[t,0]]; u2=UV[I[t,2]]-UV[I[t,0]]; dt=u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1]; sg=np.sign(dt)[:,None]
p2=np.cross(e2,Nn); p1=np.cross(Nn,e1); Tt=(p2*u1[:,:1]+p1*u2[:,:1])*sg; Bt=(p2*u1[:,1:]+p1*u2[:,1:])*sg; s_=1/np.sqrt(np.maximum((Tt**2).sum(1),(Bt**2).sum(1))+1e-20)[:,None]; Tt*=s_; Bt*=s_
g=Nn+(Tt*n0[:,:1]+Bt*n0[:,1:2])*.85
q0=sum(m.disp(Q)*w_ for m,w_ in zip(mats,ww))
for X in (Tt,Bt): X_=X/(np.linalg.norm(X,axis=1)[:,None]+1e-9); g-=X_*((sum(m.disp((Q+X_*e_).astype(F))*w_ for m,w_ in zip(mats,ww))-q0)/e_*(1-em))[:,None]
bv=.75*np.exp(-(dv/.030)**2)[:,None]; g=g*(1-bv)+av*bv*np.linalg.norm(g,axis=1)[:,None]; g/=np.linalg.norm(g,axis=1)[:,None]+1e-9
gz=(g*Nn).sum(1); gx=(g*Tt).sum(1); gy=(g*Bt).sum(1); a=(Tt*Tt).sum(1); bq=(Tt*Bt).sum(1); c=(Bt*Bt).sum(1); de=a*c-bq*bq+1e-9; nx=(c*gx-bq*gy)/de; ny=(a*gy-bq*gx)/de; L=np.sqrt(nx*nx+ny*ny+gz*gz)+1e-9; nm=np.stack([nx/L,ny/L,np.maximum(gz/L,.05)],1)
ao=m0[:,0]*(1-.35*cr)
full=lambda x,fill: (lambda A: (A.__setitem__((ys,xs),x),A)[1])(np.full((RES,RES,x.shape[1]),fill,F)); no=distance_transform_edt(T<0,return_distances=False,return_indices=True); srgb=lambda x: np.where(x<.0031308,x*12.92,1.055*np.clip(x,1e-6,1)**(1/2.4)-.055)
def save(A,n,size,q): A=A[no[0],no[1]][::-1]; Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8)).resize((size,size),Image.LANCZOS).save(H+'out/'+n,quality=q,method=6); return os.path.getsize(H+'out/'+n)
sz=[save(full(srgb(col),0),NAME+'_a.webp',OUT,86),save(full(nm*.5+.5,.5),NAME+'_n.webp',OUT,88),save(full(np.stack([ao,np.clip(ro,.2,.95),em],1),0),NAME+'_m.webp',OUT*3//4,86)]
open(H+'out/'+NAME+'.bin','wb').write(b); J['crisp']=1; json.dump(J,open(H+'out/'+NAME+'.json','w'),separators=(',',':')); print(NAME,'u%.2f'%u,'edge pts',len(pc),'red %.2f hi %.2f yel %.3f'%(red.mean(),hi.mean(),yel.mean()),[x//1024 for x in sz],'KB')
