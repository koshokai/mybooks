"""inst.py 模型…：装进仓库。大图给电脑，_s 小图给手机；喷口等沿用仓库里的"""
import json,os,sys
from PIL import Image
O='out/'; D='../../assets/lan/'
for n in sys.argv[1:]:
    d=json.load(open(O+n+'.json')); old=json.load(open(D+n+'.json')); assert [b[0] for b in d['bones']]==[b[0] for b in old['bones']]; d['ext']=old['ext']; d['bones']=old['bones']; d['crisp']=1
    json.dump(d,open(D+n+'.json','w'),separators=(',',':')); open(D+n+'.bin','wb').write(open(O+n+'.bin','rb').read()); tot=[os.path.getsize(D+n+'.bin'),0,0]
    for t,big,small,q in (('a',2048,1536,84),('n',1536,1024,82),('m',1024,768,82)):
        im=Image.open(O+f'{n}_{t}.webp').convert('RGB')
        for j,(s,x) in enumerate(((big,''),(small,'s'))): i2=im if im.width==s else im.resize((s,s),Image.LANCZOS); i2.save(D+f'{n}_{t}{x}.webp',quality=q,method=6); tot[1+j]+=os.path.getsize(D+f'{n}_{t}{x}.webp')
    print(n,[x//1024 for x in tot],'KB')
