# 把 Poly Haven（CC0）贴图归一成「线性平均 0.5 的细节图」，颜色交给顶点色
from PIL import Image,ImageFilter; import numpy as np
from scipy.ndimage import gaussian_filter
A='/home/user/mybooks/worlds/mech/assets/tex/'
def go(src,out,sat=.35,k=1.0,blur=0,size=1024,clip=(.25,1.9)):
    a=(np.asarray(Image.open(A+src).convert('RGB').resize((size,size),Image.LANCZOS))/255.)**2.2; m=a.mean((0,1)); d=a/m; l=d.mean(-1,keepdims=True); d=l+(d-l)*sat; d=1+(d-1)*k
    if blur: d=gaussian_filter(d,(blur,blur,0),mode='wrap')
    d=np.clip(d,*clip); d=d/d.mean()*.5; Image.fromarray((np.clip(d,0,1)**(1/2.2)*255+.5).astype(np.uint8)).save(f'tex/{out}.webp',quality=84,method=6); print(out,round(float(d.std()),3))
go('concrete_wall_008_diff.jpg','conc',.5,1.4); go('damaged_concrete_floor_diff.jpg','floor',.25,.6,.6); go('metal_plate_02_diff.jpg','panel',.2,.45,.7); go('corrugated_iron_diff.jpg','corr',.4,1.6); go('container_side_diff.jpg','cont',.15,1.0,.5); go('asphalt_02_diff.jpg','asph',.4,.7)
