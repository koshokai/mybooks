import os,sys,shutil,numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter
D='../assets/level/'; os.makedirs(D,exist_ok=True); W=sys.argv[1:] or ['sky','city','hangar','tex']
def sv(im,n,q=86,size=None): 
    if size: im=im.resize(size,Image.LANCZOS)
    im.save(D+n+'.webp',quality=q,method=6); print(n,im.size,os.path.getsize(D+n+'.webp')//1024,'KB')
if 'sky' in W: i=Image.open('out/sky_enc.png').crop((0,0,4096,1085)); sv(i,'sky',90,(4096,1088)); sv(i,'sky_s',88,(2048,544))
if 'city' in W:
    i=Image.open('out/city_lm.png')
    for q in (88,84,80,76,72,68,64):      # 4096 的光照图：压到 1.8 MB 以内
        sv(i,'city_lm',q)
        if os.path.getsize(D+'city_lm.webp')<1.75e6: break
    sv(i,'city_lm_s',86,(1024,1024)); i=Image.open('out/city_sun.png').convert('L'); sv(i,'city_sun',72,(4096,4096)) if i.width>=4096 else sv(i,'city_sun',80); sv(i,'city_sun_s',80,(2048,2048))
    for f in ('city_near.bin','city_far.bin','city.json'): shutil.copy('out/'+f,D+f)
if 'hangar' in W:
    for n in ('hangar_lm','hangar_sun'): i=Image.open(f'out/{n}.png'); sv(i,n,88); sv(i,n+'_s',86,(1024,1024))
    for f in ('hangar.bin','hangar.json'): shutil.copy('out/'+f,D+f)
if 'tex' in W:
    for f in os.listdir('tex'): shutil.copy('tex/'+f,D+f)
    sv(Image.open('tex/asph.webp').resize((512,512)),'asph',82); sv(Image.open('out/signs.png'),'signs',86); sv(Image.open('out/hsigns.png'),'hsigns',88); 
    L=Image.open('out/leaf.png'); L.save(D+'leaf.webp',quality=86,method=6,exact=True)
    # 水波法线（可平铺）+ 泡沫噪声
    S=512; y,x=np.mgrid[0:S,0:S]/S; r=np.random.default_rng(4); h=np.zeros((S,S))
    for k in range(90):
        a=r.normal(.6,.9); f=2*(1.055**k); fx,fy=round(f*np.cos(a)),round(f*np.sin(a)); m=np.hypot(fx,fy)
        if m<1: continue
        p=2*np.pi*(fx*x+fy*y)+r.uniform(0,6.28); h+=(np.exp(np.sin(p)*1.0)-1.2)/m**1.12
    gx=np.roll(h,-1,1)-np.roll(h,1,1); gy=np.roll(h,-1,0)-np.roll(h,1,0); s=.16/np.sqrt((gx**2+gy**2).mean())
    n=r.normal(size=(S,S)); f1=gaussian_filter(n,2.2,mode='wrap'); f2=gaussian_filter(n,7,mode='wrap'); f3=gaussian_filter(n,18,mode='wrap'); fo=f1/f1.std()*.35+f2/f2.std()*.4+f3/f3.std()*.4; fo=np.clip(.5+fo*.28,0,1)
    im=np.stack([np.clip(.5+gx*s,0,1),np.clip(.5+gy*s,0,1),fo],-1); sv(Image.fromarray((im*255+.5).astype(np.uint8)),'wave',88)
