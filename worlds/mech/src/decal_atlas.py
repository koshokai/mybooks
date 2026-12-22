from fontTools.ttLib import TTFont
import glob,os
from PIL import Image,ImageDraw,ImageFont
def ttf(pat,out):
    if not os.path.exists(out):
        f=TTFont(glob.glob(pat)[0]); f.flavor=None; f.save(out)
    return out
HAN=ttf('f2/*/package/files/noto-sans-sc-chinese-simplified-900-normal.woff','f2/han.ttf')
EN=ttf('f2/*/package/files/chakra-petch-latin-700-normal.woff','f2/en.ttf')
CO=ttf('f2/*/package/files/saira-condensed-latin-700-normal.woff','f2/co.ttf')
F=lambda p,s: ImageFont.truetype(p,s)
S=1024; im=Image.new('RGBA',(S,S),(20,28,36,0)); d=ImageDraw.Draw(im)
INK=(20,28,36,235); W=(232,238,240,235); O=(240,110,20,245)
R={}
def reg(n,x,y,w,h): R[n]=[x,y,w,h]
def txt(x,y,s,f,c,anchor='lm'): d.text((x,y),s,font=f,fill=c,anchor=anchor)
reg('lan',0,0,512,120); txt(8,58,'LAN-01',F(EN,132),INK)
reg('lanW',0,300,512,120); txt(8,358,'LAN-01',F(EN,132),W)
def seal(x,y,c):   # 徽记：圆 + 三道浪
    d.ellipse((x+8,y+8,x+184,y+184),outline=c,width=9)
    import math
    for k in range(3):
        pts=[(x+34+t*1.24,y+78+k*28+10*math.sin(t/100*math.tau*1.5+k)) for t in range(0,101,3)]
        d.line(pts,fill=c,width=11,joint='curve')
    d.polygon([(x+96,y+22),(x+116,y+56),(x+76,y+56)],fill=c)
reg('seal',512,0,192,192); seal(512,0,INK); reg('sealW',512,300,192,192); seal(512,300,W)
reg('n01',704,0,320,192); txt(864,92,'01',F(EN,236),INK,'mm')
reg('n01W',704,300,320,192); txt(864,392,'01',F(EN,236),W,'mm')
reg('strip',0,128,512,40)
for x in range(4,450,44): d.polygon([(x,168),(x+22,168),(x+62,128),(x+40,128)],fill=O)
d.rectangle((512,128,560,168),fill=(0,0,0,0)) if False else None
reg('hot',0,190,330,96); d.polygon([(48,196),(90,274),(6,274)],outline=O,width=8); txt(48,250,'!',F(EN,52),O,'mm'); txt(104,216,'高温排气',F(HAN,40),INK); txt(104,258,'HOT EXHAUST',F(CO,40),INK)
reg('step',340,196,170,84); d.rectangle((342,198,508,278),outline=INK,width=5); txt(425,222,'禁踏',F(HAN,34),INK,'mm'); txt(425,257,'NO STEP',F(CO,32),INK,'mm')
reg('team',0,440,500,70); txt(6,474,'潮汐救援队',F(HAN,60),INK); txt(318,476,'TIDE RESCUE',F(CO,38),INK)
reg('teamW',0,520,500,70); txt(6,554,'潮汐救援队',F(HAN,60),W); txt(318,556,'TIDE RESCUE',F(CO,38),W)
reg('hotW',0,600,330,96); d.polygon([(48,606),(90,684),(6,684)],outline=O,width=8); txt(48,660,'!',F(EN,52),O,'mm'); txt(104,626,'高温排气',F(HAN,40),W); txt(104,668,'HOT EXHAUST',F(CO,40),W)
reg('ser',340,600,300,96)
import random; random.seed(3); x=344
while x<520:
    w=random.choice((2,3,5,8)); d.rectangle((x,606,x+w,660),fill=INK); x+=w+random.choice((3,4,6))
txt(344,680,'SN 0747-LAN  T.R.C.',F(CO,28),INK)
reg('serW',660,600,300,96); x=664
while x<840:
    w=random.choice((2,3,5,8)); d.rectangle((x,606,x+w,660),fill=W); x+=w+random.choice((3,4,6))
txt(664,680,'SN 0747-LAN  T.R.C.',F(CO,28),W)
reg('lock',0,710,250,80); d.polygon([(10,750),(46,722),(46,778)],fill=O); txt(60,734,'应急开舱',F(HAN,34),INK); txt(60,770,'RESCUE / PULL',F(CO,30),INK)
reg('lan2',270,710,200,200); txt(370,806,'澜',F(HAN,186),INK,'mm')
reg('lan2W',490,710,200,200); txt(590,806,'澜',F(HAN,186),W,'mm')
reg('tick',700,710,300,60)
for i in range(7): d.rectangle((706+i*44,716,712+i*44,716+(44 if i%3==0 else 24)),fill=INK)
reg('bar',0,820,250,30); d.rectangle((2,824,160,846),fill=O); d.rectangle((172,824,200,846),fill=O); d.rectangle((212,824,224,846),fill=O)
im.save('out/decal.png'); import json; json.dump(R,open('out/decal.json','w'))
bg=Image.new('RGB',(S,S),(120,130,138)); bg.paste(im,(0,0),im); bg.save('out/decal_prev.jpg')
