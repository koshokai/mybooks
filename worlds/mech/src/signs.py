from PIL import Image,ImageDraw,ImageFont,ImageFilter
import json,random,math
random.seed(5); S=1024; im=Image.new('RGB',(S,S),(40,42,46)); d=ImageDraw.Draw(im); H='f2/han.ttf'; E='f2/co.ttf'; f=lambda p,s:ImageFont.truetype(p,s); R={}
V_=[('海风旅馆',(196,60,40),(250,236,210)),('灯塔街',(24,62,86),(250,214,120)),('潮汐书店',(236,224,196),(40,46,60)),('浪花面馆',(222,150,44),(70,24,14)),('星海影院',(48,30,74),(250,190,220)),('远航机修',(38,92,82),(236,240,220)),('月白洗衣',(214,230,234),(40,90,120)),('旧港茶室',(120,32,30),(245,220,170))]
for i,(t,bg,fg) in enumerate(V_):
    x,y,w,h=i*128,0,128,600; d.rectangle((x,y,x+w-1,y+h-1),fill=bg); d.rectangle((x+8,y+8,x+w-9,y+h-9),outline=fg,width=4)
    n=len(t); st=(h-60)/n
    for k,c in enumerate(t): d.text((x+w/2,y+30+st*(k+.5)),c,font=f(H,96),fill=fg,anchor='mm')
    R['v%d'%i]=[x/S+.002,1-(y+h)/S+.002,(x+w)/S-.002,1-y/S-.002]
for i,(t,e,bg,fg) in enumerate([('← 灯塔街','LIGHTHOUSE ST.',(20,74,66),(240,244,240)),('万象乐园 ↑','WANXIANG PARK  1.2km',(20,74,66),(240,244,240))]):
    x,y,w,h=i*512,620,512,102; d.rectangle((x,y,x+w-1,y+h-1),fill=bg); d.rectangle((x+5,y+5,x+w-6,y+h-6),outline=fg,width=3); d.text((x+w/2,y+38),t,font=f(H,50),fill=fg,anchor='mm'); d.text((x+w/2,y+80),e,font=f(E,26),fill=fg,anchor='mm'); R['h%d'%i]=[x/S,1-(y+h)/S,(x+w)/S,1-y/S]
# 做旧
px=im.load(); n=Image.effect_noise((256,256),90).resize((S,S),Image.BICUBIC).filter(ImageFilter.GaussianBlur(3)); st=Image.effect_noise((256,24),110).resize((S,S),Image.BICUBIC)
import numpy as np; a=np.asarray(im).astype(float); a*=np.clip(.62+np.asarray(n)[...,None]/255*.6,0,1.1); a*=np.clip(.7+np.asarray(st)[...,None]/255*.45,0,1); a=a*.9+np.array([18,16,14]); Image.fromarray(np.clip(a,0,255).astype('uint8')).save('out/signs.png'); json.dump(R,open('out/signs.json','w'))
# 叶团
L=Image.new('RGBA',(1024,1024),(40,60,24,0)); 
for q in range(4):
    c=Image.new('RGBA',(512,512),(46,70,26,0)); dd=ImageDraw.Draw(c)
    for k in range(520):
        a=random.random()*6.283; r=230*random.random()**.62; x,y=256+math.cos(a)*r,256+math.sin(a)*r; t=random.random(); ln=random.uniform(16,34); w=ln*.42; an=a+random.uniform(-.8,.8)
        sh=.55+.45*(k/520)+.12*(256-y)/256; col=(int((74+50*t)*sh),int((104+44*t)*sh),int((34+14*t)*sh),255)
        ux,uy=math.cos(an),math.sin(an); p=[(x-ux*ln/2,y-uy*ln/2),(x-uy*w/2,y+ux*w/2),(x+ux*ln/2,y+uy*ln/2),(x+uy*w/2,y-ux*w/2)]; dd.polygon(p,fill=col)
    L.paste(c,((q%2)*512,(q//2)*512))
L.resize((512,512),Image.LANCZOS).save('out/leaf.png')
