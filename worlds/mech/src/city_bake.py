from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter
from PIL import Image
import os
RES=int(sys.argv[2]); SPP=int(sys.argv[3]); SUNRES=int(sys.argv[4]) if len(sys.argv)>4 else RES*2; print('uvs',[u.name for u in nearO.data.uv_layers],flush=True)
me=nearO.data; UV0=me.uv_layers[0].name; names=[s.material.name.split('.')[0] for s in nearO.material_slots]; L_=names.index('LEAF')
pm=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',pm)
lm=me.uv_layers.new(name='LM'); me.uv_layers.active=lm
bpy.ops.object.select_all(action='DESELECT'); nearO.select_set(True); bpy.context.view_layer.objects.active=nearO
me.polygons.foreach_set('select',(pm!=L_)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=.0006,area_weight=0); bpy.ops.object.mode_set(mode='OBJECT'); print('uv2',round(time.time()-T0,1),flush=True)
# 光照图密度权重：把不重要的大面（沉城高楼、海堤…）的 UV 岛缩小，再整体重排一次，老城区的像素密度就不会被摊薄
lw=np.empty(len(me.polygons),np.float32); me.attributes['lmw'].data.foreach_get('value',lw); lt=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_total',lt); wl=np.repeat(lw,lt); lm=me.uv_layers['LM']
def uvarea():
    me.calc_loop_triangles(); n=len(me.loop_triangles); tl=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('loops',tl); tp=np.empty(n,np.int32); me.loop_triangles.foreach_get('polygon_index',tp); u=np.empty(len(me.loops)*2,np.float32); lm.data.foreach_get('uv',u); u=u.reshape(-1,2)[tl].reshape(-1,3,2)
    vi=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); p=co.reshape(-1,3)[vi][tl].reshape(-1,3,3); k=(pm[tp]!=L_)
    a2=np.abs(np.cross(u[:,1]-u[:,0],u[:,2]-u[:,0]))/2; a3=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)/2; w1=k&(lw[tp]==1); return a2[k].sum(),a3[k].sum(),math.sqrt(a2[w1].sum()/a3[w1].sum())
print('lm fill %.3f area %.0f m2, texels/m (w=1) @RES %.2f @SUN %.2f'%(lambda r:(r[0],r[1],r[2]*max(RES,1),r[2]*SUNRES))(uvarea()),flush=True)
if 1:   # 总是重排：FRACTION 的边距是实打实的像素，比 smart_project 默认的 SCALED 省一半以上的空白
    u=np.empty(len(me.loops)*2,np.float32); lm.data.foreach_get('uv',u); u=u.reshape(-1,2)*wl[:,None]; lm.data.foreach_set('uv',u.ravel())
    me.polygons.foreach_set('select',(pm!=L_)); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',scale=True,merge_overlap=False,margin_method='FRACTION',margin=float(os.environ.get('MG',.0008)),shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); me=nearO.data; lm=me.uv_layers['LM']
    print('repack %.1fs: fill %.3f area %.0f m2, texels/m (w=1) @RES %.2f @SUN %.2f'%(lambda r:(time.time()-T0,r[0],r[1],r[2]*max(RES,1),r[2]*SUNRES))(uvarea()),flush=True)
me=nearO.data; lm=me.uv_layers['LM']; print('uvs',[u.name for u in me.uv_layers])
def dn(a,name):
    H_,W_=a.shape[:2]; im=bpy.data.images.new('dn',W_,H_,float_buffer=True,alpha=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.concatenate([a[::-1],np.ones((H_,W_,1),np.float32)],-1).astype(np.float32).ravel())
    sc.use_nodes=True; nt=sc.node_tree; nt.nodes.clear(); i=nt.nodes.new('CompositorNodeImage'); i.image=im; d=nt.nodes.new('CompositorNodeDenoise'); d.use_hdr=True; o=nt.nodes.new('CompositorNodeComposite'); nt.links.new(i.outputs[0],d.inputs[0]); nt.links.new(d.outputs[0],o.inputs[0])
    sc.render.resolution_x,sc.render.resolution_y=W_,H_; sc.render.resolution_percentage=100; sc.render.image_settings.file_format='OPEN_EXR'; sc.view_settings.view_transform='Raw'; sc.render.filepath=os.path.abspath(f'out/{name}_dn.exr'); bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(sc.render.filepath,check_existing=False); b=np.empty(W_*H_*4,np.float32); r.pixels.foreach_get(b); sc.use_nodes=False; return b.reshape(H_,W_,4)[::-1,:,:3].copy()

# 叶片的日照可见度：逐顶点射线
b=bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index==L_],context='FACES'); tree=BVHTree.FromBMesh(b); b.free()
ca=me.color_attributes['tint']; cc=np.empty(len(me.loops)*4,np.float32); ca.data.foreach_get('color',cc); cc=cc.reshape(-1,4)
for p in me.polygons:
    if p.material_index==L_:
        v=p.center+p.normal*.3; hit=tree.ray_cast(v+S_*.6,S_,900)[0]; sky_=sum(tree.ray_cast(v+V(d)*.6,V(d),60)[0] is None for d in ((0,0,1),(.7,0,.7),(-.7,0,.7),(0,.7,.7),(0,-.7,.7)))/5
        for l in p.loop_indices: cc[l,3]=(0 if hit else .8)+.2*sky_
ca.data.foreach_set('color',cc.ravel())
# 叶子不参与烘焙遮挡：挪到单独物体
if RES>0:
    bk=nearO.copy(); bk.data=me.copy(); sc.collection.objects.link(bk); nearO.hide_render=True
    b=bmesh.new(); b.from_mesh(bk.data); bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index==L_],context='FACES'); b.to_mesh(bk.data); b.free()
    sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.max_bounces=4; sc.cycles.use_denoising=False
    def newimg(n):
        global img,RES; RES=n; img=bpy.data.images.new('lm%d'%n,n,n,float_buffer=True); img.colorspace_settings.name='Non-Color'
    newimg(RES)
    def target():
        for s in bk.material_slots:
            nt=s.material.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; nt.nodes.active=t
    def bake(**k):
        bpy.ops.object.select_all(action='DESELECT'); bk.select_set(True); bpy.context.view_layer.objects.active=bk; bk.data.uv_layers.active=bk.data.uv_layers['LM']
        bpy.ops.object.bake(type='DIFFUSE',margin=4,**k); a=np.empty(RES*RES*4,np.float32); img.pixels.foreach_get(a); print('baked',k,round(time.time()-T0,1),flush=True); return a.reshape(RES,RES,4)[::-1,:,:3].copy()
    # 水面给建筑底部一点反光
    wm=bpy.data.meshes.new('w'); wm.from_pydata([(-1600,-1600,.7),(1600,-1600,.7),(1600,1600,.7),(-1600,1600,.7)],[],[(0,1,2,3)]); wo=bpy.data.objects.new('w',wm); sc.collection.objects.link(wo); w_=mat('water'); w_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.10,.12,.14,1); wm.materials.append(w_)
    target(); world(); a1=bake(pass_filter={'DIRECT','INDIRECT'}); world(sky=False); so=sunlamp(); a2=bake(pass_filter={'INDIRECT'})
    ns=bpy.data.materials.new('ns'); ns.use_nodes=True; nt=ns.node_tree; d=nt.nodes.new('ShaderNodeBsdfDiffuse'); nn=nt.nodes.new('ShaderNodeCombineXYZ')
    for i in range(3): nn.inputs[i].default_value=S_[i]
    nt.links.new(nn.outputs[0],d.inputs['Normal']); nt.links.new(d.outputs[0],nt.nodes['Material Output'].inputs[0])
    for s in bk.material_slots: s.material=ns
    np.save('out/city_ind.npy',(a1+a2).astype(np.float16)); newimg(SUNRES); sc.cycles.samples=24; target(); a3=bake(pass_filter={'DIRECT'}); vis=a3.max(-1); vis=np.clip(vis/np.percentile(vis[vis>0.02],90),0,1)
    ind=dn(a1+a2,'city'); np.save('out/city_vis.npy',vis.astype(np.float16))
    M=2.0; print('ind mean',ind.mean((0,1)),'max',ind.max(),np.percentile(ind,99))
    e=np.sqrt(np.clip(ind/M,0,1)); I1=Image.fromarray((e*255+.5).astype(np.uint8)); I2=Image.fromarray((gaussian_filter(vis,.7)*255+.5).astype(np.uint8)); I1.save('out/city_lm.png'); I2.save('out/city_sun.png')
# ---------- 导出 ----------
def export(o,name,lm=True):
    me=o.data; me.calc_loop_triangles(); nl=len(me.loops); nt=len(me.loop_triangles)
    g=lambda col,attr,n,t: (lambda a:(col.foreach_get(attr,a),a)[1])(np.empty(n,t))
    co=g(me.vertices,'co',len(me.vertices)*3,np.float32).reshape(-1,3)[g(me.loops,'vertex_index',nl,np.int32)]; no=g(me.corner_normals,'vector',nl*3,np.float32).reshape(-1,3)
    u0=g(me.uv_layers[UV0].data,'uv',nl*2,np.float32).reshape(-1,2); u1=g(me.uv_layers['LM'].data,'uv',nl*2,np.float32).reshape(-1,2) if lm else np.zeros((nl,2),np.float32)
    c=g(me.color_attributes['tint'].data,'color',nl*4,np.float32).reshape(-1,4); tl=g(me.loop_triangles,'loops',nt*3,np.int32); tp=g(me.loop_triangles,'polygon_index',nt,np.int32); pm=g(me.polygons,'material_index',len(me.polygons),np.int32)
    slot=[SLOTS.index(s.material.name.split('.')[0]) for s in o.material_slots]; tm=np.array(slot)[pm[tp]]
    P=np.stack([co[:,0],co[:,2],-co[:,1]],1); N=np.stack([no[:,0],no[:,2],-no[:,1]],1)
    k=np.concatenate([np.round(P*200).astype(np.int32),np.round(N*100).astype(np.int32),np.round(u0*2048).astype(np.int32),np.round(u1*16384).astype(np.int32),np.round(c*64).astype(np.int32)],1)
    _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); tri=inv[tl].reshape(-1,3); od=np.argsort(tm,kind='stable'); tri=tri[od]; tm=tm[od]
    gr=[[SLOTS[s],int(np.nonzero(tm==s)[0][0]*3),int((tm==s).sum()*3)] for s in range(len(SLOTS)) if (tm==s).any()]
    SC=float(np.abs(P).max()*1.001); buf=b''; m=dict(nv=len(ix),ni=int(tri.size),scale=SC,groups=gr,off={})
    for n,b in (('pos',np.round(P[ix]/SC*32767).astype('<i2')),('nor',np.round(np.clip(N[ix],-1,1)*127).astype('i1')),('uv',u0[ix].astype('<f4')),('uv2',np.round(np.clip(u1[ix],0,1)*65535).astype('<u2')),('col',np.round(np.clip(c[ix],0,1.25)/1.25*255).astype('u1')),('idx',tri.astype('<u4'))):
        while len(buf)%4: buf+=b'\0'
        m['off'][n]=len(buf); buf+=b.tobytes()
    open(f'out/{name}.bin','wb').write(buf); print(name,'verts',len(ix),'tris',nt,len(buf)); return m
meta=dict(near=export(nearO,'city_near'),far=export(farO,'city_far',False),cols=COL,pois=POIS); json.dump(meta,open('out/city.json','w'),separators=(',',':')); print('done',round(time.time()-T0,1))
