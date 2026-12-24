# 七张剧情插图：PC-48G 的场景 + 游戏里渲染的机甲。用法：story.py 场景目录 机甲目录 输出目录
import sys, numpy as np
from PIL import Image, ImageFilter
SRC,ME,OUT=sys.argv[1:4]; R=np.random.default_rng(5); clip=lambda q:np.clip(q,0,255).astype('uint8')
def grid(A): return np.mgrid[0:A.shape[0],0:A.shape[1]].astype(float)
def mech(A,name,cx,cy,h,lum=1.0,glow=(10,46,58),rot=0,flip=0,trail=None):
    yy,xx=grid(A); M=Image.open(f'{ME}/{name}.png').convert('RGBA')
    if flip: M=M.transpose(Image.FLIP_LEFT_RIGHT)
    if rot: M=M.rotate(rot,Image.BICUBIC,expand=True)
    M=M.crop(M.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); w=round(M.width*h/M.height); m=np.asarray(M.resize((w*2,h*2),Image.LANCZOS)).astype(float); rgb,a=m[...,:3],m[...,3:]/255
    l=rgb.mean(2,keepdims=True); lv=np.array([26,72,128,205])[np.digitize(l,[46,92,150])]; rgb=rgb*(lv/np.maximum(l,8))*.55+rgb*.45; amb=A[max(0,cy-h):cy+h,max(0,cx-h):cx+h].mean((0,1)); rgb=(rgb*.84+amb*.30)*lum
    ol=np.asarray(Image.fromarray(clip(a[...,0]*255)).filter(ImageFilter.MaxFilter(3))).astype(float)[...,None]/255; pm=rgb*a+np.array([10,14,20])*(ol-a).clip(0)
    f=lambda q:np.asarray(Image.fromarray(clip(q)).resize((w,h),Image.LANCZOS)).astype(float); pm=f(pm); ol=f(ol[...,0]*255)[...,None]/255
    g=np.exp(-(((xx-cx)/(h*.34))**2+((yy-cy)/(h*.42))**2))[...,None]; A+=g*np.array(glow)
    if trail: # 尾焰：从背包往镜头方向拖
        for dx in (-.09,.09):
            x0,y0=cx+dx*h,cy-h*.02; t=np.clip((yy-y0)/(trail*h),0,1); c=x0+(xx*0)+(dx*h*.9)*t; q=np.exp(-((xx-c)/(h*(.022+.05*t)))**2)*(yy>y0)*(1-t)**1.6; A+=q[...,None]*np.array([120,215,255])
    X,Y=cx-w//2,cy-h//2; A[Y:Y+h,X:X+w]=A[Y:Y+h,X:X+w]*(1-ol)+pm; return A
def go(src,dst,f):
    A=np.asarray(Image.open(f'{SRC}/{src}.png').convert('RGB')).astype(float).copy(); A=f(A); I=Image.fromarray(clip(A)); I.save(f'{OUT}/{dst}.png'); I.resize((1920,1080),Image.LANCZOS).save(f'{OUT}/{dst}.webp',quality=84,method=6); I.resize((1280,720),Image.LANCZOS).save(f'{OUT}/{dst}_s.webp',quality=80,method=6)
def gate(A): # 潮门里面补上水面一样的光
    yy,xx=grid(A); x,y=(xx-1790)/334,(yy-711)/532; r=np.hypot(x,y); k=np.clip((1-r)/.035,0,1)
    w=.5+.5*np.sin(r*26+2.2*np.sin(np.arctan2(y,x)*3+r*5)); A+= (k*(.34+.50*r**2+.16*w*r))[...,None]*np.array([70,190,190]); A+=np.exp(-((r-1)/.16)**2)[...,None]*np.array([6,26,26]); return A
def sun(A): # 熄灭的太阳：暗红的球，带裂纹
    yy,xx=grid(A); cx,cy,rr=1806,324,150; x,y=(xx-cx)/rr,(yy-cy)/rr; r=np.hypot(x,y); n=np.zeros(A.shape[:2]); 
    for s,a in ((16,.5),(34,.3),(70,.2)): n+=a*np.asarray(Image.fromarray(R.random((s,s*2)).astype('float32')).resize((A.shape[1],A.shape[0]),Image.BICUBIC))
    n=(n-n.min())/(n.max()-n.min()); z=np.sqrt(np.clip(1-r*r,0,1)); cr=np.clip(1-np.abs(n-.5)/.028,0,1); D=(np.array([58,16,12])*(.35+.9*z[...,None])*(.6+.8*n[...,None])+cr[...,None]*np.array([190,62,20])*z[...,None]); k=np.clip((1-r)*rr/2.5,0,1)[...,None]; A=A*(1-np.clip((1.22-r)/.12,0,1)[...,None])+np.array([12,8,9])*np.clip((1.22-r)/.12,0,1)[...,None]; A=A*(1-k)+D*k; A+=np.exp(-np.clip(r-1,0,9)/.22)[...,None]*np.array([64,14,8])*(r>=1)[...,None]; return A
go('story1_broken_ring','story1',lambda A:mech(A,'back',1432,800,430,1.45,(20,70,86),trail=1.25))
go('story2_dark_ship','story2',lambda A:mech(A,'back34',900,960,240))
go('story3_forty','story3',lambda A:mech(gate(A),'sui_front34',1640,960,380,1.25,(30,40,36)))
go('story4_empty_nest','story4',lambda A:mech(sun(A),'back34',200,690,220,.9,(14,34,44),rot=-14,flip=1))
go('story5_answer','story5',lambda A:mech(A,'back34',790,1110,250,.95,(34,44,50),rot=-24,flip=1))
go('story6_good_end','story6',lambda A:mech(A,'side',470,600,170,.8,(8,30,46),flip=1))
go('story7_bad_end','story7',lambda A:mech(A,'side',470,600,170,.30,(3,8,12),flip=1))
