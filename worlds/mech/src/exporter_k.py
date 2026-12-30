"""机群与小型敌机的导出：python exporter_k.py 模块.函数 输出名 分辨率 采样 [风格 rust|navy] → out/输出名.bin/.json + _a/_n/_m.npy
比 exporter_x 多了：按朝向铺的面板缝和铆钉、每块板的深浅差、顺气流的污痕、喷口熏黑；带倒角的旧模型（foes*.py）也能直接喂进来。"""
import sys; sys.path.insert(0,'.')
from lib import *; import time, json, os, numpy as np
T0=time.time(); SRC,NAME,RES,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); STY=sys.argv[5] if len(sys.argv)>5 else 'rust'
mod,fn=SRC.split('.'); reset(); R=getattr(__import__(mod),fn)(); BN,EXT=R if isinstance(R,tuple) else (R,None); BONES=[(b,q,V(c)) for b,q,c in BN]
BI={b[0]:i for i,b in enumerate(BONES)}; CENTER={b[0] for b in BONES if not b[0].endswith('.L')}
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); objs=[]; ymax=-1e9; ext=0
for o in list(PARTS):
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),depsgraph=dg); b=o['bone']; bi=BI[b if b in CENTER else b+'.L']; a=me.attributes.new('bone','INT','FACE'); a.data.foreach_set('value',[bi]*len(me.polygons)); s=me.attributes.new('side','INT','FACE'); s.data.foreach_set('value',[1 if o['side']=='L' else 0]*len(me.polygons)); q=bpy.data.objects.new('x',me); bpy.context.collection.objects.link(q); objs.append(q)
    if fn=='ray' and b in ('wing','tip'):   # 剪鳐的翼加厚：原来侧看只剩一条线
        for v in me.vertices: v.co.z*=1.9
    for v in me.vertices: ymax=max(ymax,v.co.y); ext=max(ext,*map(abs,v.co))
for o in PARTS: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); M=bpy.context.object
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(58),island_margin=.003,area_weight=.2,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
right=M.copy(); right.data=M.data.copy(); bpy.context.collection.objects.link(right); bm=bmesh.new(); bm.from_mesh(right.data); sl=bm.faces.layers.int['side']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[sl]==0],context='FACES'); bm.transform(Matrix.Scale(-1,4,(1,0,0))); bmesh.ops.reverse_faces(bm,faces=bm.faces[:]); bm.to_mesh(right.data); bm.free()
U=ext/12  # 尺寸单位：翼展 24 的机体 = 1
#        颜色 / 粗糙 / 掉漆 / 锈 / 面板缝
RUST={'A':((.315,.32,.335),.50,1,.40,1),'A2':((.43,.115,.08),.52,.9,.35,1),'B':((.13,.135,.145),.55,.7,.25,.6),'C':((.66,.41,.10),.55,1,.4,0),'F':((.23,.235,.25),.42,.6,.35,0),'S':((.52,.53,.55),.28,.3,.25,0),'K':((.03,.032,.038),.35,0,0,0),'V':((.03,.034,.042),.12,0,0,0),'G':((.45,.10,.06),.5,0,0,0)}
NAVY=dict(RUST,A=((.50,.53,.56),.46,.8,.10,1),A2=((.27,.31,.37),.48,.8,.08,1),B=((.12,.13,.15),.5,.6,.05,.5),C=((.80,.40,.10),.5,.8,.08,0),K=((.025,.03,.04),.10,0,0,0))
PAL=NAVY if STY=='navy' else RUST
lin=lambda v: v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=False; sc.render.bake.margin=6
if os.environ.get('THREADS'): sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ['THREADS'])
imgs={k:bpy.data.images.new(k,RES,RES,float_buffer=True) for k in 'anm'}
for i in imgs.values(): i.colorspace_settings.name='Non-Color'
ALL=[]
def build(slot):
    col,ro,we,ru,pan=PAL[slot]; m=bpy.data.materials.new('b'+slot); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; N.clear(); L=nt.links.new
    def nd(t,**k):
        x=N.new(t)
        for a,b in k.items(): setattr(x,a,b)
        return x
    def mth(op,a,b=None,cl=False):
        x=nd('ShaderNodeMath',operation=op,use_clamp=cl)
        for i,v in enumerate((a,b)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: L(v,x.inputs[i])
        return x.outputs[0]
    def noise(s,det=6,rough=.6,scl=None):
        x=nd('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=s/U; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=rough; mp=nd('ShaderNodeMapping'); L(tc.outputs['Object'],mp.inputs['Vector'])
        if scl: mp.inputs['Scale'].default_value=scl
        L(mp.outputs[0],x.inputs['Vector']); return x.outputs[0]
    def rng(v,a,b,c=0,d=1): x=nd('ShaderNodeMapRange'); L(v,x.inputs['Value']); x.inputs['From Min'].default_value=a; x.inputs['From Max'].default_value=b; x.inputs['To Min'].default_value=c; x.inputs['To Max'].default_value=d; return x.outputs[0]
    def mix(f,a,b):
        x=nd('ShaderNodeMix',data_type='RGBA')
        if isinstance(f,(int,float)): x.inputs[0].default_value=f
        else: L(f,x.inputs[0])
        for i,v in ((6,a),(7,b)):
            if isinstance(v,tuple): x.inputs[i].default_value=(*v,1)
            else: L(v,x.inputs[i])
        return x.outputs[2]
    sel=lambda f,a,b: mth('ADD',mth('MULTIPLY',a,mth('SUBTRACT',1,f)),mth('MULTIPLY',b,f))
    tc=nd('ShaderNodeTexCoord'); ge=nd('ShaderNodeNewGeometry'); bv=nd('ShaderNodeBevel',samples=8); bv.inputs['Radius'].default_value=.085*U
    dt=nd('ShaderNodeVectorMath',operation='DOT_PRODUCT'); L(bv.outputs[0],dt.inputs[0]); L(ge.outputs['Normal'],dt.inputs[1]); edge=rng(dt.outputs['Value'],.992,.86)
    big,fine,flow=noise(.8,5),noise(4.0,8,.7),noise(1.5,8,.65,(4.5,.42,4.5))
    sp=nd('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],sp.inputs[0]); sn=nd('ShaderNodeSeparateXYZ'); L(ge.outputs['Normal'],sn.inputs[0]); X_,Y_,Z_=sp.outputs; up=mth('GREATER_THAN',mth('ABSOLUTE',sn.outputs[2]),.62); sd=mth('MULTIPLY',mth('GREATER_THAN',mth('ABSOLUTE',sn.outputs[0]),.6),mth('SUBTRACT',1,up))
    u=sel(sd,X_,Y_); v=sel(up,Z_,Y_)
    def brick(scale,mort,off=.5):
        cb=nd('ShaderNodeCombineXYZ'); L(v,cb.inputs[0]); L(u,cb.inputs[1]); b=nd('ShaderNodeTexBrick'); b.offset=off; L(cb.outputs[0],b.inputs['Vector']); b.inputs['Scale'].default_value=scale/U; b.inputs['Mortar Size'].default_value=mort; b.inputs['Mortar Smooth'].default_value=.15; b.inputs['Brick Width'].default_value=1.25; b.inputs['Row Height'].default_value=.62; b.inputs['Color1'].default_value=(0,0,0,1); b.inputs['Color2'].default_value=(1,1,1,1); b.inputs['Mortar'].default_value=(.5,.5,.5,1); return b
    base=tuple(lin(q) for q in col); c0=mix(rng(big,.3,.7),tuple(q*.80 for q in base),tuple(min(1,q*1.14) for q in base)); seam=None
    if pan:
        b1=brick(.40,.012); b2=brick(.40,.055); b3=brick(1.05,.010,.3); s2=mth('MULTIPLY',b3.outputs['Fac'],mth('GREATER_THAN',noise(.5,2),.52)); seam=mth('MULTIPLY',mth('MAXIMUM',b1.outputs['Fac'],mth('MULTIPLY',s2,.75)),pan); tone=nd('ShaderNodeSeparateColor'); L(b1.outputs['Color'],tone.inputs[0]); c0=mix(mth('MULTIPLY',tone.outputs[0],.42),c0,tuple(q*.62 for q in base))
        g=.30*U; cell=lambda q: mth('SUBTRACT',mth('FRACT',mth('DIVIDE',q,g)),.5); a_,b_=cell(u),cell(v); d=mth('SQRT',mth('ADD',mth('MULTIPLY',a_,a_),mth('MULTIPLY',b_,b_))); riv=mth('MULTIPLY',mth('MULTIPLY',mth('LESS_THAN',d,.17),mth('GREATER_THAN',b2.outputs['Fac'],.5)),mth('SUBTRACT',1,rng(b1.outputs['Fac'],0,.3)),True)
    if slot=='C': s=mth('FRACT',mth('MULTIPLY',mth('ADD',u,v),1.1/U)); c0=mix(mth('GREATER_THAN',s,.5),c0,(.016,.016,.018))
    chip=mth('MULTIPLY',mth('MULTIPLY',edge,rng(fine,.36,.58),True),we,True); spot=mth('MULTIPLY',rng(noise(1.6,7,.66),.65,.72),we*.6,True); worn=mth('MAXIMUM',chip,spot)
    c1=mix(worn,c0,(.26,.265,.275)); rust=mth('MULTIPLY',rng(flow,.54,.74),ru,True); c2=mix(rust,c1,mix(rng(fine,.35,.65),(.085,.030,.012),(.17,.066,.024)))
    grime=mth('MULTIPLY',rng(noise(1.0,8,.65,(3.2,.5,3.2)),.46,.70),.45,True); c2=mix(grime,c2,(.018,.017,.018))
    if slot not in ('G',): soot=mth('MULTIPLY',rng(mth('ADD',Y_,mth('MULTIPLY',fine,1.4*U)),ymax-3.6*U,ymax-.4*U),.75,True); c2=mix(soot,c2,(.022,.019,.018))
    if seam: c2=mix(mth('MULTIPLY',seam,.85),c2,(.010,.010,.011)); c2=mix(mth('MULTIPLY',riv,.55),c2,(.15,.15,.16))
    a1=nd('ShaderNodeAmbientOcclusion',samples=8); a1.inputs['Distance'].default_value=1.5*U; a2=nd('ShaderNodeAmbientOcclusion',samples=6); a2.inputs['Distance'].default_value=.3*U; ao=mth('MULTIPLY',a1.outputs['AO'],a2.outputs['AO'])
    if seam: ao=mth('MULTIPLY',ao,rng(seam,0,1,1,.4))
    rr=mth('ADD',mth('ADD',ro,mth('MULTIPLY',mth('ADD',rust,grime),.26)),mth('MULTIPLY',mth('SUBTRACT',fine,.5),.26)); rr=mth('SUBTRACT',rr,mth('MULTIPLY',worn,.20),True); cm=nd('ShaderNodeCombineColor'); L(ao,cm.inputs[0]); L(rr,cm.inputs[1]); cm.inputs[2].default_value=1 if slot=='G' else 0
    h=mth('ADD',mth('MULTIPLY',fine,.035),mth('MULTIPLY',spot,-.03))
    if seam: h=mth('SUBTRACT',h,mth('MULTIPLY',seam,.24)); h=mth('ADD',h,mth('MULTIPLY',riv,.10))
    bp=nd('ShaderNodeBump'); bp.inputs['Strength'].default_value=.6; bp.inputs['Distance'].default_value=.22*U; L(h,bp.inputs['Height']); L(bv.outputs[0],bp.inputs['Normal'])
    em=nd('ShaderNodeEmission'); df=nd('ShaderNodeBsdfDiffuse'); L(bp.outputs[0],df.inputs['Normal']); out=nd('ShaderNodeOutputMaterial'); ti=nd('ShaderNodeTexImage'); N.active=ti
    def use(k): ti.image=imgs[k]; L({'a':c2,'m':cm.outputs[0]}.get(k),em.inputs[0]) if k!='n' else None; L((df if k=='n' else em).outputs[0],out.inputs[0])
    ALL.append(use); return m
seen={}
for s in M.material_slots:
    n=s.material.name.split('.')[0]; seen[n]=seen.get(n) or build(n); s.material=seen[n]
right.data.materials.clear()
for s in M.material_slots: right.data.materials.append(s.material)
bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active=M
for k in 'anm':
    for f in ALL: f(k)
    bpy.ops.object.bake(type='NORMAL' if k=='n' else 'EMIT',margin=6); a=np.empty(RES*RES*4,np.float32); imgs[k].pixels.foreach_get(a); a=np.clip(a.reshape(RES,RES,4)[...,:3],0,1); a=np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055) if k=='a' else a; np.save('out/%s_%s.npy'%(NAME,k),(a*255+.5).astype(np.uint8)[::-1]); print('bake',k,round(time.time()-T0,1),flush=True)
C=lambda v:(v[0],v[2],-v[1]); me=M.data; me.calc_loop_triangles(); nl=len(me.loops); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv); no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
nt=len(me.loop_triangles); tl=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',tl); pb=[d.value for d in me.attributes['bone'].data]; ps=[d.value for d in me.attributes['side'].data]; lb=np.empty(nl,np.int32); ls=np.empty(nl,np.int32)
for q in me.polygons: lb[q.loop_start:q.loop_start+q.loop_total]=pb[q.index]; ls[q.loop_start:q.loop_start+q.loop_total]=ps[q.index]
P=co[lv]; P=np.stack([P[:,0],P[:,2],-P[:,1]],1); No=np.stack([no[:,0],no[:,2],-no[:,1]],1); key=np.concatenate([np.round(P*2000).astype(np.int32),np.round(No*120).astype(np.int32),np.round(uv*8192).astype(np.int32),lb[:,None]],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); P=P[ix];No=No[ix];uv=uv[ix];Bn=lb[ix];Sd=ls[ix]; tri=inv[tl]; SC=float(np.abs(P).max()*1.001); buf=b''; meta=dict(nv=len(P),ni=int(tri.size),scale=SC,groups=[['X',0,int(tri.size)]],off={}); assert len(P)<65536
def add(n,b):
    global buf
    while len(buf)%4: buf+=b'\0'
    meta['off'][n]=len(buf); buf+=b
add('pos',np.round(P/SC*32767).astype('<i2').tobytes()); add('nor',np.round(np.clip(No,-1,1)*127).astype('i1').tobytes()); add('uv',np.round(np.clip(uv,0,1)*65535).astype('<u2').tobytes()); add('bone',Bn.astype('u1').tobytes()); add('side',Sd.astype('u1').tobytes()); add('idx',tri.astype('<u2').tobytes())
meta['idx32']=False; meta['bones']=[[b,q,[round(x,4) for x in C(c)]] for b,q,c in BONES]; meta['wingAxis']=[0,1,0]; meta['decal']=dict(v=[],i=[]); meta['tex']=1; meta['metal']=.34
if EXT: meta['ext']=dict(muzzle=[round(x,3) for x in C(EXT['muzzle'])])
open('out/%s.bin'%NAME,'wb').write(buf); json.dump(meta,open('out/%s.json'%NAME,'w'),separators=(',',':')); full=int(sum(1 if s==0 else 2 for s in Sd[tri[::3]])); print(NAME,'verts',len(P),'整机三角面',full,'bin',len(buf),round(time.time()-T0,1))
