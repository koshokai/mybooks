"""友军的硬表面写法"""
from bio import *
def cb(c,h,t=(1,1),b=(1,1),ch=.22,dt=(0,0),db=(0,0),k=.03):
    """倒角方块：c 中心，h 半尺寸；t/b 顶、底相对中腰的缩放，dt/db 顶底前后左右的偏移"""
    c=V(*c); p=[]
    for y,(sx,sz),(ox,oz) in ((h[1],t,dt),(h[1]*.45,(1,1),(0,0)),(-h[1]*.45,(1,1),(0,0)),(-h[1],b,db)):
        X=h[0]*sx; Z=h[2]*sz; q=min(ch,X*.6,Z*.6)
        for a in (-1,1):
            for d in (-1,1): p+= [c+V(a*(X-q)+ox,y,d*Z+oz),c+V(a*X+ox,y,d*(Z-q)+oz)]
    return hull(p,k)
def ring(a,b,r): return cyl(a,b,r)
FR=lambda s=9.,**k: Plate((.040,.042,.046),.7,wear=.55,rust=k.pop('rust',.1),seed=s,rough=.42,**k)
GL=lambda col=(.012,.016,.022): Plate(col,0,wear=0,rust=0,bolts=0,grime=0,rough=.10)
def stencil(t):
    from PIL import Image,ImageDraw,ImageFont
    f=ImageFont.load_default(96); b=f.getbbox(t); im=Image.new('L',(b[2]-b[0]+12,b[3]-b[1]+12)); ImageDraw.Draw(im).text((6-b[0],6-b[1]),t,font=f,fill=255); return np.asarray(im,F)/255
