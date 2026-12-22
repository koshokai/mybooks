import sys; sys.path.insert(0,'.')
from lib import *; import random, numpy as np
K=sys.argv[1]; R=random.Random(ord(K[1])*7); RES=1024; T=16.0
reset(); sc=bpy.context.scene
def M(n,col,streak=.5,moss=.0,glass=False):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links.new; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    tc=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); L(tc.outputs['Position'],mp.inputs[0])
    def noise(scale,vec=(1,1,1),d=8):   # 可平铺噪声：把坐标绕成圆环
        n=N.new('ShaderNodeTexNoise'); n.noise_dimensions='4D'; n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=d; n.inputs['Roughness'].default_value=.65
        sx=N.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Position'],sx.inputs[0]); cb=N.new('ShaderNodeCombineXYZ'); outs=[]
        for a,k in (('X',vec[0]),('Z',vec[2])):
            for f in ('SINE','COSINE'):
                q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=math.tau/T; L(sx.outputs[a],q.inputs[0])
                s=N.new('ShaderNodeMath'); s.operation=f; L(q.outputs[0],s.inputs[0]); g=N.new('ShaderNodeMath'); g.operation='MULTIPLY'; g.inputs[1].default_value=k*T/math.tau; L(s.outputs[0],g.inputs[0]); outs.append(g)
        for i in range(3): L(outs[i].outputs[0],cb.inputs[i])
        L(cb.outputs[0],n.inputs['Vector']); L(outs[3].outputs[0],n.inputs['W']); return n
    n1=noise(.35); n2=noise(1.0,(2.2,1,.16)); 
    r1=N.new('ShaderNodeMapRange'); r1.inputs[1].default_value=.35; r1.inputs[2].default_value=.7; r1.inputs[3].default_value=1.12; r1.inputs[4].default_value=.72; L(n1.outputs[0],r1.inputs[0])
    r2=N.new('ShaderNodeMapRange'); r2.inputs[1].default_value=.45; r2.inputs[2].default_value=.72; r2.inputs[3].default_value=1; r2.inputs[4].default_value=1-streak; L(n2.outputs[0],r2.inputs[0])
    mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L(r1.outputs[0],mu.inputs[0]); L(r2.outputs[0],mu.inputs[1])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; mx.inputs[6].default_value=(*col,1); L(mu.outputs[0],mx.inputs[7]); last=mx.outputs[2]
    if moss:
        n3=noise(.55); r3=N.new('ShaderNodeMapRange'); r3.inputs[1].default_value=.52; r3.inputs[2].default_value=.62; r3.inputs[4].default_value=moss; L(n3.outputs[0],r3.inputs[0])
        g=N.new('ShaderNodeMix'); g.data_type='RGBA'; L(r3.outputs[0],g.inputs['Factor']); L(last,g.inputs[6]); g.inputs[7].default_value=(.09,.14,.05,1); last=g.outputs[2]
    L(last,b.inputs['Base Color']); m['glass']=glass; return m
GL=[M('g%d'%i,c,.25,glass=True) for i,c in enumerate([(.045,.075,.095),(.07,.10,.12),(.025,.035,.045)])]; HOLE=M('hole',(.012,.012,.014),0)
def add(bm,m,bev=.0):
    me=bpy.data.meshes.new('x'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('x',me); sc.collection.objects.link(o); me.materials.append(m)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=1; q.limit_method='ANGLE'
    return o
def bx(x0,x1,z0,z1,y0,y1,m,bev=0): return add(box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,abs(y1-y0),z1-z0)),m,bev)
FR=M('frame',(.22,.23,.23),.4)
def window(x0,x1,z0,z1,y,mull=2,hm=0,broken=.18,fr=None):
    n=mull; w=(x1-x0)/n
    for i in range(n):
        r=R.random(); bx(x0+i*w,x0+(i+1)*w,z0,z1,y+.10,y+.14,HOLE if r<broken else R.choice(GL))
        if r<broken and R.random()<.6: add(hull([(x0+i*w,y+.06,z0),(x0+i*w+w*R.uniform(.4,1),y+.06,z0),(x0+i*w,y+.06,z0+(z1-z0)*R.uniform(.3,.9)),(x0+i*w,y+.08,z0),(x0+i*w+w*.3,y+.08,z0+.1)]),GL[1])
        bx(x0+i*w-.04,x0+i*w+.04,z0,z1,y,y+.12,fr or FR)
    bx(x1-.04,x1+.04,z0,z1,y,y+.12,fr or FR); bx(x0,x1,z0-.05,z0+.05,y-.03,y+.12,fr or FR); bx(x0,x1,z1-.05,z1+.05,y,y+.12,fr or FR)
    for k in range(hm): h=z0+(z1-z0)*(k+1)/(hm+1); bx(x0,x1,h-.03,h+.03,y,y+.11,fr or FR)
def ac(x,z,y,m): bx(x,x+.85,z,z+.62,y-.42,y,m,.03); add(cyl((x+.32,y-.44,z+.31),(x+.32,y-.41,z+.31),.24,seg=16),HOLE); bx(x-.05,x+.9,z-.08,z,y-.45,y,FR)
back=lambda m,y: bx(0,T,0,T,y,y+.4,m)
if K=='F1':   # 公寓：阳台
    wall=M('w',(.52,.44,.36),.55,.55); w2=M('w2',(.62,.58,.52),.6,.35); rail=M('r',(.30,.36,.36),.5,.2); acm=M('ac',(.55,.55,.52),.6); cl=[M('c%d'%i,c,.3) for i,c in enumerate([(.45,.12,.09),(.12,.22,.35),(.6,.5,.25),(.55,.55,.55)])]
    back(wall,1.2)
    for f in range(5):
        z=f*3.2; bx(0,T,z-.12,z+.14,-.15,1.3,w2,.02)
        for b in range(4):
            x=b*4.0; bx(x-.12,x+.12,z,z+3.2,-.05,1.3,w2,.02)
            window(x+.45,x+2.5,z+.14,z+2.45,1.08,2,0,.15); window(x+2.85,x+3.65,z+1.0,z+2.3,1.08,1)
            t=R.random()
            if t<.62:
                bx(x+.12,x+3.88,z+.14,z+1.05,-.1,.0,rail if (f+b)%3 else w2,.01)
            else:
                for k in range(16): bx(x+.2+k*.235,x+.24+k*.235,z+.14,z+1.1,-.08,-.04,FR)
            bx(x+.12,x+3.88,z+1.05,z+1.13,-.12,.0,FR)
            if R.random()<.6: ac(x+2.8,z+.2,1.0,acm)
            if R.random()<.45:
                bx(x+.4,x+3.4,z+2.35,z+2.39,.25,.29,FR)
                for k in range(R.randint(1,4)): xx=x+.6+k*.65; bx(xx,xx+.5,z+2.35-R.uniform(.6,1.1),z+2.35,.25,.28,R.choice(cl))
            if R.random()<.4: bx(x+.3,x+3.7,z+1.13,z+3.05,-.02,.02,R.choice(GL))
elif K=='F2':   # 办公楼：横向带窗
    wall=M('w',(.42,.45,.47),.6,.3); sp=M('sp',(.30,.36,.40),.55); wt=M('wt',(.60,.60,.58),.65,.25)
    back(sp,.35)
    for f in range(4):
        z=f*4.0; bx(0,T,z-.25,z+.95,-.05,.45,wt,.03); bx(0,T,z+.95,z+1.05,-.16,.45,wall,.01); bx(0,T,z+3.65,z+3.75,-.16,.45,wall,.01)
        for b in range(8): window(b*2+.06,b*2+1.94,z+1.05,z+3.65,.18,1,1,.16)
        for b in range(4): bx(b*4-.16,b*4+.16,z,z+4,-.22,.4,wt,.03)
        for b in range(8):
            if R.random()<.25: bx(b*2+.25,b*2+1.7,z+.15,z+.75,-.12,0,FR)
elif K=='F3':   # 老仓库：砖 + 拱窗
    br=M('br',(.36,.135,.075),.6,.45); st=M('st',(.50,.45,.38),.6,.3); back(br,.4)
    for z in range(32):
        off=.25 if z%2 else 0
        for i in range(32):
            if .55<((i*.5+off)%4)<3.25 and .9<(z*.5)%8<6.4: continue
            if R.random()<.5: bx(i*.5+off+.02,i*.5+off+.48,z*.5+.02,z*.5+.48,.40-R.uniform(.0,.035),.5,br)
    for f in range(2):
        z=f*8.0; bx(0,T,z-.2,z+.3,.0,.5,st,.04); bx(0,T,z+.3,z+.42,-.12,.5,st,.02)
        for b in range(4):
            x=b*4.0; bx(x-.42,x+.42,z,z+8,.08,.5,br,.03); bx(x-.5,x+.5,z+6.9,z+7.3,-.02,.5,st,.03)
            window(x+.95,x+3.05,z+1.4,z+5.0,.30,3,4,.3,)
            a=[(x+2+1.05*math.cos(t),z+5+1.05*math.sin(t)) for t in [math.pi*k/12 for k in range(13)]]
            add(loft([Y(.38,a),Y(.42,a)]),R.choice(GL)); 
            for k in range(12): c=math.pi*(k+.5)/12; q=box((0,0,0),(.30,.28,.42)); q.transform(Matrix.Translation((x+2+1.28*math.cos(c),.24,z+5+1.28*math.sin(c)))@Matrix.Rotation(-(c-math.pi/2),4,'Y')); add(q,st if k%2 else br,.02)
            for k in (-.5,0,.5): bx(x+2+k-.03,x+2+k+.03,z+5,z+5+math.sqrt(1.1-k*k),.28,.4,FR)
            bx(x+.75,x+3.25,z+1.1,z+1.36,.02,.5,st,.03)
elif K=='F4':   # 玻璃幕墙塔楼
    al=M('al',(.34,.38,.41),.45); back(HOLE,1.0)
    for f in range(4):
        z=f*4.0; bx(0,T,z-.22,z+.42,-.0,.4,al,.02)
        for b in range(8):
            if R.random()<.13: 
                bx(b*2,b*2+2,z+.3,z+.4,.3,1.0,al); continue
            window(b*2+.05,b*2+1.95,z+.45,z+3.75,.16,1,1,.12,al)
    for b in range(9): bx(b*2-.07,b*2+.07,0,T,-.28,.3,al,.01)
# 3×3 阵列保证边缘可平铺
for o in list(sc.collection.objects):
    for i in (-1,0,1):
        for j in (-1,0,1):
            if i or j: c=o.copy(); c.location=(i*T,0,j*T); sc.collection.objects.link(c)
sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.resolution_x=sc.render.resolution_y=RES; sc.view_settings.view_transform='Raw'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1.0
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=T; co=bpy.data.objects.new('c',c); co.location=(T/2,-30,T/2); co.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(co); sc.camera=co
sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'
def rd(p):
    sc.render.filepath=p; bpy.ops.render.render(write_still=True); i=bpy.data.images.load(p); a=np.empty(RES*RES*4,np.float32); i.pixels.foreach_get(a); return a.reshape(RES,RES,4)[::-1,:,:3]
col=rd(f'/tmp/claude-0/s/818713859262/scratchpad/blend/out/{K}_c.exr')
# 法线 + 玻璃遮罩
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt=m.node_tree; N=nt.nodes; o=N['Material Output']; g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Normal'],s.inputs[0]); cb=N.new('ShaderNodeCombineColor')
    for a,i,sg in (('X',0,.5),('Z',1,.5)):
        q=N.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; q.inputs[1].default_value=sg; q.inputs[2].default_value=.5; nt.links.new(s.outputs[a],q.inputs[0]); nt.links.new(q.outputs[0],cb.inputs[i])
    cb.inputs[2].default_value=1.0 if m.get('glass') else 0.0; e=N.new('ShaderNodeEmission'); nt.links.new(cb.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],o.inputs[0])
sc.cycles.samples=16; sc.cycles.use_denoising=False; n=rd(f'/tmp/claude-0/s/818713859262/scratchpad/blend/out/{K}_n.exr')
from PIL import Image
def srgb(a): a=np.clip(a,0,1); return np.where(a<.0031308,a*12.92,1.055*a**(1/2.4)-.055)
Image.fromarray((srgb(col*1.15)*255).astype(np.uint8)).save(f'tex/{K}_c.webp',quality=86,method=6)
Image.fromarray((np.clip(n,0,1)*255).astype(np.uint8)).save(f'tex/{K}_n.webp',quality=86,method=6)
Image.fromarray((srgb(col*1.15)*255).astype(np.uint8)).resize((640,640)).save(f'out/{K}.jpg')
