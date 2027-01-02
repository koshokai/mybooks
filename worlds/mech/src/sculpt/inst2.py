"""inst2.py：敌机装进仓库。外形沿用旧骨骼和喷口；1536 的给电脑，另出一套 _s 给手机"""
import json,os,sys
from PIL import Image
O='/tmp/claude-0/s/818713859262/scratchpad/sculpt/out/'; D='/home/user/mybooks/worlds/mech/assets/lan/'; S=[0,0,0]
for n in sys.argv[1:]:
    d=json.load(open(O+n+'.json')); old=json.load(open(D+n+'.json')); assert [b[0] for b in d['bones']]==[b[0] for b in old['bones']],n
    for k in ('nv','ni','scale','groups','off','idx32','decal','tex'): old[k]=d[k]
    old['crisp']=1; old.pop('metal',None); json.dump(old,open(D+n+'.json','w'),separators=(',',':')); open(D+n+'.bin','wb').write(open(O+n+'.bin','rb').read()); tot=[os.path.getsize(D+n+'.bin'),0,0]
    for t in 'anm':
        im=Image.open(O+f'{n}_{t}.webp').convert('RGB'); w=im.width; big=w>1024 or (t=='m' and w>768)
        for j,(s,x) in enumerate([(min(w,1024) if t=='m' else w,'')]+([(768 if t=='m' else 1024,'s')] if big else [])): i2=im if w==s else im.resize((s,s),Image.LANCZOS); p=D+f'{n}_{t}{x}.webp'; i2.save(p,quality=84 if t=='a' else 82,method=6); tot[1+j]+=os.path.getsize(p)
    print(n,'tri',old['ni']//3,[x//1024 for x in tot],'KB'); S=[a+b for a,b in zip(S,tot)]
print('合计',[x//1024 for x in S])
