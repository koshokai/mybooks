# 用法：comp.py 底图 机甲图 输出 cx cy 高 [擦除框 x0 y0 x1 y1]（坐标按底图像素）
import sys, numpy as np
from PIL import Image, ImageFilter
bg,me,out,cx,cy,h,*box=sys.argv[1:]; cx,cy,h=int(cx),int(cy),int(h); B=Image.open(bg).convert('RGB'); A=np.asarray(B).astype(float).copy()
if box: # 平滑背景：由四边向内插值补上
    x0,y0,x1,y1=map(int,box); H,W=y1-y0,x1-x0; av=lambda a,ax:np.asarray(a).mean(ax); T,Bo=av(A[y0-6:y0,x0:x1],0),av(A[y1:y1+6,x0:x1],0); L,R=av(A[y0:y1,x0-6:x0],1),av(A[y0:y1,x1:x1+6],1)
    k=lambda a:np.stack([np.convolve(np.pad(a[:,c],12,'edge'),np.ones(25)/25,'valid') for c in range(3)],1); T,Bo,L,R=map(k,(T,Bo,L,R)); v=np.linspace(0,1,H)[:,None,None]; u=np.linspace(0,1,W)[None,:,None]
    P=((T[None]*(1-v)+Bo[None]*v)*(1/(np.minimum(v,1-v)+.02))+(L[:,None]*(1-u)+R[:,None]*u)*(1/(np.minimum(u,1-u)+.02)))/((1/(np.minimum(v,1-v)+.02))+(1/(np.minimum(u,1-u)+.02))); A[y0:y1,x0:x1]=P+np.random.default_rng(3).normal(0,.8,(H,W,1))
M=Image.open(me).convert('RGBA'); M=M.crop(M.getchannel('A').getbbox()); w=round(M.width*h/M.height); M=M.resize((w*2,h*2),Image.LANCZOS); m=np.asarray(M).astype(float); rgb,a=m[...,:3],m[...,3:]/255
l=rgb.mean(2,keepdims=True); st=np.digitize(l,[46,92,150])*1.0; lv=np.array([26,72,128,205])[st.astype(int)]; rgb=rgb*(lv/np.maximum(l,8))*.55+rgb*.45; amb=A[max(0,cy-h):cy+h,max(0,cx-h):cx+h].mean((0,1)); rgb=rgb*.84+amb*.30
al=Image.fromarray((a[...,0]*255).astype('uint8')); ol=np.asarray(al.filter(ImageFilter.MaxFilter(3))).astype(float)[...,None]/255; pm=rgb*a+np.array([10,16,24])*(ol-a).clip(0); 
f=lambda q:np.asarray(Image.fromarray(np.clip(q,0,255).astype('uint8')).resize((w,h),Image.LANCZOS)).astype(float); pm=f(pm); ol=f(ol[...,0]*255)[...,None]/255; X,Y=cx-w//2,cy-h//2
yy,xx=np.mgrid[0:A.shape[0],0:A.shape[1]]; g=np.exp(-(((xx-cx-w*.04)/(h*.30))**2+((yy-cy-h*.02)/(h*.42))**2))[...,None]; A+=g*np.array([10,46,58])
A[Y:Y+h,X:X+w]=A[Y:Y+h,X:X+w]*(1-ol)+pm; Image.fromarray(np.clip(A,0,255).astype('uint8')).save(out,quality=92)
