"""潜蛟 eel 专用导出器 = exporter.py + 实例化（foes_eel.INST：管段只建 3 种，其余在写出时平移复制、重映射骨骼，共用 UV 与烘焙；复制体只在烘焙遮蔽时当遮挡物）。
用法（在 src/ 下，bpy 4.x 的 python）：python exporter_eel.py eel 2048 12   →  out/eel.bin / eel.json / eel_mask.png（再转成 webp q80 放进 assets/lan/）"""
import sys; sys.path.insert(0,'.')
from lib import *; import lan, post, time, json, numpy as np
from mathutils.bvhtree import BVHTree
T0=time.time()
NAME,RES,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
if NAME=='lan':
    reset()
    for f in lan.BUILD: f()
    lan.rifle(); lan.blade(); post.stretch()
    OFF={'rifle':V((-9,0,8)),'blade':V((9,0,9))}
    for o in PARTS:
        if o['bone'] in OFF:
            for v in o.data.vertices: v.co+=OFF[o['bone']]
    J=post.joint; U=1.6
    n=V((.84,.54,0)).normalized().cross(V((-.20,-.10,1))).normalized(); WR=V(lan.WINGROOT)+V((0,0,U))
    hs=lambda z: 8.05-(8.05-z)*1.22+U
    BONES=[('root',None,(0,0,0)),('hips','root',(0,0,8.7+U)),('spine','hips',(0,0,9.3+U)),('chest','spine',(0,0,10.8+U)),('neck','chest',(0,-.05,13.75+U)),('head','neck',(0,-.05,14.25+U)),
     ('clav.L','chest',(1.5,0,12.95+U)),('pauldron.L','clav.L',(2.1,0,13.15+U)),('upperarm.L','clav.L',(2.78,0,12.75+U)),('forearm.L','upperarm.L',(3.0,.05,10.42+U)),('hand.L','forearm.L',(3.05,0,8.02+U)),
     ('f1.L','hand.L',(3.05+.07*1.22,-.02,hs(7.08))),('f2.L','f1.L',(3.05+.09*1.22,-.02,hs(6.73))),('shield.L','forearm.L',(3.7,.06,9.5+U)),
     ('skirtF.L','hips',(.9,-.85,9.05+U)),('skirtS.L','hips',(1.6,0,9.0+U)),('skirtB.L','hips',(.85,.75,9.0+U)),
     ('thigh.L','hips',tuple(J((1.05,0,8.3)))),('knee.L','thigh.L',tuple(J((1.24,-.05,4.92)))),('shin.L','thigh.L',tuple(J((1.24,-.05,4.92)))),('calf.L','shin.L',tuple(J((1.33,1.08,3.05)))),
     ('foot.L','shin.L',(1.66,.2,1.37)),('toe.L','foot.L',(1.66,-1.3,.35)),
     ('wing.L','chest',(1.3,1.75,12.85+U)),('w1.L','wing.L',tuple(WR)),('w2.L','wing.L',tuple(WR)),('w3.L','wing.L',tuple(WR)),('rifle',None,(0,0,0)),('blade',None,(0,0,0))]
else:
    import foes_eel as foes; reset(); OFF={}; BONES=[(b,p,V(c)) for b,p,c in getattr(foes,NAME)()]; n=V((0,0,1))
INSTS=dict(getattr(foes,'INST',{})) if NAME!='lan' else {}   # 实例化：{变体号:[(dy,{源骨骼:目标骨骼})]}，零件上 ob['inst']=变体号
BI={b[0]:i for i,b in enumerate(BONES)}
CENTER={b[0] for b in BONES if not b[0].endswith('.L')}
SLOTS=['A','A2','B','C','F','S','G','K','V']
dg=bpy.context.evaluated_depsgraph_get()
objs=[]; dups=[]
for o in PARTS:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    a=me.attributes.new('bone','INT','FACE'); b=o['bone']; bi=BI[b if b in CENTER else b+'.L']
    a.data.foreach_set('value',[bi]*len(me.polygons))
    s=me.attributes.new('side','INT','FACE'); s.data.foreach_set('value',[1 if o['side']=='L' else 0]*len(me.polygons))
    iv=o.get('inst',0); ia=me.attributes.new('inst','INT','FACE'); ia.data.foreach_set('value',[iv]*len(me.polygons))
    q=bpy.data.objects.new('x',me); bpy.context.collection.objects.link(q); objs.append(q)
    for dy,_ in INSTS.get(iv,[]):   # 复制体只参与遮蔽烘焙，不占 UV
        dm=me.copy(); dm.transform(Matrix.Translation((0,dy,0))); d=bpy.data.objects.new('d',dm); bpy.context.collection.objects.link(d); dups.append(d)
for o in PARTS: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for q in objs: q.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); M=bpy.context.object; M.name='LAN'
if dups:
    bpy.ops.object.select_all(action='DESELECT')
    for q in dups: q.select_set(True)
    bpy.context.view_layer.objects.active=dups[0]; bpy.ops.object.join(); DUP=bpy.context.object; DUP.name='DUP'
    bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active=M
print('joined',len(M.data.vertices),'t',time.time()-T0)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0015,area_weight=.2,scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT'); print('uv',time.time()-T0)
# 镜像右半边：只作遮挡
right=M.copy(); right.data=M.data.copy(); bpy.context.collection.objects.link(right)
bm=bmesh.new(); bm.from_mesh(right.data); sl=bm.faces.layers.int['side']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[sl]==0],context='FACES'); bm.transform(Matrix.Scale(-1,4,(1,0,0))); bmesh.ops.reverse_faces(bm,faces=bm.faces[:]); bm.to_mesh(right.data); bm.free(); right.name='R'
if dups:
    r2=DUP.copy(); r2.data=DUP.data.copy(); bpy.context.collection.objects.link(r2)
    bm=bmesh.new(); bm.from_mesh(r2.data); sl=bm.faces.layers.int['side']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[sl]==0],context='FACES'); bm.transform(Matrix.Scale(-1,4,(1,0,0))); bmesh.ops.reverse_faces(bm,faces=bm.faces[:]); bm.to_mesh(r2.data); bm.free(); r2.name='R2'

# ---------- 烘焙：R=环境遮蔽 G=边缘磨损 B=竖向流痕 ----------
if RES>0:
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=2
    img=bpy.data.images.new('mask',RES,RES,float_buffer=True); img.colorspace_settings.name='Non-Color'
    m=bpy.data.materials.new('bake'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; N.clear(); L=nt.links.new
    def nd(t,**k):
        q=N.new(t)
        for a,b in k.items(): setattr(q,a,b)
        return q
    ao=nd('ShaderNodeAmbientOcclusion',samples=8); ao.inputs['Distance'].default_value=1.7
    ao2=nd('ShaderNodeAmbientOcclusion',samples=6); ao2.inputs['Distance'].default_value=.22
    mu=nd('ShaderNodeMath',operation='MULTIPLY'); L(ao.outputs['AO'],mu.inputs[0]); L(ao2.outputs['AO'],mu.inputs[1])
    bv=nd('ShaderNodeBevel',samples=6); bv.inputs['Radius'].default_value=.055; ge=nd('ShaderNodeNewGeometry')
    dt=nd('ShaderNodeVectorMath',operation='DOT_PRODUCT'); L(bv.outputs[0],dt.inputs[0]); L(ge.outputs['Normal'],dt.inputs[1])
    ed=nd('ShaderNodeMapRange'); ed.inputs['From Min'].default_value=.995; ed.inputs['From Max'].default_value=.86; L(dt.outputs['Value'],ed.inputs['Value'])
    tc=nd('ShaderNodeTexCoord')
    nz=nd('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.6; nz.inputs['Detail'].default_value=8; nz.inputs['Roughness'].default_value=.7; L(tc.outputs['Object'],nz.inputs['Vector'])
    nr=nd('ShaderNodeMapRange'); nr.inputs['From Min'].default_value=.36; nr.inputs['From Max'].default_value=.62; L(nz.outputs[0],nr.inputs['Value'])
    em=nd('ShaderNodeMath',operation='MULTIPLY'); L(ed.outputs[0],em.inputs[0]); L(nr.outputs[0],em.inputs[1])
    mp=nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,5,.5); L(tc.outputs['Object'],mp.inputs['Vector'])
    n2=nd('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.0; n2.inputs['Detail'].default_value=9; n2.inputs['Roughness'].default_value=.62; L(mp.outputs[0],n2.inputs['Vector'])
    cb=nd('ShaderNodeCombineColor'); L(mu.outputs[0],cb.inputs[0]); L(em.outputs[0],cb.inputs[1]); L(n2.outputs[0],cb.inputs[2])
    e=nd('ShaderNodeEmission'); L(cb.outputs[0],e.inputs[0]); out=nd('ShaderNodeOutputMaterial'); L(e.outputs[0],out.inputs[0])
    ti=nd('ShaderNodeTexImage'); ti.image=img; N.active=ti
    old=[s.material for s in M.material_slots]
    for s in M.material_slots: s.material=m
    bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active=M
    bpy.ops.object.bake(type='EMIT',margin=6); print('bake',time.time()-T0)
    a=np.empty(RES*RES*4,np.float32); img.pixels.foreach_get(a); a=a.reshape(RES,RES,4)[::-1,:,:3]
    from scipy.ndimage import median_filter,gaussian_filter
    a=np.nan_to_num(a); a[...,0]=gaussian_filter(median_filter(a[...,0],3),.6); a[...,1]=gaussian_filter(median_filter(a[...,1],3),.5)
    from PIL import Image
    Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save('out/'+NAME+'_mask.png')
    for s,o in zip(M.material_slots,old): s.material=o

# ---------- 贴花 ----------
def tree(o): 
    b=bmesh.new(); b.from_mesh(o.data); t=BVHTree.FromBMesh(b); b.free(); return t
TR=[tree(M),tree(right)]; AT=json.load(open('out/decal.json')); DEC=[]; miss=[]
def place(name,p,d,up,w,bone,flip=False,nx=8,off=.014):
    x,y,W,H=AT[name]; h=w*H/W; d=V(d).normalized(); up=V(up); rt=d.cross(up).normalized(); up=rt.cross(d).normalized(); p=V(p); ny=max(2,int(nx*h/w+.5))
    g=[]; ds=[]
    for j in range(ny+1):
        for i in range(nx+1):
            q=p+rt*(i/nx-.5)*w+up*(j/ny-.5)*h-d*4; best=None
            for t in TR:
                r=t.ray_cast(q,d,9)
                if r[0] and (best is None or r[3]<best[3]): best=r
            if best is None: miss.append((name,'miss')); return
            g.append((best[0]-d*off,best[1])); ds.append(best[3])
    if max(ds)-min(ds)>w*.9: miss.append((name,p[:],'jump',round(max(ds)-min(ds),2)))
    DEC.append(dict(bone=bone,nx=nx,ny=ny,g=g,uv=[x/1024,1-(y+H)/1024,(x+W)/1024,1-y/1024]))
if NAME=='lan':
    F=(0,1,0); Bk=(0,-1,0); LX=(-1,0,0); RX=(1,0,0); UP=(0,0,1)
    place('lan',(-1.18,0,13.52),(0,1,.12),UP,.62,'chest'); place('ser',(1.18,0,13.52),(0,1,.12),UP,.42,'chest'); place('seal',(1.30,0,14.62),(0,1,-.12),UP,.3,'chest')
    place('lock',(0,0,13.0),(0,1,.3),UP,.42,'chest')
    for s in (1,-1):
        sd='.L' if s>0 else '.R'; ix=(-s,0,0)
        place('n01',(s*2.95,0,15.12),F,UP,.74,'pauldron'+sd)
        place('hot',(s*3.55,0,15.36),Bk,UP,.62,'pauldron'+sd)
        place('lan2' if s>0 else 'seal',(0,.06,11.55),ix,UP,.62,'shield'+sd); place('tick',(0,.06,9.55),ix,UP,.5,'shield'+sd)
        place('step',(s*1.66,-1.55,3),(0,.0,-1),(0,1,0),.5,'toe'+sd) if False else None
        place('ser',(0,.35,12.75),ix,UP,.55,'upperarm'+sd)
        place('n01',(0,-.35,8.55),ix,UP,.62,'thigh'+sd); place('team',(0,.05,7.2),ix,UP,.8,'thigh'+sd)
        place('hotW',(0,.25,4.35),ix,UP,.62,'shin'+sd); place('lan',(s*1.66,0,4.62),F,UP,.36,'shin'+sd) if False else None
        place('strip',(s*.95,0,9.05),F,(.0,0,1),.5,'skirtF'+sd); place('step',(s*.8,0,9.62),Bk,UP,.45,'skirtB'+sd)
        nn=V((n.x*s,n.y,0)); w0=WR.copy(); w0.x*=s
        along=V((-.20*s,-.10,1)).normalized()
        c=w0-along*1.35+V((.84*s,.54,0)).normalized()*(-.02)
        place('lan' ,c,-nn,V((.84*s,.54,0)) if s<0 else V((-.84*s,-.54,0)),1.55,'w3'+sd)
    place('hot',(.55,0,13.0),Bk,UP,.55,'chest') if False else None
    place('sealW',(-.86,0,15.0),Bk,UP,.5,'chest'); place('serW',(.86,0,14.85),Bk,UP,.5,'chest')
    RO=OFF['rifle']; place('lan',RO+V((0,-.35,.3)),RX,UP,.95,'rifle'); place('lan',RO+V((0,-.35,.3)),LX,UP,.95,'rifle')
    place('strip',RO+V((0,1.5,.05)),RX,UP,.6,'rifle'); place('strip',RO+V((0,1.5,.05)),LX,UP,.6,'rifle')
print('decals',len(DEC),'miss',miss)

# ---------- 写出 ----------
C=lambda v:(v[0],v[2],-v[1])
me=M.data; me.calc_loop_triangles(); nl=len(me.loops)
co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv)
no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3)
uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
nt=len(me.loop_triangles); tl=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',tl)
tp=np.empty(nt,np.int32); me.loop_triangles.foreach_get('polygon_index',tp)
pm=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',pm)
pb=np.array([d.value for d in me.attributes['bone'].data],np.int32); ps=np.array([d.value for d in me.attributes['side'].data],np.int32); pi=np.array([d.value for d in me.attributes['inst'].data],np.int32)
slot=[SLOTS.index(s.material.name.split('.')[0]) for s in M.material_slots]; tm=np.array(slot)[pm[tp]]
lb=np.empty(nl,np.int32); ls=np.empty(nl,np.int32); lp=np.empty(nl,np.int32); li=np.empty(nl,np.int32)
for p in me.polygons: lb[p.loop_start:p.loop_start+p.loop_total]=pb[p.index]; ls[p.loop_start:p.loop_start+p.loop_total]=ps[p.index]; li[p.loop_start:p.loop_start+p.loop_total]=pi[p.index]
P=co[lv]
for b,o in OFF.items(): k=lb==BI[b]; P[k]-=np.array(o)
P=np.stack([P[:,0],P[:,2],-P[:,1]],1); No=np.stack([no[:,0],no[:,2],-no[:,1]],1)
key=np.concatenate([np.round(P*2000).astype(np.int32),np.round(No*120).astype(np.int32),np.round(uv*8192).astype(np.int32),lb[:,None],li[:,None]],1)
uq,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
P=P[ix];No=No[ix];UVv=uv[ix];Bn=lb[ix];Sd=ls[ix];In=li[ix]
tri=inv[tl].reshape(-1,3)
if INSTS:   # 把实例复制出来：同样的法线/UV，位置平移，骨骼改名
    Ps=[P];Ns=[No];Us=[UVv];Bs=[Bn];Ss=[Sd];Ts=[tri];Ms=[tm]; base=len(P)
    for v,lst in INSTS.items():
        sel=np.nonzero(In==v)[0]; tsel=np.all(In[tri]==v,axis=1); remap=np.full(len(P),-1,np.int64)
        for dy,mp in lst:
            bmp=np.arange(256)
            for a_,b_ in mp.items():
                for sf in ('','.L'):
                    if a_+sf in BI and b_+sf in BI: bmp[BI[a_+sf]]=BI[b_+sf]
            remap[sel]=base+np.arange(len(sel)); P2=P[sel].copy(); P2[:,2]-=dy
            Ps.append(P2);Ns.append(No[sel]);Us.append(UVv[sel]);Bs.append(bmp[Bn[sel]]);Ss.append(Sd[sel]);Ts.append(remap[tri[tsel]]);Ms.append(tm[tsel]); base+=len(sel)
    P=np.concatenate(Ps);No=np.concatenate(Ns);UVv=np.concatenate(Us);Bn=np.concatenate(Bs);Sd=np.concatenate(Ss);tri=np.concatenate(Ts);tm=np.concatenate(Ms); assert tri.min()>=0
order=np.argsort(tm,kind='stable'); tri=tri[order]; tm=tm[order]
groups=[]; 
for s in range(len(SLOTS)):
    k=np.nonzero(tm==s)[0]
    if len(k): groups.append([SLOTS[s],int(k[0]*3),int(len(k)*3)])
SC=float(np.abs(P).max()*1.001)
import struct
def rgba(a,t): return a.astype(t).tobytes()
buf=b''; meta=dict(nv=len(P),ni=int(tri.size),scale=SC,groups=groups,off={})
def add(n,b):
    global buf
    while len(buf)%4: buf+=b'\0'
    meta['off'][n]=len(buf); buf+=b
add('pos',np.round(P/SC*32767).astype('<i2').tobytes()); add('nor',np.round(np.clip(No,-1,1)*127).astype('i1').tobytes()); add('uv',np.round(np.clip(UVv,0,1)*65535).astype('<u2').tobytes())
add('bone',Bn.astype('u1').tobytes()); add('side',Sd.astype('u1').tobytes()); add('idx',tri.astype('<u4').tobytes() if len(P)>65535 else tri.astype('<u2').tobytes())
meta['idx32']=len(P)>65535
meta['bones']=[[b,p,[round(x,4) for x in C(c)]] for b,p,c in BONES]; meta['wingAxis']=[round(x,5) for x in C(n)]
dv=[];di=[]
for D in DEC:
    b0=len(dv); nx,ny=D['nx'],D['ny']; u0,v0,u1,v1=D['uv']; of=OFF.get(D['bone'],V())
    for j in range(ny+1):
        for i in range(nx+1):
            p,nn=D['g'][j*(nx+1)+i]; p=p-of; dv.append([*[round(x,3) for x in C(p)],*[round(x,2) for x in C(nn)],round(u0+(u1-u0)*i/nx,4),round(v0+(v1-v0)*j/ny,4),D['bone']])
    for j in range(ny):
        for i in range(nx): a=b0+j*(nx+1)+i; di+=[a,a+1,a+nx+2,a,a+nx+2,a+nx+1]
meta['decal']=dict(v=dv,i=di)
open('out/'+NAME+'.bin','wb').write(buf); json.dump(meta,open('out/'+NAME+'.json','w'),separators=(',',':'))
print('verts',len(P),'tris',tri.size//3,'bin',len(buf),'groups',groups,'t',time.time()-T0)
bpy.ops.wm.save_as_mainfile(filepath='out/'+NAME+'.blend')
