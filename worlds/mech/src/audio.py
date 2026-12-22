# 音乐与音效：全部用 numpy 合成（原创）
import numpy as np, sys, json, os, subprocess
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR=44100; rng=np.random.default_rng(7)
def t_(d): return np.arange(int(d*SR))/SR
def filt(x,f,k='low',o=2): return sosfilt(butter(o,np.clip(np.array(f)/(SR/2),1e-4,.99),k,output='sos'),x)
def env(n,a,d,s=0,p=2.0): # 起音 / 衰减
    t=np.arange(n)/SR; e=np.minimum(1,t/max(a,1e-4)); return e*(s+(1-s)*np.exp(-np.maximum(0,t-a)/d))
def noise(d): return rng.standard_normal(int(d*SR))
def sweep(f0,f1,d,c=4.): t=t_(d); k=1-np.exp(-c*t/d); f=f0+(f1-f0)*k/(1-np.exp(-c)); return np.cumsum(f)/SR*2*np.pi
def sat(x,g=2): return np.tanh(x*g)/np.tanh(g)
def saw(f,d,det=(0,),vib=0):
    t=t_(d); y=0
    for c in det: ph=f*2**(c/1200)*t+rng.random()+vib*np.sin(2*np.pi*5.2*t)/60; y=y+2*(ph%1)-1
    return y/len(det)
IR=None
def verb(x,mix=.25,dec=1.6,seed=1):
    n=int(dec*SR); r=np.random.default_rng(seed); ir=r.standard_normal((2,n))*np.exp(-np.arange(n)/SR*5/dec); ir=np.stack([filt(filt(c,5200),180,'high') for c in ir]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
    if x.ndim==1: x=np.stack([x,x])
    w=np.stack([fftconvolve(x[i],ir[i]) for i in(0,1)]); o=np.zeros_like(w); o[:,:x.shape[1]]=x; return o*(1-mix*.4)+w*mix
def norm(x,p=.9): return x/max(1e-9,np.abs(x).max())*p
def mp3(x,name,br): # x: (2,n) or (n,)
    if x.ndim==1: x=x[None]
    p=(np.clip(x.T,-1,1)*32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac',str(x.shape[0]),'-i','-','-b:a',br,f'aud/{name}.mp3'],input=p,check=True); print(name,x.shape[1]/SR,os.path.getsize(f'aud/{name}.mp3')//1024,'KB')
# ---------------- 音效 ----------------
def sfx():
    S={}
    def P(n,x,g=.9): S[n]=norm(x,g)
    d=.26; P('shot',sat(np.sin(sweep(1900,140,d,7))*env(int(d*SR),.001,.07)+filt(noise(d),(900,6500),'band')*env(int(d*SR),.001,.03)*.9+np.sin(sweep(180,52,d,5))*env(int(d*SR),.001,.08)*.9,1.8),.75)
    d=.42; n=int(d*SR); w=filt(noise(d),(700,5200),'band'); m=np.exp(-((t_(d)-.13)/.06)**2); P('slash',w*m+np.sin(sweep(900,2600,d,1.2))*m*.10+filt(noise(d),7000,'high')*np.exp(-((t_(d)-.15)/.035)**2)*.6,.8)
    d=.62; m=np.exp(-((t_(d)-.24)/.10)**2); P('slash2',filt(noise(d),(420,4200),'band')*m+filt(noise(d),6500,'high')*np.exp(-((t_(d)-.28)/.05)**2)*.7+np.sin(sweep(160,60,d))*m*.5,.9)
    def cleave(d,k):
        n=int(d*SR); y=np.sin(sweep(150*k,38,d,6))*env(n,.001,.16)*1.3+filt(noise(d),(1400,9000),'band')*env(n,.001,.05)
        for f in (1730,2510,3390,4470,5830): y+=np.sin(2*np.pi*f*k*t_(d)+rng.random()*6)*env(n,.001,.12+.1*rng.random())*.16
        return sat(y,2.4)
    P('cleave',cleave(.5,1),.95); P('cleave2',verb(cleave(.8,.8),.25,.9).mean(0),1)
    def boom(d,f,low): n=int(d*SR); y=sat(filt(noise(d),low)*env(n,.002,d*.20)*3,2)+np.sin(sweep(f,26,d,5))*env(n,.002,d*.28)*1.6+filt(noise(d),(1200,6000),'band')*env(n,.001,.04)*.6; y+=filt(noise(d),700)*env(n,.02,d*.34)*np.clip(.4+filt(noise(d),9)*9,0,1)*1.5; return sat(y,1.7)
    P('boom',boom(1.3,130,1500),.9); P('boom2',boom(2.3,105,1100),1)
    d=.55; n=int(d*SR); P('dash',filt(noise(d),(300,3800),'band')*env(n,.012,.14)+np.sin(sweep(90,240,d,2))*env(n,.01,.12)*.8+filt(noise(d),5000,'high')*env(n,.004,.05)*.6,.9)
    d=.7; n=int(d*SR); P('jump',filt(noise(d),(180,2400),'band')*env(n,.02,.2)+np.sin(sweep(60,150,d,2))*env(n,.01,.2),.85)
    d=.9; n=int(d*SR); P('land',sat(np.sin(sweep(120,30,d,7))*env(n,.001,.17)*1.6+filt(noise(d),900)*env(n,.001,.10)*1.5+filt(noise(d),(2000,7000),'band')*env(n,.03,.22)*.55,2),1)
    d=.42; n=int(d*SR); P('step',sat(np.sin(sweep(96,34,d,6))*env(n,.002,.09)*1.4+filt(noise(d),700)*env(n,.002,.05)+filt(noise(d),(1800,5200),'band')*env(n,.03,.09)*.30+np.sin(2*np.pi*410*t_(d))*env(n,.001,.03)*.2,1.8),.8)
    d=1.1; n=int(d*SR); P('bigstep',sat(np.sin(sweep(70,24,d,5))*env(n,.004,.26)*1.7+filt(noise(d),420)*env(n,.004,.16)*1.4+filt(noise(d),(900,3600),'band')*env(n,.05,.25)*.4,2),1)
    d=.45; n=int(d*SR); P('hurt',sat(filt(noise(d),(250,3000),'band')*env(n,.001,.09)*1.4+saw(82,d)*env(n,.001,.12)+np.sin(sweep(300,60,d))*env(n,.001,.1),3),.85)
    d=.95; P('charge',np.sin(sweep(220,1500,d,-1.5))*np.linspace(0,1,int(d*SR))**1.6*.7+saw(110,d,(0,9))*np.linspace(0,1,int(d*SR))**2*.3,.55)
    d=.4; n=int(d*SR); P('eshot',sat(np.sin(sweep(760,120,d,5))*env(n,.002,.12)+saw(130,d,(0,14))*env(n,.002,.08)*.5,2),.7)
    d=.6; n=int(d*SR); P('mortar',sat(np.sin(sweep(150,40,d,7))*env(n,.001,.12)*1.6+filt(noise(d),1800)*env(n,.001,.07)*1.2,2),.9)
    d=.8; n=int(d*SR); P('missile',filt(noise(d),(500,5000),'band')*env(n,.03,.3)*(1+.3*np.sin(2*np.pi*31*t_(d))),.6)
    d=1.5; n=int(d*SR); k=np.linspace(0,1,n); P('spin',sat(saw(46,d,(0,7,-9))*(.3+.7*np.sin(sweep(5,26,d,-1))**2)*k+filt(noise(d),(400,2600),'band')*k*(.4+.6*np.sin(sweep(5,26,d,-1))**2)*.8,2)*np.minimum(1,(1-k)*8),.85)
    d=.8; m=np.exp(-((t_(d)-.28)/.13)**2); P('whoosh',filt(noise(d),(140,1700),'band')*m*1.2+np.sin(sweep(70,40,d))*m*.8,1)
    d=.9; n=int(d*SR); P('servo',(np.sin(sweep(180,420,d,2))*.4+saw(97,d,(0,5))*.35+filt(noise(d),(1200,3000),'band')*.25)*np.minimum(1,np.minimum(t_(d)*14,(d-t_(d))*7)),.5)
    P('slam',norm(boom(1.8,95,900))+norm(np.concatenate([filt(noise(1.8),(1500,7500),'band')*env(int(1.8*SR),.06,.5)]))*.45,1)
    d=2.0; n=int(d*SR); P('steam',filt(noise(d),2600,'high')*env(n,.04,.6)+filt(noise(d),(500,1600),'band')*env(n,.04,.4)*.3,.45)
    d=2.2; n=int(d*SR); e=np.minimum(1,np.minimum(t_(d)*6,(d-t_(d))*1.4)); r=saw(55,d,(0,11,-13),2)*.7+saw(82.4,d,(0,8),2)*.5+saw(38,d); r=sat(r*(1+.6*np.sin(2*np.pi*27*t_(d))),3); P('roar',verb(filt(r,(60,2400),'band')*e+filt(noise(d),(300,1500),'band')*e*.5,.35,1.4).mean(0)[:int(2.8*SR)],1)
    d=.09; n=int(d*SR); P('tick',filt(noise(d),(1800,7000),'band')*env(n,.0005,.015)+np.sin(2*np.pi*2100*t_(d))*env(n,.0005,.02)*.7,.5)
    d=.16; n=int(d*SR); P('lock',np.sin(2*np.pi*1760*t_(d))*env(n,.001,.03)+np.roll(np.sin(2*np.pi*2637*t_(d))*env(n,.001,.04),int(.06*SR)),.4)
    d=.6; n=int(d*SR); y=np.zeros(n)
    for a,f in((0,900),(.18,1400),(.36,700)): i=int(a*SR); q=min(n-i,int(.14*SR)); y[i:i+q]+=(filt(noise(.14),(f,f*4),'band')*env(int(.14*SR),.001,.025)+np.sin(2*np.pi*f*.4*t_(.14))*env(int(.14*SR),.001,.03)*.6)[:q]
    P('reload',y,.7); d=.22; n=int(d*SR); P('empty',np.sin(2*np.pi*310*t_(d))*env(n,.001,.04)+saw(155,d)*env(n,.001,.05)*.4,.5)
    d=1.0; y=np.zeros(int(1.6*SR))
    for i,f in enumerate((587,740,880,1175)): a=int(i*.09*SR); q=np.sin(2*np.pi*f*t_(d))*env(int(d*SR),.004,.28); y[a:a+len(q)]+=q
    P('heal',y,.5); P('ui',np.sin(2*np.pi*1320*t_(.09))*env(int(.09*SR),.001,.018)+np.sin(2*np.pi*1980*t_(.09))*env(int(.09*SR),.001,.012)*.5,.4)
    d=1.2; n=int(d*SR); k=np.linspace(0,1,n); P('tide',np.sin(sweep(60,900,d,-2.4))*k**1.5*.6+filt(noise(d),(800,7000),'band')*k**2.5*.6+saw(73.4,d,(0,7,-7))*k*.5,.85)
    d=2.2; n=int(d*SR); y=np.sin(sweep(190,28,d,6))*env(n,.002,.5)*1.4+filt(noise(d),(300,8000),'band')*env(n,.002,.25)
    for f in (587.3,880,1174.7,1760): y+=np.sin(2*np.pi*f*t_(d))*env(n,.003,.7)*.22
    P('burst',sat(verb(y,.3,1.2).mean(0),1.6),1)
    d=.5; n=int(d*SR); P('lance',filt(noise(d),(1500,8000),'band')*env(n,.01,.12)*.7+np.sin(sweep(2400,600,d,3))*env(n,.004,.12)*.5,.5); P('lhit',boom(.7,190,2600)+np.sin(sweep(1800,400,.7,6))*env(int(.7*SR),.001,.12)*.6,.8)
    d=1.6; n=int(d*SR); y=filt(noise(d),(2000,9000),'band')*env(n,.001,.10)
    for f in (820,1231,1877,2611,3707): y+=np.sin(2*np.pi*f*t_(d)+rng.random())*env(n,.001,.35)*.25
    P('break',sat(y+np.sin(sweep(140,30,d,6))*env(n,.001,.25)*1.4,2),1)
    d=1.3; n=int(d*SR); P('clamp',sat(np.sin(sweep(110,42,d,6))*env(n,.001,.12)*1.4+filt(noise(d),(700,3500),'band')*env(n,.001,.05)+filt(noise(d),2500,'high')*env(n,.12,.3)*.5,2),.85)
    d=4.0; n=int(d*SR); e=np.minimum(1,np.minimum(t_(d)*3,(d-t_(d))*1.5)); P('door',sat((saw(41,d,(0,6,-8))*.6+filt(noise(d),500)*1.2+filt(noise(d),(900,2400),'band')*.25*(1+np.sin(2*np.pi*7*t_(d))))*e,1.8),.7)
    d=2.6; n=int(d*SR); y=np.sin(sweep(55,440,d,-1.2))*np.linspace(0,1,n)**1.2*.5+saw(110,d,(0,5,-6))*np.linspace(0,1,n)*.22
    for i,f in enumerate((440,554,659,880,1108)): a=int((1.4+i*.16)*SR); q=np.sin(2*np.pi*f*t_(.5))*env(int(.5*SR),.002,.14)*.5; y[a:a+len(q)]+=q[:n-a]
    P('boot',y*np.minimum(1,(d-t_(d))*5),.7)
    d=1.2; P('alarm',sat(np.sin(2*np.pi*(620+110*np.sign(np.sin(2*np.pi*2.5*t_(d))))*t_(d))+.4*saw(310,d),1.4)*np.minimum(1,(d-t_(d))*8),.45)
    d=3.4; n=int(d*SR); P('launch',sat(filt(noise(d),(80,3200),'band')*np.minimum(1,t_(d)*2.2)*np.exp(-np.maximum(0,t_(d)-1.5)*1.3)*2+np.sin(sweep(46,170,d,1.2))*np.minimum(1,t_(d)*2)*np.exp(-np.maximum(0,t_(d)-1.6)*1.6),1.8),1)
    sfx2(P)
    out=[]; meta={}; pos=0
    for k,x in S.items():
        f=int(.004*SR); x=x.copy(); x[-f*4:]*=np.linspace(1,0,f*4); meta[k]=[round(pos/SR,4),round(len(x)/SR,4)]; g=int(.06*SR); out+=[x,np.zeros(g)]; pos+=len(x)+g
    mp3(np.concatenate(out),'sfx','112k'); json.dump(meta,open('aud/sfx.json','w'),separators=(',',':'))
# ---------------- 音乐 ----------------
N={n:i for i,n in enumerate('C Db D Eb E F Gb G Ab A Bb B'.split())}
def hz(s): return 440*2**((N[s[:-1]]+12*(int(s[-1])+1)-69)/12)
def pluck(f,d,b=.5): # 拨弦（古筝味）
    n=int(d*SR); p=int(SR/f); x=np.zeros(n); x[:p]=rng.uniform(-1,1,p); x[:p]=filt(x[:p],min(9000,f*10)); a=np.zeros(p+2); a[0]=1; a[p]=-.996*(1-b*.5); a[p+1]=-.996*b*.5; y=lfilter([1],a,x); return y*np.minimum(1,(d-t_(d))*12)
class Mix:
    def __init__(s,L): s.n=int(L*SR); s.b={}
    def add(s,bus,x,t,g=1,pan=0):
        b=s.b.setdefault(bus,np.zeros((2,s.n+SR*4))); i=int(t*SR); x=np.stack([x,x]) if x.ndim==1 else x; l=np.cos((pan+1)*np.pi/4)*1.414; r=np.sin((pan+1)*np.pi/4)*1.414; q=min(x.shape[1],b.shape[1]-i); b[0,i:i+q]+=x[0,:q]*g*l; b[1,i:i+q]+=x[1,:q]*g*r
    def wrap(s,x): y=x[:,:s.n].copy(); k=x.shape[1]-s.n; k=min(k,s.n); y[:,:k]+=x[:,s.n:s.n+k]; return y
def master(x,g=1.0):
    x=np.stack([filt(c,28,'high') for c in x]); x=x/np.sqrt((x**2).mean())*.17*g; return np.tanh(x*1.25)*.86
def loopout(y,name,br): # 前后各补 0.1 s 的循环内容，播放器从 0.1 开始循环
    p=int(.1*SR); mp3(np.concatenate([y[:,-p:],y,y[:,:p]],1),name,br); print('loop',name,y.shape[1]/SR)
def battle():
    bpm=148; q=60/bpm; bar=q*4; bars=32; M=Mix(bars*bar); s16=q/4
    kick=np.sin(sweep(170,44,.32,8))*env(int(.32*SR),.001,.10)+filt(noise(.32),3000,'high')*env(int(.32*SR),.0005,.004)*.4; kick=sat(kick,2)
    sn=sat(filt(noise(.3),(900,8000),'band')*env(int(.3*SR),.001,.075)*1.2+np.sin(sweep(260,170,.3))*env(int(.3*SR),.001,.06),1.8)
    hh=filt(noise(.09),7500,'high')*env(int(.09*SR),.0005,.018); oh=filt(noise(.3),7000,'high')*env(int(.3*SR),.001,.09)
    def tom(f): return sat(np.sin(sweep(f*1.7,f,.7,8))*env(int(.7*SR),.001,.20)*1.4+filt(noise(.7),500)*env(int(.7*SR),.001,.05),1.6)
    crash=filt(noise(2.4),4200,'high')*env(int(2.4*SR),.001,.6)
    ch=['D','D','Bb','C','D','D','G','A']; TRI=dict(D='D F A',Bb='Bb D F',C='C E G',G='G Bb D',A='A Db E',F='F A C'); 
    for b in range(bars):
        t=b*bar; sec=b//8; c=ch[b%8] if sec<2 else ['Bb','C','D','D','Bb','C','A','A'][b%8] if sec==2 else ch[b%8]; tri=TRI[c].split()
        full=sec!=2 or b%8>=4
        for i in range(16):
            if (i in(0,3,6,10,12) if full else i in(0,8)): M.add('dr',kick,t+i*s16,.95)
            if full and i in(4,12): M.add('dr',sn,t+i*s16,.75)
            if full: M.add('dr',hh,t+i*s16,(.34 if i%2==0 else .18),.3); 
            if full and i%4==2: M.add('dr',oh,t+i*s16,.20,-.3)
        if b%8==7:
            for i,f in enumerate((190,190,150,150,120,120,95,95)): M.add('dr',tom(f),t+q*2+i*s16,.8,(i-4)*.1)
        if b%4==0:
            for i in(0,1.5,3): M.add('tk',tom(62),t+i*q,1.0)
        if b%8==0: M.add('dr',crash,t,.42)
        f0=hz(c+'2') if hz(c+'2')<80 else hz(c+'1')
        for i in range(8 if full else 4):
            step=bar/(8 if full else 4); f=f0*(2 if i%8 in(3,6) and full else 1); x=saw(f,step*.92,(0,9,-9)); n=len(x); x=filt(x,900 if full else 420)*env(n,.004,.12,.35)+np.sin(2*np.pi*f*t_(step*.92))[:n]*env(n,.004,.2,.5)*.8; M.add('bs',sat(x,1.8),t+i*step,.62)
        # 弦乐固定音型
        pat=[0,2,1,2,0,2,1,2,0,2,1,2,0,1,2,1]
        for i in range(16):
            if not full and i%2: continue
            nn=tri[pat[i]]; f=hz(nn+('4' if N[nn]<8 else '3')); x=saw(f,s16*1.5,(0,7,-7)); M.add('st',filt(x,3000)*env(len(x),.006,.07),t+i*s16,.26*(1.25 if i%4==0 else .85),-.35 if i%2 else .35)
        for j,nn in enumerate(tri): f=hz(nn+'3'); x=saw(f,bar*1.02,(0,6,-7,11),.5); n=len(x); M.add('pd',filt(x,1500 if full else 2200)*np.minimum(1,np.minimum(np.arange(n)/SR*7,(n-np.arange(n))/SR*7)),t,.17,(j-1)*.5)
        # 拨弦（五声）
        if sec in(0,2) or b%2==1:
            for i,nn in enumerate(['D5','F5','A5','C6','A5','F5','G5','A5'] if sec!=2 else ['D6','C6','A5','G5','F5','G5','A5','C6']): M.add('pk',pluck(hz(nn),.7,.4),t+i*q/2,.26,(-1)**i*.4)
    lead=[(0,'D5',3),(3,'F5',1),(4,'A5',3),(7,'G5',.5),(7.5,'F5',.5),(8,'G5',2),(10,'F5',1),(11,'D5',1),(12,'E5',4),(16,'D5',3),(19,'F5',1),(20,'A5',2),(22,'C6',2),(24,'D6',3),(27,'C6',1),(28,'A5',4)]
    def brass(f,d): x=saw(f,d,(0,8,-8),1.2)*.6+saw(f/2,d,(0,5),1.)*.5; n=len(x); e=np.minimum(1,np.arange(n)/SR*16)*np.minimum(1,(n-np.arange(n))/SR*9); return (filt(x,3400)*.7+filt(x,1200)*.6)*e
    for sec in(1,3):
        for a,nn,d in lead: M.add('ld',brass(hz(nn),d*q*.98),sec*8*bar+a*q,.40)
    for a,nn,d in [(0,'F5',4),(4,'G5',4),(8,'A5',6),(14,'C6',2),(16,'D6',4),(20,'E6',4),(24,'Db6',4),(28,'E6',4)]: M.add('ld',brass(hz(nn),d*q*.98),16*bar+a*q,.36)
    L=int(q*4*SR); pump=np.ones(M.n+SR*4); k=np.arange(len(pump))/SR; pump=1-.45*np.exp(-((k%q))/.09)
    y=np.zeros((2,M.n)); 
    for bus,g,vb in(('dr',.95,0),('tk',.9,.25),('bs',.85,0),('st',.9,.25),('pd',.9,.3),('pk',.9,.35),('ld',.85,.3)):
        x=M.b[bus]; x=x*pump if bus in('bs','pd','st') else x; x=verb(x,vb,1.7,3)[:, :x.shape[1]] if vb else x; y+=M.wrap(x)*g
    loopout(master(y,1.0),'battle','128k')
def hangar():
    bpm=72; q=60/bpm; bar=q*4; M=Mix(12*bar)
    for b,c in enumerate(['D F A C','D F A C','Bb D F A','Bb D F A','G Bb D F','G Bb D F','A C E G','A C E G','D F A C','Bb D F A','C E G Bb','C E G Bb']):
        for j,nn in enumerate(c.split()): f=hz(nn+('3' if j else '2')); x=saw(f,bar*1.25,(0,5,-6),.4); n=len(x); e=np.minimum(1,np.minimum(np.arange(n)/SR/1.2,(n-np.arange(n))/SR/1.2)); M.add('pd',filt(x,760)*e,b*bar,.3,(j-1.5)*.4)
        M.add('sb',np.sin(2*np.pi*hz(c.split()[0]+'1')*2*t_(bar))*np.minimum(1,np.minimum(t_(bar)*2,(bar-t_(bar))*2)),b*bar,.35)
        for i,nn in enumerate([['D5',None,'A4','C5',None,'F5',None,'A5'],[None,'G5',None,'F5','D5',None,'C5',None]][b%2]):
            if nn: M.add('pk',pluck(hz(nn),2.4,.55),b*bar+i*q/2,.34,(-1)**i*.45)
        if b%2==0: M.add('hit',sat(np.sin(sweep(90,38,1.4,6))*env(int(1.4*SR),.003,.3)+filt(noise(1.4),(900,2400),'band')*env(int(1.4*SR),.001,.05)*.35,1.5),b*bar,.38)
        for i in range(8): M.add('hh',filt(noise(.06),8000,'high')*env(int(.06*SR),.001,.012),b*bar+i*q/2,.10,.4)
    y=np.zeros((2,M.n))
    for bus,g,vb in(('pd',.8,.4),('sb',.8,0),('pk',1,.5),('hit',.9,.5),('hh',1,.2)): x=M.b[bus]; x=verb(x,vb,2.6,5)[:, :x.shape[1]] if vb else x; y+=M.wrap(x)*g
    loopout(master(y,.62),'hangar','96k')
# ================= 七章战役：新增音效与音乐（全部追加，旧声音逐位不变） =================
# 主题动机（取自 battle 的铜管主旋律）：D F A · G F G · F D E ｜ D F A C · D' C A
MOTIF=[(0,'D5',3),(3,'F5',1),(4,'A5',3),(7,'G5',.5),(7.5,'F5',.5),(8,'G5',2),(10,'F5',1),(11,'D5',1),(12,'E5',4),(16,'D5',3),(19,'F5',1),(20,'A5',2),(22,'C6',2),(24,'D6',3),(27,'C6',1),(28,'A5',4)]
def maj(nn): return 'Gb'+nn[-1] if nn[0]=='F' else 'B'+str(int(nn[-1])-1) if nn[0]=='C' else nn   # 小调动机 → D 大调（F→F#，C→B）
NAMES='C Db D Eb E F Gb G Ab A Bb B'.split(); QUAL={'':(0,4,7),'m':(0,3,7),'M7':(0,4,7,11),'m7':(0,3,7,10),'5':(0,7)}
def chord(c): r=c[:2] if c[1:2]=='b' else c[:1]; return [NAMES[(N[r]+k)%12] for k in QUAL[c[len(r):]]]
def fq(nn,lo): # 某个音名在 lo 以上最近的那个八度
    f=hz(nn+'0')
    while f<lo: f*=2
    return f
def fit(x,n): return x[:n] if len(x)>=n else np.pad(x,(0,n-len(x)))
def put(y,x,t,g=1.):
    i=int(t*SR); q=min(len(x),len(y)-i)
    if q>0: y[i:i+q]+=x[:q]*g
    return y
def gs(d,c,w): return np.exp(-((t_(d)-c)/w)**2)
def io(d,a,r): t=t_(d); return np.clip(np.minimum(t/a,(d-t)/r),0,1)
def sawp(ph): return 2*((ph/(2*np.pi))%1)-1
def tailfade(x,r): n=int(r*SR); x=x.copy(); x[-n:]*=np.linspace(1,0,n)**1.5; return x
def fmbell(f,d,idx=2.,ratio=3.5,dec=.25): n=int(d*SR); t=t_(d); return np.sin(2*np.pi*f*t+idx*np.exp(-t/(dec*.5))*np.sin(2*np.pi*f*ratio*t))*env(n,.001,dec)
def taiko(f=60,d=.9): n=int(d*SR); return sat(np.sin(sweep(f*1.9,f,d,9))*env(n,.001,.22)*1.5+filt(noise(d),700)*env(n,.001,.045)*1.2+filt(noise(d),(1500,5000),'band')*env(n,.0008,.012)*.4,1.7)
def brs(f,d): x=saw(f,d,(0,8,-8),1.2)*.6+saw(f/2,d,(0,5),1.)*.5; n=len(x); e=np.minimum(1,np.arange(n)/SR*16)*np.minimum(1,(n-np.arange(n))/SR*9); return (filt(x,3400)*.7+filt(x,1200)*.6)*e
def sfx2(P0):
    P=lambda n,x,g=.9: P0(n,filt(x,15000,'low',6),g)   # 先自己低通到 15 kHz：mp3 编码器就不会再在瞬态上冲出过冲
    # --- 机体技能 ---
    d=.6; n=int(d*SR); t=t_(d); y=filt(noise(d),(500,3000),'band')*gs(d,.07,.06)+filt(noise(d),(1800,7000),'band')*gs(d,.15,.10)*.8+filt(noise(d),6000,'high')*gs(d,.22,.14)*.18
    for f,a in((1568,.30),(2349,.22),(3136,.16),(4699,.08)): y+=np.sin(2*np.pi*f*t+1.2*np.sin(2*np.pi*7*t)+rng.random()*6)*env(n,.03,.16)*a*.5
    P('wave',y+np.sin(sweep(260,90,d,5))*env(n,.004,.07)*.5,.7)
    d=.9; n=int(d*SR); t=t_(d); k=int(.05*SR); m=n-k; tt=t[:m]; y=filt(noise(d),(1500,6000),'band')*np.exp(-((t-.045)/.02)**2)*(t<.05)*.4
    s=fit(filt(noise(d),4500,'high'),m)*env(m,.0008,.035)+fit(np.sin(sweep(3800,9500,d,6)),m)*env(m,.001,.05)*.5
    for f,dc,a in((3120,.20,.30),(4370,.30,.26),(5630,.42,.22),(7450,.50,.16),(9240,.34,.10),(11800,.2,.06)): s+=np.sin(2*np.pi*f*tt+rng.random()*6)*env(m,.001,dc)*a
    y[k:]+=s; P('iai',y,.72)
    d=.9; n=int(d*SR); t=t_(d); k=t/d; ph=sweep(70,330,d,-2.2); s=sawp(ph)+.6*sawp(ph*1.498)+.5*sawp(ph*2.01); s=filt(s,900)*(1-k)+filt(s,5200)*k
    y=s*(1-.35*(.5+.5*np.sin(sweep(9,46,d,-2))))*k**1.4*.7+filt(noise(d),(2500,9000),'band')*k**3*.35+np.sin(ph*4)*k**2.5*.25; P('chargeup',y*np.minimum(1,(d-t)*30),.55)
    d=.8; n=int(d*SR); y=np.zeros(n)
    for i in range(8):
        dd=.26; m=int(dd*SR); f=rng.uniform(.85,1.2); s=filt(noise(dd),(1300*f,6500),'band')*env(m,.002,.035)+np.sin(sweep(520*f,2100*f,dd,2))*env(m,.004,.07)*.45+filt(noise(dd),(700,3000),'band')*env(m,.02,.09)*.4+np.sin(sweep(240,110,dd))*env(m,.001,.03)*.5
        put(y,s,.008+i*.068+rng.uniform(-.008,.008),rng.uniform(.75,1))
    P('missiles',y,.72)
    d=.25; n=int(d*SR); P('mhit',sat(np.sin(sweep(520,95,d,6))*env(n,.001,.035)*1.2+filt(noise(d),(900,7000),'band')*env(n,.0008,.022)+filt(noise(d),1200)*env(n,.002,.05)*.6,2),.6)
    d=.4; n=int(d*SR); t=t_(d); y=np.zeros(n)
    for f,a in((392,.5),(587.3,.4),(880,.3),(1174.7,.22),(1767,.12),(2356,.07)): y+=np.sin(sweep(f*.8,f,d,7)+1.6*np.sin(2*np.pi*(9+f/300)*t))*a
    P('guard',y*(1+.35*np.sin(2*np.pi*13*t+1)*np.exp(-t*4))*np.minimum(1,t/.02)*np.exp(-np.maximum(0,t-.12)/.11)+filt(noise(d),(1500,5000),'band')*env(n,.01,.05)*.25,.5)
    d=.2; n=int(d*SR); t=t_(d); P('block',np.sin(sweep(700,560,d,5))*env(n,.001,.045)+np.sin(2*np.pi*1130*t)*env(n,.001,.02)*.3+filt(noise(d),800)*env(n,.001,.02)*1.2+np.sin(sweep(190,120,d))*env(n,.001,.03)*.6,.55)
    d=.6; n=int(d*SR); t=t_(d); y=filt(noise(d),3000,'high')*env(n,.0005,.012)*.9
    for f,dc,a in((2093,.11,.34),(3136,.16,.30),(4186,.20,.26),(5274,.14,.2),(6645,.22,.16),(8372,.12,.12),(10548,.09,.08)): y+=np.sin(2*np.pi*f*1.003*t+rng.random()*6)*env(n,.0006,dc)*a
    r=np.clip((t-.10)/.40,0,1)**3*np.clip((.5-t)/.012,0,1); P('parry',y+filt(noise(d),(900,7000),'band')*r*.55+np.sin(sweep(300,2400,d,-2))*r*.12,.8)
    d=.7; n=int(d*SR); t=t_(d); m=np.where(t<.16,gs(d,.16,.10),np.exp(-np.maximum(0,t-.16)/.2))
    P('dodge',(filt(noise(d),260)*np.sin(sweep(1500,170,d,3))*5*m+filt(noise(d),120)*np.sin(sweep(520,70,d,3))*6*m+np.sin(sweep(150,38,d,3))*m*.6)*np.minimum(1,(d-t)*12),.8)
    d=1.6; n=int(d*SR); t=t_(d); r=1.0; k=np.clip(t/r,0,1); s=np.zeros(n); i0=int(r*SR); m=n-i0
    for f,a in((73.4,.8),(110,.7),(146.8,.8),(220,.6),(293.7,.5),(370,.4),(440,.35)): ph=np.cumsum(f*2**(-(1-k)**2))/SR*2*np.pi; s+=(sawp(ph+rng.random()*6)+sawp(ph*1.006+rng.random()*6))*a
    y=((filt(s,700)*(1-k)+filt(s,6000)*k)*k**2*.3+filt(noise(d),(1000,9000),'band')*k**4*.5)*np.clip((r+.012-t)/.012,0,1)
    h=fit(np.sin(sweep(120,27,d-r,5)),m)*env(m,.002,.22)*1.6+fit(filt(noise(d),(300,7000),'band'),m)*env(m,.001,.06)*.8+fit(filt(noise(d),500),m)*env(m,.004,.14)
    for f in(293.7,440,587.3,740,880,1174.7,1760): h+=np.sin(2*np.pi*f*t[:m]+rng.random()*6)*env(m,.002,.25)*.14
    y[i0:]+=sat(h,1.5); P('awaken',tailfade(fit(verb(y,.2,.8).mean(0),n),.12),.9)
    # --- 三台机体的武器 ---
    d=.5; n=int(d*SR); P('cannon',sat(np.sin(sweep(150,34,d,6))*env(n,.001,.11)*2+filt(noise(d),1400)*env(n,.001,.05)*1.6+filt(noise(d),(1500,8000),'band')*env(n,.0006,.016)*.9+filt(noise(d),(400,3000),'band')*env(n,.001,.045)*.9+filt(noise(d),350)*env(n,.02,.14)*1.2,2.4),.92)
    d=.09; n=int(d*SR); P('smg',sat(np.sin(sweep(1700,320,d,6))*env(n,.0005,.016)+filt(noise(d),(1500,8000),'band')*env(n,.0005,.010)*.8+np.sin(sweep(260,120,d))*env(n,.0005,.014)*.5,1.6),.5)
    d=.4; n=int(d*SR); t=t_(d); g=np.clip(filt(noise(d),90)*14,0,1)**2
    P('bolt',sat(filt(noise(d),1800,'high')*env(n,.0004,.014)*1.4+filt(noise(d),(700,9000),'band')*g*np.exp(-t/.10)*1.3+sat(sawp(2*np.pi*97*t+3*g)*g,3)*np.exp(-t/.08)*.4+np.sin(sweep(240,55,d,6))*env(n,.001,.05)*.8,1.8),.8)
    d=.3; n=int(d*SR); y=np.zeros(n); a=np.sin(sweep(280,5200,.11,-2.5)); b=np.sin(sweep(4800,900,.17,4)); put(y,a*io(.11,.004,.012)*np.linspace(.3,1,len(a)),0); put(y,b*env(len(b),.003,.05)*.6,.105)
    P('blink',y+filt(noise(d),(2000,9000),'band')*gs(d,.10,.035)*.5,.5)
    d=2.4; n=int(d*SR); t=t_(d); s=saw(55,d,(0,9,-11))+saw(82.4,d,(0,7))*.7+saw(110,d,(0,-8,12))*.6+saw(164.8,d,(0,6))*.35; s=sat(s*(1+.3*np.sin(2*np.pi*37*t)),2.2)
    y=filt(s,(50,3200),'band')*.8+filt(noise(d),(900,7000),'band')*(.75+.25*np.sin(2*np.pi*23*t))*.55+filt(noise(d),6500,'high')*.18+np.sin(sweep(300,60,d,30))*env(n,.002,.08)*.8
    for f,a in((440,.10),(659.3,.08),(1318.5,.05)): y+=np.sin(2*np.pi*f*t+.8*np.sin(2*np.pi*6.3*t))*a
    P('megabeam',y*np.minimum(1,np.minimum(t/.025,(d-t)/.3)),.72)
    # --- 敌人 ---
    d=1.2; n=int(d*SR); t=t_(d); s=saw(196,d,(0,11))+saw(277.2,d,(0,-9))*.7
    P('beam',(filt(sat(s*(1+.5*np.sin(2*np.pi*61*t)),2),(300,4500),'band')*.6+np.sin(2*np.pi*1568*t+2*np.sin(2*np.pi*31*t))*.22+filt(noise(d),(3000,9000),'band')*.2)*np.minimum(1,np.minimum(t/.02,(d-t)/.18)),.45)
    d=.5; n=int(d*SR); t=t_(d); y=filt(noise(d),3500,'high')*env(n,.0003,.010)*1.5+np.sin(sweep(7000,180,d,14))*env(n,.0005,.06)*.9+np.sin(sweep(110,40,d,5))*env(n,.001,.07)*1.1+filt(noise(d),(1200,6000),'band')*env(n,.01,.10)*.3
    for f in(2930,4410,6120): y+=np.sin(2*np.pi*f*t+rng.random()*6)*env(n,.001,.13)*.10
    P('rail',sat(y,2),.8)
    d=.5; n=int(d*SR); y=filt(noise(d),320)*env(n,.02,.14)*3+np.sin(sweep(80,45,d))*env(n,.01,.15)*.8
    for i,a in enumerate((0,.045,.095,.15,.21)): dd=.16; m=int(dd*SR); put(y,filt(noise(dd),(2200,9000),'band')*env(m,.001,.028)*.9+np.sin(sweep(350,1500+200*i,dd,5))*env(m,.001,.03)*.5+np.sin(2*np.pi*(2600+310*i)*t_(dd))*env(m,.001,.05)*.2,a+.02,1-.1*i)
    P('spike',sat(y+filt(noise(d),(400,2500),'band')*env(n,.08,.14)*np.clip(filt(noise(d),40)*20,0,1)*.9,1.6),.85)
    d=.6; n=int(d*SR); t=t_(d); ph=np.cumsum(3100*np.exp(-t*1.25)*(1+.05*np.sin(2*np.pi*41*t)))/SR*2*np.pi; s=sawp(ph)+.6*sawp(ph*1.507)+.4*np.sin(ph*.5)
    P('screech',(filt(sat(s,2.5),(1400,7500),'band')*(.7+.3*np.sin(2*np.pi*41*t))+filt(noise(d),(2500,8000),'band')*.25)*np.minimum(1,t/.03)*np.exp(-np.maximum(0,t-.3)/.12),.6)
    d=.8; n=int(d*SR); y=np.zeros(n)
    for i,a in enumerate((0,.20,.36,.485,.58,.65,.70,.74)): dd=.04 if i<7 else .055; f=1865 if i<7 else 2489; put(y,(np.sin(2*np.pi*f*t_(dd))+.25*np.sin(2*np.pi*2*f*t_(dd)))*io(dd,.002,.006),a)
    P('beep',y,.38)
    d=1.8; n=int(d*SR); t=t_(d); ph=np.cumsum(58*(1+.22*np.sin(2*np.pi*.42*t-.6)-.12*t/d))/SR*2*np.pi
    s=sat((sawp(ph)+sawp(ph*1.004+1)+.7*sawp(ph*1.498)+.5*sawp(ph*.5))*(1+.5*np.sin(2*np.pi*19*t)),3); p=int(SR/118); a=np.zeros(p+1); a[0]=1; a[p]=-.88; s=lfilter([1],a,s+filt(noise(d),(200,1800),'band')*.6)   # 管腔共振
    y=filt(s,(55,300),'band')+filt(s,(380,560),'band')*.9+filt(s,(900,1500),'band')*.5+filt(s,(2400,3600),'band')*.2
    P('serpent',tailfade(fit(verb(sat(norm(y)*np.minimum(1,np.minimum(t/.28,(d-t)/.5))**1.3,1.5),.3,1.0).mean(0),n),.2),.95)
    d=1.0; n=int(d*SR); t=t_(d); teeth=np.clip(np.sin(sweep(30,58,d,6))*4,-1,1)*.5+.5
    P('drill',(filt(sat(saw(138,d,(0,13,-9))*(.4+.6*teeth),2.5),(120,3000),'band')*.7+filt(noise(d),(1800,7500),'band')*(.25+.75*teeth)*.7+np.sin(sweep(2200,3050,d,6)+.6*np.sin(2*np.pi*58*t))*.16)*np.minimum(1,np.minimum(t/.06,(d-t)/.12)),.6)
    d=2.4; n=int(d*SR); t=t_(d); ph=np.cumsum(55*(1-.03*np.clip((t-1.9)/.5,0,1)))/SR*2*np.pi; s=sawp(ph)+sawp(ph*1.007+2)+sawp(ph*.994+4)+.8*sawp(ph*1.5+1)+.5*np.sin(ph*.5); k=np.minimum(1,t/.5)
    s=filt(s,240)*(1-k*.6)+filt(s,620)*k*.6+filt(s,1500)*.05*k; P('horn',tailfade(fit(verb(sat(s*np.minimum(1,np.minimum(t/.22,(d-t)/.55))*.8,1.6),.3,1.6).mean(0),n),.3),.95)
    d=1.2; n=int(d*SR); t=t_(d); y=np.zeros(n)
    for a,f0,f1,dd in((.0,2300,3900,.10),(.13,3900,2900,.07),(.24,3100,5200,.12),(.52,1800,4300,.16),(.72,4600,3500,.06),(.80,3500,4700,.08)): put(y,np.sin(sweep(f0,f1,dd,2)+2.2*np.sin(2*np.pi*f0*.251*t_(dd)))*io(dd,.012,.03),a,.5)
    y+=filt(noise(d),(2800,5600),'band')*(.5+.5*np.sin(2*np.pi*3.1*t+4))*np.clip(filt(noise(d),14)*30,0,1)*.7*io(d,.1,.3)+np.sin(2*np.pi*1244.5*t+3*np.sin(2*np.pi*.9*t))*np.sin(2*np.pi*137*t)*.10*io(d,.3,.4)
    P('alien',fit(verb(y,.4,1.1,9).mean(0),n)*io(d,.002,.2),.5)
    # --- 目标 / 界面 / 剧情 ---
    d=.7; n=int(d*SR); y=np.zeros(n)
    for a,f in((0,1174.7),(.09,1760),(.24,1174.7),(.33,1760),(.48,1174.7)): put(y,fmbell(f,.22,1.6,2.0,.09)+.3*np.sin(2*np.pi*f*2*t_(.22))*env(int(.22*SR),.001,.04),a,.8)
    P('core',y,.5)
    d=.8; n=int(d*SR); y=np.zeros(n)
    for i,f in enumerate((587.3,698.5,880)): dd=d-.02-i*.12; put(y,fmbell(f,dd,1.2,2.0,.2+.07*i)+.35*np.sin(2*np.pi*2*f*t_(dd))*env(int(dd*SR),.002,.12),i*.12,.7+.15*i)
    P('relay',tailfade(put(y,np.sin(2*np.pi*1760*t_(.5))*env(int(.5*SR),.004,.18)*.2,.25),.15),.5)
    d=.03; n=int(d*SR); t=t_(d); P('type',(np.sin(2*np.pi*2350*t)+.5*np.sin(2*np.pi*3900*t)+filt(noise(d),3000,'high')*.5)*env(n,.0004,.0035),.2)
    d=.8; n=int(d*SR); t=t_(d); y=np.sin(sweep(135,46,d,7))*env(n,.002,.20)*1.7+filt(noise(d),1100)*env(n,.001,.03)*1.3+filt(noise(d),(2500,9000),'band')*env(n,.0006,.02)*.7
    for f,dc,a in((1210,.16,.2),(1873,.2,.17),(2764,.12,.15),(3918,.16,.11),(5320,.09,.08)): y+=np.sin(2*np.pi*f*t+rng.random()*6)*env(n,.0008,dc)*a
    P('card',tailfade(fit(verb(sat(y,1.8),.22,.9).mean(0),n),.15),.95)
    d=1.2; n=int(d*SR); y=np.zeros(n); u=.105; put(y,taiko(60),0,1.); put(y,taiko(56),2*u,1.1); put(y,filt(noise(1.),4500,'high')*env(int(1.*SR),.001,.28),2*u,.25)   # 出击：D F A ↗ 停在 A
    for i,nn in enumerate(('D5','F5','A5')): put(y,brs(hz(nn),u if i<2 else d-2*u-.02),i*u,.55)
    for nn in('D3','A3','D4'): put(y,brs(hz(nn),d-2*u-.02),2*u,.36)
    P('mission',tailfade(fit(verb(y,.25,1.0).mean(0),n),.5),.8)
    d=2.4; n=int(d*SR); y=np.zeros(n); u=.14   # 过关：动机 D F A · G F G → D 大三和弦
    for a,nn,l in((0,'D5',1),(1,'F5',1),(2,'A5',2),(4,'G5',1),(5,'F5',1),(6,'G5',2)): put(y,brs(hz(nn),l*u*.97),a*u,.5); put(y,pluck(hz(nn)*2,.5,.4),a*u,.3)
    for a,l,ns in((0,4,'D3 A3 D4'),(4,2,'Bb2 F3 Bb3'),(6,2,'C3 G3 C4'),(8,9,'D3 A3 D4 Gb4')):
        for nn in ns.split(): put(y,brs(hz(nn),l*u*.98),a*u,.3)
    for nn,g in(('D6',.55),('A5',.4),('Gb5',.4)): put(y,brs(hz(nn),9*u),8*u,g)
    for i,nn in enumerate(('D6','Gb6','A6','D7')): put(y,pluck(hz(nn),1.2,.4),8*u+.03+i*.075,.3)
    for a,g in((0,.9),(4,.8),(6,.6),(7,.6),(8,1.2)): put(y,taiko(60),a*u,g)
    put(y,filt(noise(1.3),4200,'high')*env(int(1.3*SR),.001,.4),8*u,.3); P('clear',tailfade(fit(verb(y,.28,1.3).mean(0),n)*np.minimum(1,np.exp(-(t_(d)-1.5)/.6)),.35),.85)
    d=1.6; n=int(d*SR); t=t_(d); y=np.zeros(n)   # 败北：A F D 下行，末音下坠
    def dn(f,l,bend=0): m=int(l*SR); tt=np.arange(m)/SR; ph=np.cumsum(f*2**(-np.clip((tt-.4)/max(l-.4,.01),0,1)**2*bend/12))/SR*2*np.pi; return filt(sawp(ph)+sawp(ph*1.006+1)+.6*sawp(ph*.5+2),1500)*np.clip(np.minimum(tt/.02,(l-tt)/.08),0,1)
    for a,nn,l in((0,'A4',.31),(.3,'F4',.31),(.6,'D4',.98)): put(y,dn(hz(nn),l,2 if a>.5 else 0),a,.5)
    for a,nn,l in((0,'Bb2',.61),(0,'F3',.61),(.6,'D2',.98),(.6,'A2',.98),(.6,'Eb3',.98)): put(y,dn(hz(nn),l,2 if a>.5 else 0),a,.4)
    put(y,taiko(52),.6,1.2); put(y,np.sin(sweep(90,28,.9,3))*env(int(.9*SR),.01,.3),.62,.7); P('fail',tailfade(fit(verb(y,.3,1.2).mean(0),n)*np.exp(-np.maximum(0,t-.75)/.5),.3),.8)
    d=1.0; n=int(d*SR); y=np.zeros(n)
    for i,nn in enumerate(('D6','F6','G6','A6','C7','D7','A7')): a=i*.048; put(y,fmbell(hz(nn),d-a-.01,.9,2.0,.16+.03*i),a,.5+.05*i)
    for i in range(14): put(y,np.sin(2*np.pi*rng.choice((4699,5274,6272,7040,8372))*t_(.08))*env(int(.08*SR),.001,.02),rng.uniform(.15,.75),rng.uniform(.05,.14))
    P('unlock',tailfade(fit(verb(y,.25,.8).mean(0),n),.25),.45)
    d=3.0; n=int(d*SR); t=t_(d); b=.95; k=np.clip(t/b,0,1); i0=int(b*SR); m=n-i0; tt=np.arange(m)/SR   # 点灯：暖和弦涌起 → 大钟
    s=sum(saw(hz(nn),d,(0,6,-7),.4)*g for nn,g in(('D3',.9),('A3',.8),('D4',.8),('Gb4',.6),('A4',.5)))
    y=(filt(s,500)*(1-k)+filt(s,2600)*k)*k**1.8*np.exp(-np.maximum(0,t-b)/1.1)*.3+filt(noise(d),(2000,8000),'band')*k**4*np.clip((b+.02-t)/.02,0,1)*.25; bl=fit(filt(noise(d),(800,5000),'band'),m)*env(m,.001,.02)*.6+fit(np.sin(sweep(110,50,d-b,6)),m)*env(m,.002,.2)*.8
    for r,a,dc in((.5,.5,2.2),(1,.9,1.6),(1.25,.45,1.2),(1.5,.4,1.0),(2,.7,.9),(2.52,.3,.6),(3.01,.35,.5),(4.03,.22,.35),(5.41,.12,.22),(6.8,.07,.15)): bl+=np.sin(2*np.pi*146.8*r*tt+rng.random()*6)*np.exp(-tt/dc)*a*(1+.15*np.sin(2*np.pi*(.9+r*.7)*tt))*np.minimum(1,tt/.002)
    y[i0:]+=bl*.9; P('lamp',tailfade(fit(verb(y,.3,2.2).mean(0),n),.6),.9)
    d=.7; n=int(d*SR); y=np.zeros(n); put(y,filt(noise(.012),(1500,5000),'band')*env(int(.012*SR),.0005,.003),0); put(y,sat(filt(noise(.09),(600,3200),'band')*2,2)*io(.09,.003,.01)*.45,.015); put(y,filt(noise(.01),(1500,5000),'band')*env(int(.01*SR),.0005,.003),.11,.8)
    dd=d-.14; m=int(dd*SR); kk=np.linspace(0,1,m); put(y,(np.sin(sweep(2900,1050,dd,1.5)+.5*np.sin(2*np.pi*27*t_(dd)))+filt(noise(dd),(1500,6000),'band')*.5*kk)*kk**1.6*np.minimum(1,(1-kk)*40),.14,.8); P('support',y,.55)
# ---------------- 新增音乐：boss / final / calm / dawn ----------------
def kit(heavy=0):
    K={}; K['kick']=sat(np.sin(sweep(170,44 if not heavy else 40,.32,8))*env(int(.32*SR),.001,.10 if not heavy else .12)+filt(noise(.32),3000,'high')*env(int(.32*SR),.0005,.004)*.4,2 if not heavy else 2.6)
    K['sn']=sat(filt(noise(.3),(900,8000),'band')*env(int(.3*SR),.001,.075)*1.2+np.sin(sweep(260,170,.3))*env(int(.3*SR),.001,.06)+(filt(noise(.3),(180,900),'band')*env(int(.3*SR),.001,.05)*.8 if heavy else 0),1.8)
    K['hh']=filt(noise(.09),7500,'high')*env(int(.09*SR),.0005,.018); K['oh']=filt(noise(.3),7000,'high')*env(int(.3*SR),.001,.09); K['crash']=filt(noise(2.4),4200,'high')*env(int(2.4*SR),.001,.6)
    K['shk']=filt(noise(.07),(5000,11000),'band')*env(int(.07*SR),.006,.014); return K
def tom(f): return sat(np.sin(sweep(f*1.7,f,.7,8))*env(int(.7*SR),.001,.20)*1.4+filt(noise(.7),500)*env(int(.7*SR),.001,.05),1.6)
def bass(f,d,cut=900): x=saw(f,d,(0,9,-9)); n=len(x); return sat(filt(x,cut)*env(n,.004,.12,.35)+np.sin(2*np.pi*f*t_(d))*env(n,.004,.2,.5)*.8,1.8)
def stab(f,d): x=saw(f,d,(0,7,-7)); return filt(x,3000)*env(len(x),.006,.07)
def sym(n,a,r): t=np.arange(n)/SR; return np.clip(np.minimum(t/a,(n/SR-t)/r),0,1)
def strs(f,d,cut=2800,a=.09,r=.14): x=saw(f,d,(0,8,-8,15),.6); return filt(x,cut)*sym(len(x),a,r)
def pad(f,d,cut=1500,a=.14): x=saw(f,d,(0,6,-7,11),.5); return filt(x,cut)*sym(len(x),a,a)
def choir(f,d,a=.22): x=saw(f,d,(0,9,-8,14,-13),.8); return (filt(x,(500,900),'band')+filt(x,(950,1350),'band')*.6+filt(x,(2400,3200),'band')*.25)*sym(len(x),a,.3)   # “啊”
def flute(f,d): # 箫 / 笛：正弦 + 少量泛音 + 气声，延迟颤音
    n=int(d*SR); t=t_(d); ph=np.cumsum(f*(1+.006*np.sin(2*np.pi*5.1*t)*np.clip((t-.25)/.3,0,1)))/SR*2*np.pi; br=filt(noise(d),(f*1.5,min(f*6,9000)),'band')
    return (np.sin(ph)+.28*np.sin(2*ph)+.10*np.sin(3*ph)+.04*np.sin(4*ph)+br*.09)*np.clip(np.minimum(t/.07,(d-t)/.12),0,1)*(.8+.2*np.exp(-t/.3))
def sine(f,d,a=.3): return np.sin(2*np.pi*f*t_(d))*sym(int(d*SR),a,a)
def seq(M,bus,fn,notes,t0,q,g=1,pan=0,up=0,leg=.98):
    for a,nn,d in notes: M.add(bus,fn(hz(nn)*2**up,d*q*leg),t0+a*q,g,pan)
def trem(M,notes,t0,q,g,up=1,step=.25): # 古筝摇指：把长音拆成一串拨弦
    for a,nn,d in notes:
        for j in range(int(round(d/step))): M.add('pk',pluck(hz(nn)*2**up,.45,.4),t0+(a+j*step)*q,g*(1 if j%2==0 else .7),.4*(-1)**j)
def groove(M,K,t,s16,kicks,snares,hat=1,oh=1):
    for i in range(16):
        if i in kicks: M.add('dr',K['kick'],t+i*s16,.95)
        if i in snares: M.add('dr',K['sn'],t+i*s16,.75)
        if hat: M.add('dr',K['hh'],t+i*s16,(.34 if i%2==0 else .18)*hat,.3)
        if oh and i%4==2: M.add('dr',K['oh'],t+i*s16,.20*oh,-.3)
def mixdown(M,buses,q=None,pumped=(),dec=1.7,seed=3,depth=.45):
    k=np.arange(M.n+SR*4)/SR; pump=1-depth*np.exp(-(k%q)/.09) if q else 1; y=np.zeros((2,M.n))
    for bus,g,vb in buses:
        if bus not in M.b: continue
        x=M.b[bus]; x=x*pump if bus in pumped else x; x=verb(x,vb,dec,seed)[:, :x.shape[1]] if vb else x; y+=M.wrap(x)*g
    return y
def master2(x,g=1.0): # 同 master，但高通按“循环延拓”来滤，接缝处不留滤波器瞬态
    p=SR; x=np.stack([filt(np.concatenate([c[-p:],c]),28,'high')[p:] for c in x]); x=x/np.sqrt((x**2).mean())*.17*g; return np.tanh(x*1.25)*.86
def riser(d,g=1.): n=int(d*SR); k=np.linspace(0,1,n); return filt(noise(d),(1800,9000),'band')*k**2.2*g*np.minimum(1,(1-k)*60)
def boss():
    bpm=160; q=60/bpm; bar=q*4; s16=q/4; bars=40; M=Mix(bars*bar); K=kit(1)
    CHS=['Dm Dm Eb Dm Dm Dm F Eb','Dm Dm Bb C Dm Dm Eb A','Gm Gm Dm Dm Bb Bb A A','Dm Dm Bb C Dm F Eb A','Bb C Dm Dm Bb C A A']
    riff=[0,0,12,0,0,10,0,0,12,0,0,7,0,10,12,0]; acc=(0,3,6,8,11,14); pat=[0,1,2,1,0,1,2,1,0,1,2,1,0,2,1,2]
    for b in range(bars):
        t=b*bar; sec=b//8; c=CHS[sec].split()[b%8]; tri=chord(c); half=sec==2; f0=fq(tri[0],41)
        if half: # 半速段：太鼓 + 古筝琶音
            groove(M,K,t,s16,(0,10),(8,),0,0)
            for i in acc: M.add('tk',taiko(50 if i in(0,8) else 58),t+i*s16,.9 if i in(0,8) else .5,.3*(-1)**i)
            for i in range(0,16,2): M.add('dr',K['hh'],t+i*s16,.22,.3)
            sc=sorted(fq(nn,294)*o for nn in tri for o in(1,2))
            for i,j in enumerate([0,1,2,3,4,5,4,3,2,3,4,5,4,3,2,1]): M.add('pk',pluck(sc[j],.6,.4),t+i*s16,.24*(1.2 if i%4==0 else .85),.45*(-1)**i)
            for nn in(tri[0],tri[2]): M.add('ld',brs(fq(nn,110),bar*.98),t,.22)
            for j,nn in enumerate(tri): M.add('ch',choir(fq(nn,196),bar*1.02),t,.16,(j-1)*.6)
        else:
            groove(M,K,t,s16,(0,4,8,12,14) if sec<3 else (0,2,4,6,8,10,12,14,15),(4,12))
            if sec>=3 or b%2: M.add('dr',K['sn'],t+15*s16,.38)
            if b%4==0:
                for i in(0,1.5,3): M.add('tk',taiko(58),t+i*q,1.0)
            for i in range(16): f=fq(tri[pat[i]],247); M.add('st',stab(f,s16*1.5)+(stab(f*2,s16*1.5)*.6 if sec>=3 else 0),t+i*s16,.25*(1.3 if i in acc else .8),-.4 if i%2 else .4)
            if sec in(0,3,4):
                for i in((0,3,6) if b%2==0 else (0,3,6,8,11,14)): M.add('bl',brs(fq(tri[0],82),s16*2.2)+brs(fq(tri[-1],110),s16*2.2)*.8,t+i*s16,.34)
            if sec==0:
                for i,j in zip(acc,(0,2,0,1,2,0)): M.add('pk',pluck(fq(tri[j],440),.6,.4),t+i*s16,.28,.4*(-1)**i)
        if b%8==7:
            for i,f in enumerate((200,200,160,160,130,130,100,100)): M.add('dr',tom(f),t+q*2+i*s16,.8,(i-4)*.1)
            if half:
                for i in range(16): M.add('dr',K['sn'],t+q*2+i*s16/2,.16+.035*i)
                M.add('fx',riser(bar*2,.5),t-bar)
        if b%8==0: M.add('dr',K['crash'],t,.45)
        for i in range(16): # 低音：十六分连奏的 riff
            if half and i not in acc: continue
            M.add('bs',bass(f0 if half else f0*2**(riff[i]/12),s16*(1.8 if half else .92),1100 if i in acc else 600),t+i*s16,.62*(1 if i in acc else .72))
        for j,nn in enumerate(tri): M.add('pd',pad(fq(nn,165),bar*1.02,1500 if not half else 2200),t,.16,(j-1)*.5)
    TH=[(0,'A4',.5),(.5,'A4',.5),(1,'D5',1.5),(2.5,'Eb5',.5),(3,'D5',1),(4,'A4',.5),(4.5,'A4',.5),(5,'D5',1.5),(6.5,'F5',.5),(7,'E5',1),(8,'F5',1.5),(9.5,'D5',.5),(10,'Bb4',1),(11,'D5',1),(12,'E5',1.5),(13.5,'C5',.5),(14,'G5',2),
        (16,'A5',.5),(16.5,'A5',.5),(17,'D6',1.5),(18.5,'C6',.5),(19,'A5',1),(20,'G5',.5),(20.5,'F5',.5),(21,'G5',1),(22,'A5',2),(24,'Bb5',1.5),(25.5,'G5',.5),(26,'Eb5',1),(27,'G5',1),(28,'A5',1),(29,'Db6',1),(30,'E6',2)]
    CL=[(0,'D5',1),(1,'F5',1),(2,'Bb5',2),(4,'E5',1),(5,'G5',1),(6,'C6',2),(8,'D6',3),(11,'C6',.5),(11.5,'A5',.5),(12,'A5',2),(14,'F5',1),(15,'A5',1),(16,'Bb5',1),(17,'D6',1),(18,'F6',2),(20,'E6',1),(21,'D6',1),(22,'C6',2),(24,'Db6',3),(27,'E6',1),(28,'E6',2),(30,'Db6',1),(31,'E6',1)]
    seq(M,'ld',brs,TH,8*bar,q,.40); seq(M,'ld',brs,TH,24*bar,q,.40); seq(M,'ld',brs,TH,24*bar,q,.16,up=-1); trem(M,[x for x in TH if x[2]>=1],24*bar,q,.15)
    seq(M,'ld',brs,CL,32*bar,q,.40); seq(M,'ld',brs,CL,32*bar,q,.16,up=-1); trem(M,[x for x in CL if x[2]>=1],32*bar,q,.15)
    y=mixdown(M,(('dr',.95,0),('tk',.9,.25),('bs',.88,0),('st',.9,.25),('pd',.9,.3),('pk',.9,.35),('ld',.85,.3),('bl',.85,.2),('ch',.9,.4),('fx',.8,.3)),q,('bs','pd','st','ch'))
    loopout(master2(y,1.0),'boss','112k')
def final():
    bpm=150; q=60/bpm; bar=q*4; s16=q/4; bars=40; M=Mix(bars*bar); K=kit(1)
    CHS=['Dm Dm Bb C Dm Dm Gm A','Dm C Bb A Dm C Bb A','Bb C Dm Dm Bb C A A','D D G A D D G A','Bb C D D Bb C A A']
    pat=[0,2,1,2,0,2,1,2,0,2,1,2,0,1,2,1]; MJ=[(a,maj(nn),d) for a,nn,d in MOTIF]
    for b in range(bars):
        t=b*bar; sec=b//8; c=CHS[sec].split()[b%8]; tri=chord(c); f0=fq(tri[0],41); k=b%8
        if sec==0: # 绝境：太鼓 3+3+2、低弦脉动、合唱
            for i in(0,6,12): M.add('tk',taiko(50 if i==0 else 58),t+i*s16,1.0 if i==0 else .6,.25*(-1)**(i//6))
            for i in range(8): M.add('st',stab(fq(tri[0],73),s16*2.4)+stab(fq(tri[-1],110),s16*2.4)*.6,t+i*2*s16,.34*(1.2 if i in(0,3,6) else .75))
            if k%4==0: M.add('bell',fmbell(hz('D4'),3.2,2.2,3.5,1.1)+fmbell(hz('D3'),3.2,1.5,2.0,1.4)*.7,t,.5)
        else:
            if sec==1: groove(M,K,t,s16,(0,3,6,8,11,14),(4,12))
            elif sec==2:
                groove(M,K,t,s16,(0,4,8,12) if k<4 else (0,2,4,6,8,10,12,14),(4,12) if 4<=k<6 else (),.8 if k<6 else 0,0)
                for i in(0,6,12): M.add('tk',taiko(54),t+i*s16,.8)
                if k>=6:
                    for i in range(32): M.add('dr',K['sn'],t+i*s16/2,.10+.011*(i+32*(k-6)))
            else: groove(M,K,t,s16,(0,4,8,12,14) if sec==3 else (0,2,4,6,8,10,12,14),(4,12)); M.add('dr',K['sn'],t+15*s16,.3)
            if k%4==0 and sec!=2:
                for i in(0,1.5,3): M.add('tk',taiko(56),t+i*q,.95)
            for i in range(8): M.add('bs',bass(f0*(2 if i in(3,6) else 1),s16*1.84,900),t+i*2*s16,.62)
            for i in range(16): f=fq(tri[pat[i]],247 if sec<3 else 294); M.add('st',stab(f,s16*1.5)+(stab(f*2,s16*1.5)*.5 if sec>=3 else 0),t+i*s16,.24*(1.25 if i%4==0 else .85),-.4 if i%2 else .4)
            if sec in(1,3,4):
                for i,nn in enumerate((tri+tri[::-1]+tri)[:8]): M.add('pk',pluck(fq(nn,587),.7,.4),t+i*2*s16,.22,.4*(-1)**i)
        if k==0 and sec>0: M.add('dr',K['crash'],t,.42 if sec!=3 else .6)
        if k==7 and sec in(2,4):
            for i,f in enumerate((200,200,160,160,130,130,100,100)): M.add('dr',tom(f),t+q*2+i*s16,.8,(i-4)*.1)
        if k==6 and sec==2: M.add('fx',riser(bar*2,.55),t)
        for j,nn in enumerate(tri): M.add('pd',pad(fq(nn,165),bar*1.02,1300 if sec==0 else 1700),t,.15,(j-1)*.5); M.add('ch',choir(fq(nn,196 if sec<3 else 294),bar*1.03),t,(.20,.13,.17,.20,.18)[sec]*(1+.5*(sec==2)*k/7),(j-1)*.6)
    seq(M,'ld',brs,MOTIF,0,q,.34,up=-1); trem(M,[x for x in MOTIF if x[2]>=2],0,q,.12,up=0,step=.5)                       # 0：动机，低铜管
    seq(M,'hs',strs,[(0,'A5',4),(4,'G5',4),(8,'F5',4),(12,'E5',4),(16,'D6',4),(20,'C6',4),(24,'Bb5',4),(28,'A5',2),(30,'Db6',2)],8*bar,q,.26,-.2)   # 1：悲叹下行
    seq(M,'ld',brs,[(0,'D5',1.5),(1.5,'F5',.5),(2,'A5',2),(8,'D5',1.5),(9.5,'F5',.5),(10,'Bb5',2),(16,'D5',1.5),(17.5,'F5',.5),(18,'A5',2),(20,'G5',1),(21,'F5',1),(22,'G5',2),(24,'F5',2),(26,'D5',2),(28,'E5',4)],8*bar,q,.32)
    seq(M,'ld',brs,[(0,'D5',2),(2,'F5',2),(4,'E5',2),(6,'G5',2),(8,'F5',2),(10,'A5',2),(12,'A5',4),(16,'F5',2),(18,'Bb5',2),(20,'G5',2),(22,'C6',2),(24,'A5',2),(26,'Db6',2),(28,'E6',4)],16*bar,q,.36)   # 2：攀升
    seq(M,'ld',brs,MJ,24*bar,q,.42); seq(M,'ld',brs,MJ,24*bar,q,.18,up=-1); trem(M,[x for x in MJ if x[2]>=1],24*bar,q,.15); seq(M,'hs',strs,[(a*4,nn,4) for a,nn in enumerate('A5 A5 B5 A5 Gb5 A5 B5 Db6'.split())],24*bar,q,.2,.2)   # 3：大调动机
    HL=[(0,'F5',1.5),(1.5,'D5',.5),(2,'F5',1),(3,'Bb5',1),(4,'G5',1.5),(5.5,'E5',.5),(6,'G5',1),(7,'C6',1),(8,'D6',3),(11,'A5',1),(12,'Gb5',2),(14,'A5',2),(16,'F5',1.5),(17.5,'D5',.5),(18,'F5',1),(19,'Bb5',1),(20,'G5',1.5),(21.5,'E5',.5),(22,'G5',1),(23,'C6',1),(24,'Db6',3),(27,'E6',1),(28,'E6',2),(30,'Db6',1),(31,'A5',1)]
    seq(M,'ld',brs,HL,32*bar,q,.42); seq(M,'ld',brs,HL,32*bar,q,.18,up=-1); trem(M,[x for x in HL if x[2]>=1],32*bar,q,.15)
    y=mixdown(M,(('dr',.95,0),('tk',.95,.3),('bs',.88,0),('st',.9,.25),('pd',.9,.3),('pk',.9,.35),('ld',.85,.3),('hs',.9,.35),('ch',.95,.45),('bell',.9,.5),('fx',.8,.3)),q,('bs','pd','st','ch'),2.0,4)
    loopout(master2(y,1.0),'final','112k')
def calm():
    bpm=66; q=60/bpm; bar=q*4; s8=q/2; bars=16; M=Mix(bars*bar); r2=np.random.default_rng(11)
    CH='Dm Dm BbM7 C Dm Dm Gm A Dm F BbM7 C Gm A Dm Dm'.split()
    for b,c in enumerate(CH):
        t=b*bar; tri=chord(c)
        for j,nn in enumerate(tri): M.add('pd',pad(fq(nn,123),bar*1.25,820,1.1),t,.26,(j-1.2)*.45)
        M.add('pd',pad(fq(tri[0],61),bar*1.25,420,1.1),t,.30); M.add('sb',sine(fq(tri[0],41),bar,.5),t,.30)
        ar=[fq(tri[0],98),fq(tri[2],147),fq(tri[0],196),fq(tri[1],196),fq(tri[2],294),fq(tri[1],196),fq(tri[0],196),fq(tri[2],147)]
        for i,f in enumerate(ar):
            if (b<4 and i not in(0,4)) or (b%2 and i in(5,7)) or b==15 and i>3: continue
            M.add('ar',pluck(f,2.6,.55),t+i*s8,.24 if b>=4 else .3,.35*(-1)**i)
    P1=MOTIF[:9]; P2=[(a-16,nn,d) for a,nn,d in MOTIF[9:]]
    for a,nn,d in P1: M.add('pk',pluck(hz(nn),3.0,.5),a*q,.5,.15); M.add('pk',pluck(hz(nn)/2,3.0,.5),a*q+.012,.2,-.3)   # 1：古筝独奏动机
    seq(M,'fl',flute,P2,4*bar,q,.42,-.1)                                                                                        # 2：箫作答
    seq(M,'fl',flute,P1,8*bar,q,.42,-.1)                                                                                        # 3：箫奏动机
    seq(M,'fl',flute,[(0,'D6',3),(3,'C6',1),(4,'A5',2),(6,'G5',1),(7,'E5',1),(8,'F5',1),(9,'D5',5)],12*bar,q,.42,-.1)             # 4：收束
    for a,nn in((12,'A4'),(13,'D5'),(14,'A5')): M.add('pk',pluck(hz(nn),3.0,.5),12*bar+a*q,.4,.2)
    for i in range(14): # 水滴
        a=r2.uniform(0,bars*bar); f=hz(r2.choice(['D6','F6','G6','A6','C7','D7'])); x=np.sin(2*np.pi*f*t_(.7))*env(int(.7*SR),.002,.16); p=r2.uniform(-.7,.7)
        for e in range(3): M.add('dp',x,a+e*q*.75,.07*.5**e,p*(-1)**e)
    for b in(0,8): M.add('bell',fmbell(hz('D4'),3.5,1.6,3.5,1.3),b*bar,.16)
    lfo=(.5-.5*np.cos(2*np.pi*np.arange(M.n)/(4*bar*SR)))**2; M.add('sea',np.stack([filt(noise(bars*bar),(180,1500),'band')[:M.n]*lfo,filt(noise(bars*bar),(180,1500),'band')[:M.n]*lfo]),0,.11)   # 潮声
    y=mixdown(M,(('pd',.8,.4),('sb',.8,0),('ar',.9,.5),('pk',1,.5),('fl',1,.5),('dp',1,.6),('bell',1,.5),('sea',1,.2)),None,(),2.8,5)
    loopout(master2(y,.62),'calm','96k')
def dawn():
    bpm=88; q=60/bpm; bar=q*4; s8=q/2; s16=q/4; bars=28; M=Mix(bars*bar); K=kit()
    CH='BbM7 BbM7 C A D D G A D D G A Bm G D A G A D D G A D D G A D D'.split(); MJ=[(a,maj(nn),d) for a,nn,d in MOTIF]
    for b,c in enumerate(CH):
        t=b*bar; tri=chord(c); sec=0 if b<4 else 1 if b<12 else 2 if b<18 else 3 if b<26 else 4; f0=fq(tri[0],41); k=b-(0,4,12,18,26)[sec]
        if sec<4:
            for j,nn in enumerate(tri): M.add('pd',pad(fq(nn,130),bar*1.12,(800,1300,1800,2300)[sec],.5),t,(.24,.22,.2,.18)[sec],(j-1.2)*.5)
            M.add('sb',sine(f0,bar,.25),t,.3 if sec<3 else .1)
        if sec in(1,2):
            for i,j in enumerate([0,2,1,2,0,2,1,2]):
                if sec==1 and k<4 and i%2: continue
                M.add('ar',pluck(fq(tri[j],294 if i%4 else 147),1.6,.5),t+i*s8,.26,.4*(-1)**i)
            if k%2==0: M.add('tk',taiko(54),t,.5 if sec==1 else .8)
            if sec==1 and k>=4 or sec==2:
                for i in range(8): M.add('dr',K['shk'],t+i*s8,.16 if i%2 else .1,.4)
                for j,nn in enumerate(tri): M.add('st',strs(fq(nn,294),bar*1.02,2400,.4,.3),t,.11 if sec==1 else .13,(j-1)*.6)
        if sec==2:
            v=.6+.4*k/5; M.add('dr',K['kick'],t,.8*v); M.add('dr',K['kick'],t+10*s16,.6*v); M.add('dr',K['sn'],t+8*s16,.5*v)
            for nn in(tri[0],tri[-1]): M.add('bl',brs(fq(nn,110),bar*.99),t,.16*v)
            if k==5:
                for i in range(16): M.add('dr',K['sn'],t+q*2+i*s16/2,.10+.035*i)
                for i,f in enumerate((180,150,120,95)): M.add('dr',tom(f),t+q*3+i*s16,.7,(i-2)*.2)
                M.add('fx',riser(bar,.4),t)
        if sec==3:
            groove(M,K,t,s16,(0,6,8,10),(4,12),.0,0)
            for i in range(8): M.add('dr',K['hh'],t+i*s8,.3 if i%2==0 else .2,.3); M.add('bs',bass(f0*(2 if i in(3,7) else 1),s8*.9,800),t+i*s8,.55)
            for i,j in enumerate([0,1,2,1,0,2,1,2,0,1,2,1,0,2,1,2]): M.add('ar',pluck(fq(tri[j],294 if i%4 else 587),.9,.45),t+i*s16,.2*(1.2 if i%4==0 else .8),.45*(-1)**i)
            for j,nn in enumerate(tri): M.add('ch',choir(fq(nn,294),bar*1.03),t,.2,(j-1)*.6); M.add('st',strs(fq(nn,587),bar*1.02,3000,.3,.3),t,.10,(1-j)*.6)
            if k%4==0: M.add('dr',K['crash'],t,.5)
            if k%2==0: M.add('bell',fmbell(fq(tri[0],587),3,1.4,3.5,.9),t,.2); M.add('tk',taiko(54),t,.9)
            if k==7:
                for i,f in enumerate((190,190,150,150,120,120,95,95)): M.add('dr',tom(f),t+q*2+i*s16,.75,(i-4)*.1)
    seq(M,'pk',lambda f,d: pluck(f,max(d,1.2)*1.4,.5),MOTIF[:9],0,q,.5,.15); seq(M,'pk',lambda f,d: pluck(f,max(d,1.2)*1.4,.5),MOTIF[:9],.012,q,.2,-.3,up=-1)   # 引子：古筝奏小调动机，落在 Bbmaj7 上
    seq(M,'fl',flute,MJ,4*bar,q,.4,-.1)                                                                                                                  # 天亮：箫奏大调动机
    seq(M,'hs',lambda f,d: strs(f,d,3000,.2,.25),[(0,'Gb5',2),(2,'D5',1),(3,'Gb5',1),(4,'G5',2),(6,'B5',2),(8,'A5',3),(11,'Gb5',1),(12,'E5',2),(14,'A5',2),(16,'B5',2),(18,'D6',2),(20,'Db6',2),(22,'E6',2)],12*bar,q,.34)
    seq(M,'ld',brs,MJ,18*bar,q,.40); seq(M,'ld',brs,MJ,18*bar,q,.18,up=-1); seq(M,'fl',flute,MJ,18*bar,q,.25,-.2,up=1); trem(M,[x for x in MJ if x[2]>=2],18*bar,q,.13,step=.5)   # 全奏
    t=26*bar; dk=lambda x,tau: x*np.exp(-np.arange(len(x))/SR/tau)                                                                                          # 尾声：D 大三和弦长鸣 + 钟
    M.add('dr',K['crash'],t,.6); M.add('tk',taiko(50),t,1.1); M.add('bell',fmbell(hz('D5'),3.8,1.6,3.5,1.6)+fmbell(hz('D4'),3.8,1.2,2.0,1.8)*.8,t,.42); M.add('sb',sine(hz('D2'),bar*2,.3),t,.3)
    for j,nn in enumerate(('D3','A3','D4','Gb4','A4','D5')): M.add('pd',dk(pad(hz(nn),bar*2.05,2200,.05),2.6),t,.22,(j-2.5)*.3); M.add('ar',pluck(hz(nn)*2,2.6,.5),t+.05+j*.07,.3,(j-2.5)*.3)
    for nn,g in(('D6',.34),('A5',.24),('Gb5',.24),('D4',.2)): M.add('ld',dk(brs(hz(nn),bar*1.9),1.8),t,g)
    for a,nn in((4,'D5'),(5,'Gb5'),(6,'A5')): M.add('pk',pluck(hz(nn),3.0,.5),t+a*q,.42,.2)
    lfo=(.5-.5*np.cos(2*np.pi*np.arange(M.n)/(bars*bar*SR/2)))**2*np.clip(1.6-np.arange(M.n)/(12*bar*SR),0,1); M.add('sea',np.stack([filt(noise(bars*bar),(180,1500),'band')[:M.n]*lfo,filt(noise(bars*bar),(180,1500),'band')[:M.n]*lfo]),0,.08)
    y=mixdown(M,(('dr',.9,.1),('tk',.9,.3),('bs',.85,0),('pd',.85,.35),('sb',.8,0),('ar',.9,.45),('pk',1,.5),('fl',1,.45),('st',.9,.4),('hs',.9,.4),('ld',.85,.35),('bl',.85,.3),('ch',.95,.45),('bell',1,.5),('fx',.8,.3),('sea',1,.2)),q,('bs',),2.4,6,.3)
    loopout(master2(y,.85),'dawn','96k')
{'sfx':sfx,'battle':battle,'hangar':hangar,'boss':boss,'final':final,'calm':calm,'dawn':dawn}[sys.argv[1]]()
