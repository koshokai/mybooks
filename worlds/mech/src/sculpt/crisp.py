"""封面质感：平整漆面、沿边压线、细深拼缝、棱边露亮；机械件暗金属"""
from hero import *
import hero
class CP(HP):
    """ed（离棱边多远）由烘焙时算好塞进来；seam 竖缝斜着走，不再像砌砖"""
    sw=.016; sd=.030; sk=.90; ed=None; rim=.115; metal=0
    def seam(s,P):
        e=np.full(len(P),9.,F); b=np.full(len(P),.5,F); bd=np.full(len(P),9.,F); s._ce=None
        for p,n in s.cuts: e=np.minimum(e,np.abs((P-p)@n))
        if s.cell:
            c=s.cell; q=P/np.array([c,c*.86,c*1.25],F)+s.seed*.37; row=np.floor(q[:,1]); sg=np.where(_hv(row,s.seed+9)>.5,.30,-.22); q=q+np.stack([_hv(row,s.seed)+sg*(q[:,1]-row),0*row,_hv(row,s.seed+5)-sg*.8*(q[:,1]-row)],1)
            i=np.floor(q); f=q-i; g=np.minimum(f,1-f)*np.array([c,c*.86,c*1.25],F); b=_hv(i[:,0]*3.1+i[:,1]*7.7+i[:,2]*13.3,s.seed); b2=_hv(i[:,0]*5.1+i[:,1]*2.7+i[:,2]*3.3,s.seed+2)
            e=np.minimum(e,np.where(b2>.35,g[:,1],9)); e=np.minimum(e,np.where(b2<.70,g[:,0],9)); e=np.minimum(e,np.where(b2>.25,g[:,2],9)); bd=np.sort(np.abs(g-.13),1); bd=np.sqrt(bd[:,0]**2+bd[:,1]**2); s._ce=(f-.5)*np.array([c,c*.86,c*1.25],F)
        return e,b,bd
    def disp(s,P,A=None):
        e,b,bd=s.seam(P); d=s.sd*np.exp(-(e/s.sw)**2)+.016*(b>.66)*sm(.055,.075,e)*(b<.84)
        return d
    def paint(s,P,cv,A=None):
        e,b,bd=s.seam(P); ce=s._ce; ed=s.ed if s.ed is not None and len(s.ed)==len(P) else np.full(len(P),9.,F); n=fbm(P,.8,s.seed+3,3); n2=fbm(P,6.5,s.seed+4,3); n3=noise(P,2.1,s.seed+8); col=np.tile(s.col,(len(P),1))
        if s.col2 is not None:
            col=np.where((b<s.k2)[:,None],s.col2,col); col=np.where(((b>s.k2)&(b<s.k2+.20))[:,None],col*.62,col)
        for p,nn,w,c in s.stripe: col=np.where((np.abs((P-C(*p))@C(*(np.array(nn)/np.linalg.norm(nn))))<w)[:,None],C(*c),col)
        col=col*(.90+.18*n)[:,None]
        # 压线：离棱边 rim 处一圈细槽，外沿更亮
        r=s.rim; 
        if r: ln=np.exp(-((ed-r)/.0125)**2); col=col*(1+.10*(ed<r))[:,None]
        else: ln=0*ed
        # 小细节：百叶槽、沉头螺钉
        if ce is not None and s.bolts:
            sl=(b>.90)&(np.abs(ce[:,0])+np.abs(ce[:,2])<.36)&(np.abs(ce[:,1])<.17); v=sl*(np.abs(((ce[:,1]+.17)/.085)%1-.5)<.24); col=col*(1-.85*v)[:,None]
            k=(b>.35)&(b<.80); col=col*(1-k*(.75*np.exp(-((bd-.036)/.011)**2)+.35*sm(.022,.012,bd)))[:,None]
        for ce_,u,v,w_,h_,im,cc in s.decal:
            q=P-C(*ce_); u=C(*u); v=C(*v); x=(q@u)/w_+.5; y=.5-(q@v)/h_; o=(x>0)&(x<.999)&(y>0)&(y<.999)&(np.abs(q@np.cross(u,v))<.5); al=np.zeros(len(P),F); al[o]=im[(y[o]*im.shape[0]).astype(int),(x[o]*im.shape[1]).astype(int)]; col=mixc(col,C(*cc),al*(.97-.25*(n2>.66)))
        # 棱边：一线亮钢，零星磕碰露底漆
        cvn=np.clip(cv,0,1); w=np.clip(sm(.16,.44,cvn*(.62+.8*n2))*s.wear*1.7,0,1); col=mixc(col,s.edge,w); ch=sm(.60,.66,noise(P,7.5,s.seed+31)*.6+n2*.4+.10*np.clip(1-ed/.16,0,1))*sm(.20,.05,ed)*sm(.44,.56,n3)*s.wear*1.3; col=mixc(col,C(.060,.056,.054),np.clip(ch,0,.85))
        # 缝里黑，缝边积灰往下淌
        st=noise((P*C(5.,.5,5.)).astype(F),1.,s.seed+23); gr=s.grime*(.42*np.exp(-(e/.10)**2)*n2+.30*sm(.55,.85,st)*sm(.35,.65,n3)+.22*sm(.50,.72,n)); col=col*(1-np.clip(gr,0,.6))[:,None]
        dk=np.maximum(s.sk*np.exp(-(e/(s.sw*1.15))**2),.78*ln); col=col*(1-dk)[:,None]
        return col,np.clip(s.r+.16*(n2-.5)+.20*gr+.2*ch-.10*w,.16,.95),np.zeros(len(P),F)
def _hv(x,s): v=np.sin(x*12.9898+s*78.233)*43758.5453; return (v-np.floor(v)).astype(F)
def mk(col,seed,cell0,edge=(.86,.875,.90),**k):
    rim=k.pop('rim',.115); m=CP(col,k.pop('cell',cell0),seed=seed,**{'wear':.5,'rust':0,'rough':.37,'grime':.8,'bolts':1,**k}); m.edge=C(*edge); m.rim=rim; return m
WHT=(.455,.478,.515); GRY=(.088,.104,.130); SLT=(.030,.041,.066); IRON=(.040,.043,.049)
def WT(s,**k): return mk(WHT,s,1.5,**{'col2':GRY,'k2':.10,**k})
def GR(s,**k): return mk(GRY,s,1.0,edge=(.46,.48,.51),**{'rough':.46,**k})
def NV(s,**k): return mk(SLT,s,1.2,edge=(.34,.38,.46),**{'rough':.38,'grime':.3,**k})
def FM(s=9.,**k): return mk(IRON,s,.62,edge=(.30,.31,.33),**{'rough':.40,'grime':.3,'rim':.06,'wear':.7,**k})
def AM(s=1.): return mk((.70,.235,.010),s,0,edge=(.95,.60,.22),rim=.07,bolts=0,grime=.3)
def hull(p,k=.03): return hero._h0(p,max(k*.55,.010))
