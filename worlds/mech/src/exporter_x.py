"""杂兵导出：python exporter_x.py 名字 分辨率 采样 → out/x名字.bin/.json + _a（颜色）_n（法线）_m（遮蔽/粗糙/发光）.png
和 lan.js 里「x 开头 = 自带三张贴图、整台一次绘制」的格式一致。棱边的圆角、磨损、锈、警示斜纹都是烘出来的，模型本身没有倒角。"""
import sys; sys.path.insert(0,'.')
from lib import *; import time, json, os, numpy as np
T0=time.time(); NAME,RES,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
import grunts; reset(); BN,EXT=getattr(grunts,NAME)(); BONES=[(b,q,V(c)) for b,q,c in BN]
OFF={'rifle':V((-14,0,8)),'blade':V((14,0,9))}
for o in PARTS:
    if o['bone'] in OFF:
        for v in o.data.vertices: v.co+=OFF[o['bone']]
BI={b[0]:i for i,b in enumerate(BONES)}; CENTER={b[0] for b in BONES if not b[0].endswith('.L')}
objs=[]
for o in PARTS:
    me=o.data; b=o['bone']; bi=BI[b if b in CENTER else b+'.L']; a=me.attributes.new('bone','INT','FACE'); a.data.foreach_set('value',[bi]*len(me.polygons)); s=me.attributes.new('side','INT','FACE'); s.data.foreach_set('value',[1 if o['side']=='L' else 0]*len(me.polygons)); objs.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); M=bpy.context.object
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0035,area_weight=.3,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
right=M.copy(); right.data=M.data.copy(); bpy.context.collection.objects.link(right); bm=bmesh.new(); bm.from_mesh(right.data); sl=bm.faces.layers.int['side']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[sl]==0],context='FACES'); bm.transform(Matrix.Scale(-1,4,(1,0,0))); bmesh.ops.reverse_faces(bm,faces=bm.faces[:]); bm.to_mesh(right.data); bm.free()
# ---------- 材质：sRGB 颜色 / 粗糙 / 掉漆程度 / 锈 ----------
PAL={'A':((.40,.39,.35),.62,1,.55),'A2':((.36,.19,.12),.72,.8,.8),'B':((.085,.088,.095),.6,.7,.35),'C':((.62,.43,.10),.6,1,.5),'F':((.25,.255,.27),.46,.6,.5),'S':((.50,.51,.53),.30,.3,.35),'K':((.035,.036,.04),.8,0,0),'G':((.45,.10,.06),.5,0,0)}
lin=lambda v: v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=False; sc.render.bake.margin=8
if os.environ.get('THREADS'): sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ['THREADS'])
imgs={k:bpy.data.images.new(k,RES,RES,float_buffer=True) for k in 'anm'}
for i in imgs.values(): i.colorspace_settings.name='Non-Color'
ALL=[]
def build(slot):
    col,ro,we,ru=PAL[slot]; m=bpy.data.materials.new('b'+slot); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; N.clear(); L=nt.links.new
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
    def noise(sc_,det=6,rough=.6,vec=None,scl=None):
        x=nd('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=sc_; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=rough; mp=nd('ShaderNodeMapping'); L(tc.outputs['Object'],mp.inputs['Vector'])
        if scl: mp.inputs['Scale'].default_value=scl
        L(mp.outputs[0],x.inputs['Vector']); return x.outputs[0]
    def rng(v,a,b,c=0,d=1): x=nd('ShaderNodeMapRange'); L(v,x.inputs['Value']); x.inputs['From Min'].default_value=a; x.inputs['From Max'].default_value=b; x.inputs['To Min'].default_value=c; x.inputs['To Max'].default_value=d; return x.outputs[0]
    def mix(f,a,b):
        x=nd('ShaderNodeMix',data_type='RGBA'); x.inputs[0].default_value=0
        if isinstance(f,(int,float)): x.inputs[0].default_value=f
        else: L(f,x.inputs[0])
        for i,v in ((6,a),(7,b)):
            if isinstance(v,tuple): x.inputs[i].default_value=(*v,1)
            else: L(v,x.inputs[i])
        return x.outputs[2]
    tc=nd('ShaderNodeTexCoord'); ge=nd('ShaderNodeNewGeometry'); bv=nd('ShaderNodeBevel',samples=8); bv.inputs['Radius'].default_value=.075 if NAME=='yi' else .12
    dt=nd('ShaderNodeVectorMath',operation='DOT_PRODUCT'); L(bv.outputs[0],dt.inputs[0]); L(ge.outputs['Normal'],dt.inputs[1]); edge=rng(dt.outputs['Value'],.992,.84)
    big,fine,streak=noise(.9,5),noise(4.2,8,.7),noise(1.1,8,.62,None,(5,5,.45))
    # 接缝：按朝向选平面坐标的砖缝
    sp=nd('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],sp.inputs[0]); sn=nd('ShaderNodeSeparateXYZ'); L(ge.outputs['Normal'],sn.inputs[0]); side=mth('GREATER_THAN',mth('ABSOLUTE',sn.outputs[0]),.7); u=mth('ADD',mth('MULTIPLY',sp.outputs[0],mth('SUBTRACT',1,side)),mth('MULTIPLY',sp.outputs[1],side)); cb=nd('ShaderNodeCombineXYZ'); L(u,cb.inputs[0]); L(sp.outputs[2],cb.inputs[1])
    br=nd('ShaderNodeTexBrick'); L(cb.outputs[0],br.inputs['Vector']); br.inputs['Scale'].default_value=.62 if NAME=='yi' else .42; br.inputs['Mortar Size'].default_value=.011; br.inputs['Mortar Smooth'].default_value=.2; br.inputs['Brick Width'].default_value=.9; br.inputs['Row Height'].default_value=.62; seam=br.outputs['Fac'] if slot in ('A','A2') else None
    base=tuple(lin(v) for v in col); c0=mix(rng(big,.3,.7),tuple(v*.78 for v in base),tuple(min(1,v*1.16) for v in base))
    if slot=='C': s=mth('FRACT',mth('MULTIPLY',mth('ADD',u,sp.outputs[2]),.85)); c0=mix(mth('GREATER_THAN',s,.5),c0,(.016,.016,.018))
    ch=mth('MULTIPLY',mth('MULTIPLY',edge,rng(fine,.38,.6),True),we,True); spot=mth('MULTIPLY',rng(noise(2.4,9,.72),.63,.70),we*.8,True); worn=mth('MAXIMUM',ch,spot)
    c1=mix(worn,c0,(.20,.205,.215)); rust=mth('MULTIPLY',rng(streak,.52,.72),ru*.85,True); c2=mix(rust,c1,mix(rng(fine,.35,.65),(.10,.032,.012),(.20,.075,.026)))
    if seam: c2=mix(mth('MULTIPLY',seam,.8),c2,(.012,.012,.013))
    aoN=nd('ShaderNodeAmbientOcclusion',samples=8); aoN.inputs['Distance'].default_value=1.6; ao2=nd('ShaderNodeAmbientOcclusion',samples=6); ao2.inputs['Distance'].default_value=.3; ao=mth('MULTIPLY',aoN.outputs['AO'],ao2.outputs['AO']); 
    if seam: ao=mth('MULTIPLY',ao,rng(seam,0,1,1,.35))
    rr=mth('ADD',mth('ADD',ro,mth('MULTIPLY',rust,.28)),mth('MULTIPLY',mth('SUBTRACT',fine,.5),.22)); rr=mth('SUBTRACT',rr,mth('MULTIPLY',worn,.22),True); cm=nd('ShaderNodeCombineColor'); L(ao,cm.inputs[0]); L(rr,cm.inputs[1]); cm.inputs[2].default_value=1 if slot=='G' else 0
    h=mth('ADD',mth('MULTIPLY',fine,.05),mth('MULTIPLY',spot,-.03)); 
    if seam: h=mth('SUBTRACT',h,mth('MULTIPLY',seam,.22))
    bp=nd('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.25; L(h,bp.inputs['Height']); L(bv.outputs[0],bp.inputs['Normal'])
    em=nd('ShaderNodeEmission'); df=nd('ShaderNodeBsdfDiffuse'); L(bp.outputs[0],df.inputs['Normal']); out=nd('ShaderNodeOutputMaterial'); ti=nd('ShaderNodeTexImage'); N.active=ti
    def use(k): ti.image=imgs[k]; L({'a':c2,'m':cm.outputs[0]}.get(k),em.inputs[0]) if k!='n' else None; L((df if k=='n' else em).outputs[0],out.inputs[0])
    ALL.append(use); return m
for s in M.material_slots: s.material=build(s.material.name.split('.')[0])
bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active=M; RAW={}
for k in 'anm':
    for f in ALL: f(k)
    bpy.ops.object.bake(type='NORMAL' if k=='n' else 'EMIT',margin=8); a=np.empty(RES*RES*4,np.float32); imgs[k].pixels.foreach_get(a); a=a.reshape(RES,RES,4)[...,:3]; a=np.clip(a,0,1); RAW[k]=np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055) if k=='a' else a; np.save('out/x%s_%s.npy'%(NAME,k),(RAW[k]*255+.5).astype(np.uint8)[::-1]); print('bake',k,round(time.time()-T0,1),flush=True)
# ---------- 写出（同 exporter.py） ----------
C=lambda v:(v[0],v[2],-v[1]); me=M.data; me.calc_loop_triangles(); nl=len(me.loops); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv); no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
nt=len(me.loop_triangles); tl=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',tl); pb=[d.value for d in me.attributes['bone'].data]; ps=[d.value for d in me.attributes['side'].data]; lb=np.empty(nl,np.int32); ls=np.empty(nl,np.int32)
for p in me.polygons: lb[p.loop_start:p.loop_start+p.loop_total]=pb[p.index]; ls[p.loop_start:p.loop_start+p.loop_total]=ps[p.index]
P=co[lv].copy()
for b,o in OFF.items(): P[lb==BI[b]]-=np.array(o)
P=np.stack([P[:,0],P[:,2],-P[:,1]],1); No=np.stack([no[:,0],no[:,2],-no[:,1]],1); key=np.concatenate([np.round(P*2000).astype(np.int32),np.round(No*120).astype(np.int32),np.round(uv*8192).astype(np.int32),lb[:,None]],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); P=P[ix];No=No[ix];uv=uv[ix];Bn=lb[ix];Sd=ls[ix]; tri=inv[tl]; SC=float(np.abs(P).max()*1.001); buf=b''; meta=dict(nv=len(P),ni=int(tri.size),scale=SC,groups=[['X',0,int(tri.size)]],off={})
def add(n,b):
    global buf
    while len(buf)%4: buf+=b'\0'
    meta['off'][n]=len(buf); buf+=b
add('pos',np.round(P/SC*32767).astype('<i2').tobytes()); add('nor',np.round(np.clip(No,-1,1)*127).astype('i1').tobytes()); add('uv',np.round(np.clip(uv,0,1)*65535).astype('<u2').tobytes()); add('bone',Bn.astype('u1').tobytes()); add('side',Sd.astype('u1').tobytes()); add('idx',tri.astype('<u2').tobytes())
meta['idx32']=False; meta['bones']=[[b,q,[round(x,4) for x in C(c)]] for b,q,c in BONES]; meta['wingAxis']=[0,0,1]; meta['decal']=dict(v=[],i=[]); meta['ext']=dict(muzzle=[round(x,3) for x in C(EXT['muzzle'])],blade=list(EXT['blade']),noz=EXT['noz']); meta['tex']=1; meta['metal']=.34
open('out/x'+NAME+'.bin','wb').write(buf); json.dump(meta,open('out/x'+NAME+'.json','w'),separators=(',',':')); print('verts',len(P),'tris',tri.size//3,'bin',len(buf),round(time.time()-T0,1))
