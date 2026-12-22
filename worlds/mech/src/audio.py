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
{'sfx':sfx,'battle':battle,'hangar':hangar}[sys.argv[1]]()
