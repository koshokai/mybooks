"""把 exporter_k 的 .npy 压成网页用的 webp：python3 pack_k.py 名字 [颜色尺寸 法线尺寸 遮蔽尺寸]"""
import sys, os, shutil, numpy as np; from PIL import Image
D=sys.argv[1]; S=[int(v) for v in sys.argv[2:5]] or [1024,1024,512]; O='../assets/lan/'
for k,s,q in zip('anm',S,(86,88,82)):
    im=Image.fromarray(np.load('out/%s_%s.npy'%(D,k))); im=im.resize((s,s),Image.LANCZOS) if im.width!=s else im; im.save(O+'%s_%s.webp'%(D,k),quality=q,method=6)
for e in ('bin','json'): shutil.copy('out/%s.%s'%(D,e),O+'%s.%s'%(D,e))
print(D,{f:os.path.getsize(O+f)//1024 for f in sorted(os.listdir(O)) if f.startswith(D+'.') or f.startswith(D+'_')})
