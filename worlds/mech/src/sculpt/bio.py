"""几台蚀共用的写法"""
from sculpt import *
def kit(PARTS):
    def part(b,sd,*L,**k): PARTS.append(Part(b,sd,list(L),**k))
    return part
SH=lambda s,hot=.18,cell=.9,src=(),**k: Cara(cell=cell,hot=hot,seed=s,src=src,**k)
SW=lambda a,b,**k: Sinew(a,b,**k)
GM=lambda s=4.,**k: Plate((.045,.043,.046),k.pop('cell',.9),wear=k.pop('wear',.7),rust=k.pop('rust',.25),seed=s,**k)
V=lambda *a: np.array(a,float)
def seg(a,b,L,k=.05):
    """沿 a→b 的甲片：L=[(t, 前后左右四个半径 +z,-z,+x,-x)]，截面八角"""
    a=V(*a); b=V(*b); p=[]
    for t,f,bk,r,l in L:
        c=a+(b-a)*t; p+= [c+V(0,0,f),c-V(0,0,bk),c+V(r,0,0),c-V(l,0,0),c+V(r*.75,0,f*.75),c+V(-l*.75,0,f*.75),c+V(r*.75,0,-bk*.75),c+V(-l*.75,0,-bk*.75)]
    return hull(p,k)
def claws(x,y,z,s=1.,ln=1.3,n=3,cur=.5): return U([horn([(x+.06,y,z+(i-(n-1)/2)*.42*s),(x+.12,y-ln*.6,z+(i-(n-1)/2)*.5*s),(x-cur,y-ln,z+(i-(n-1)/2)*.42*s+.15)],.17*s,.02) for i in range(n)])
