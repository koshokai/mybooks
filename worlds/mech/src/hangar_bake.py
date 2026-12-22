from scipy.ndimage import gaussian_filter
from PIL import Image
RES=int(sys.argv[2]); SPP=int(sys.argv[3]); WH=sys.argv[4] if len(sys.argv)>4 else 'ab'
me=allO.data; UV0='UVMap'; names=[s.material.name for s in allO.material_slots]
lm=me.uv_layers.new(name='LM'); me.uv_layers.active=lm
bpy.ops.object.select_all(action='DESELECT'); allO.select_set(True); bpy.context.view_layer.objects.active=allO
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=.0008,area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
me=allO.data; print('uv2',round(time.time()-T0,1),flush=True)
sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.max_bounces=5; sc.cycles.sample_clamp_indirect=6
def dn(a,name):
    H_,W_=a.shape[:2]; im=bpy.data.images.new('dn',W_,H_,float_buffer=True,alpha=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.concatenate([a[::-1],np.ones((H_,W_,1),np.float32)],-1).astype(np.float32).ravel())
    sc.use_nodes=True; nt=sc.node_tree; nt.nodes.clear(); i=nt.nodes.new('CompositorNodeImage'); i.image=im; d=nt.nodes.new('CompositorNodeDenoise'); d.use_hdr=True; o=nt.nodes.new('CompositorNodeComposite'); nt.links.new(i.outputs[0],d.inputs[0]); nt.links.new(d.outputs[0],o.inputs[0])
    sc.render.resolution_x,sc.render.resolution_y=W_,H_; sc.render.resolution_percentage=100; sc.render.image_settings.file_format='OPEN_EXR'; sc.view_settings.view_transform='Raw'; sc.render.filepath=os.path.abspath(f'out/{name}_dn.exr'); bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(sc.render.filepath,check_existing=False); b=np.empty(W_*H_*4,np.float32); r.pixels.foreach_get(b); sc.use_nodes=False; return b.reshape(H_,W_,4)[::-1,:,:3].copy()
if RES:
    img=bpy.data.images.new('lm',RES,RES,float_buffer=True); img.colorspace_settings.name='Non-Color'
    for s in allO.material_slots: nt=s.material.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; nt.nodes.active=t
    def bake():
        bpy.ops.object.bake(type='DIFFUSE',margin=4,pass_filter={'DIRECT','INDIRECT'}); a=np.empty(RES*RES*4,np.float32); img.pixels.foreach_get(a); print('baked',round(time.time()-T0,1),flush=True); return a.reshape(RES,RES,4)[::-1,:,:3].copy()
    def enc(a,name,M): 
        p=np.percentile(a,[50,90,99]); print(name,'pct',p); e=np.sqrt(np.clip(a/M,0,1)); Image.fromarray((e*255+.5).astype(np.uint8)).save(f'out/{name}.png')
    if 'a' in WH:
        w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
        a=bake(); np.save('out/hg_a.npy',a.astype(np.float16)); enc(dn(a,'hg_a'),'hangar_lm',4.0)
    if 'b' in WH:   # 门打开后的夕阳
        for s in allO.material_slots:
            b=s.material.node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value=0
        mi=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',mi); mv={}
        for p in me.polygons:
            n=names[p.material_index]
            if '@door' in n:
                for v in p.vertices: mv[v]=17 if n.endswith('L') else -17
        for v,d in mv.items(): me.vertices[v].co.x+=d
        # 门外正对太阳（低角度），天光从门洞进来
        world(); S_=V((.22,-.93,.30)).normalized(); so=sunlamp(); so.data.angle=math.radians(2.5); me.update()
        sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.4
        a=bake(); np.save('out/hg_b.npy',a.astype(np.float16)); enc(dn(a,'hg_b'),'hangar_sun',4.0)
        for v,d in mv.items(): me.vertices[v].co.x-=d
SRCB=open('city_bake.py').read(); E=SRCB[SRCB.index('def export'):SRCB.index('meta=dict')]
# 材质槽带部件名：把 (槽,部件) 都写进分组
E=E.replace("slot=[SLOTS.index(s.material.name.split('.')[0]) for s in o.material_slots]","KEY=[s.material.name for s in o.material_slots]; slot=list(range(len(KEY)))").replace("SLOTS[s]","KEY[s]").replace("range(len(SLOTS))","range(len(KEY))")
exec(E); json.dump(export(allO,'hangar'),open('out/hangar.json','w'),separators=(',',':')); print('done',round(time.time()-T0,1))
