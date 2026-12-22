# 机库贴花图集：地标大字、警示条、屏幕
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import json,random,math,numpy as np
random.seed(3); S=2048; im=Image.new('RGBA',(S,S),(0,0,0,0)); H='f2/han.ttf'; E='f2/co.ttf'; f=lambda p,s:ImageFont.truetype(p,s); R={}
W_=(226,232,234,255); O=(240,112,14,255); C=(120,226,255,255)
def cell(n,x,y,w,h): R[n]=[x/S,1-(y+h)/S,(x+w)/S,1-y/S]; c=Image.new('RGBA',(w,h),(0,0,0,0)); return c,ImageDraw.Draw(c),(x,y)
def put(c,p): im.paste(c,p)
c,d,p=cell('lan',0,0,1400,420); d.text((700,215),'LAN-01',font=f(E,430),fill=W_,anchor='mm'); put(c,p)
c,d,p=cell('zi',1420,0,600,600); d.ellipse((12,12,588,588),outline=O,width=16); d.ellipse((44,44,556,556),outline=O,width=5); d.text((300,296),'澜',font=f(H,370),fill=O,anchor='mm'); put(c,p)
c,d,p=cell('haz',0,430,1400,90); 
for k in range(-2,32): d.polygon([(k*60,90),(k*60+34,90),(k*60+90,0),(k*60+56,0)],fill=(238,176,24,255))
put(c,p)
c,d,p=cell('team',0,540,1400,150); d.text((0,75),'潮汐救援队 · 第七机库',font=f(H,112),fill=W_,anchor='lm'); put(c,p)
c,d,p=cell('en',0,700,1400,70); d.text((0,35),'TIDE RESCUE CORPS  ·  HANGAR 07  ·  HEAVY RESCUE FRAME',font=f(E,58),fill=(190,200,205,255),anchor='lm'); put(c,p)
c,d,p=cell('warn',0,790,680,150); d.rectangle((0,0,679,149),fill=(238,176,24,255)); d.text((340,52),'尾焰危险 · 禁止站立',font=f(H,62),fill=(20,20,20,255),anchor='mm'); d.text((340,114),'DANGER  THRUSTER BLAST AREA',font=f(E,44),fill=(20,20,20,255),anchor='mm'); put(c,p)
c,d,p=cell('arrow',700,790,200,300)
for k in range(3): d.polygon([(100,k*96),(200,k*96+90),(150,k*96+90),(100,k*96+46),(50,k*96+90),(0,k*96+90)],fill=O)
put(c,p)
for i in range(4):
    c,d,p=cell('n%d'%i,920+i*130,790,120,150); d.text((60,75),'%02d'%(i+4),font=f(E,150),fill=W_,anchor='mm'); put(c,p)
def screen(n,x,y,w,h,k):
    c,d,p=cell(n,x,y,w,h); d.rectangle((0,0,w,h),fill=(6,22,32,255)); d.rectangle((6,6,w-7,h-7),outline=(40,130,160,255),width=3)
    d.text((22,18),['机体自检','推进剂','潮位监测','作战区域'][k],font=f(H,34),fill=C)
    if k==0:
        for i in range(9): y0=80+i*(h-100)/9; q=random.uniform(.5,1); d.rectangle((22,y0,22+(w*.55),y0+12),fill=(16,52,66,255)); d.rectangle((22,y0,22+(w*.55)*q,y0+12),fill=C if q>.6 else O); d.text((w*.66,y0-8),'%03d%%'%(q*100),font=f(E,28),fill=C)
    if k==1:
        for i in range(4): x0=30+i*(w-50)/4; hh=(h-110)*random.uniform(.5,.95); d.rectangle((x0,80,x0+(w-50)/4-16,h-22),outline=C,width=3); d.rectangle((x0+5,h-26-hh,x0+(w-50)/4-21,h-27),fill=(60,190,230,255))
    if k==2:
        for j,cc in ((0,C),(1,O)):
            pts=[(22+t*(w-44)/80,h*.6+math.sin(t*.16+j*1.7)*h*.16+math.sin(t*.47+j)*h*.06) for t in range(81)]; d.line(pts,fill=cc,width=5)
    if k==3:
        for r in range(1,5): d.ellipse((w/2-r*h*.1,h*.58-r*h*.1,w/2+r*h*.1,h*.58+r*h*.1),outline=(40,130,160,255),width=2)
        for i in range(9): a=random.random()*6.28; q=random.random()*h*.36; d.ellipse((w/2+math.cos(a)*q-6,h*.58+math.sin(a)*q-6,w/2+math.cos(a)*q+6,h*.58+math.sin(a)*q+6),fill=O if i%3 else C)
    put(c,p)
for i in range(4): screen('s%d'%i,i*512,1110,500,340,i)
# 做旧（不动屏幕区）
a=np.asarray(im).astype(float).copy(); n=np.asarray(Image.effect_noise((512,512),120).resize((S,S),Image.BICUBIC)).astype(float)/255; n2=np.asarray(Image.effect_noise((40,40),120).resize((S,S),Image.BICUBIC)).astype(float)/255; a[:1100,:,3]*=np.clip(1-np.clip((n[:1100]*.5+n2[:1100]*.7-.80)*7,0,.9),0,1); im=Image.fromarray(np.clip(a,0,255).astype('uint8')); im.crop((0,0,S,1536)).resize((1365,1024),Image.LANCZOS)
for k in R: u0,v0,u1,v1=R[k]; R[k]=[u0,1-(1-v0)*S/1536,u1,1-(1-v1)*S/1536]
im=im.crop((0,0,S,1536)); im.save('out/hsigns.png'); json.dump(R,open('out/hsigns.json','w'))
bg=Image.new('RGBA',im.size,(40,44,50,255)); bg.alpha_composite(im); bg.convert('RGB').resize((1024,768)).save('out/hs.jpg')
