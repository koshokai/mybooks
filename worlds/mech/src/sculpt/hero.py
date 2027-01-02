from armor import *
W1=(.52,.565,.62); W2=(.215,.25,.30); NVY=(.038,.058,.098); AMB=(.72,.21,.004)
class HP(Plate): sw=.014; sd=.032; sk=.62
def WT(s,**k): return HP(W1,k.pop('cell',1.65),wear=k.pop('wear',.5),rust=.0,seed=s,rough=.40,grime=.6,col2=W2,k2=.13,**k)
def GR(s,**k): return HP(W2,k.pop('cell',1.1),wear=.5,rust=.05,seed=s,rough=.42,grime=.45,**k)
def NV(s,**k): return HP(NVY,k.pop('cell',1.2),wear=.6,rust=.02,seed=s,rough=.34,grime=.3,**k)
def AM(s=1.): return Plate(AMB,0,wear=.35,rust=.05,seed=s,rough=.4,bolts=0)
_h0=hull
def hull(p,k=.03): return _h0(p,k*.35)
FM=lambda s=9.,**k: Plate((.050,.054,.062),.8,wear=.5,rust=.03,seed=s,rough=.36,**k)
class Lamp(Glow):
    """琥珀灯：贴图底色偏橙，着色器据此发橙光"""
    def paint(s,P,cv,A=None): return np.tile(C(.9,.34,.03),(len(P),1)),np.full(len(P),.3,F),np.full(len(P),s.k,F)

def stencil(t): return text(t,'/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf',120)
