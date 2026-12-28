import bpy, bmesh, math, random, sys
import numpy as np
from mathutils import Vector, Matrix, noise
def start(res, spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True
    s.render.resolution_x = s.render.resolution_y = res; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGB"; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Punchy"; s.render.threads_mode = "FIXED"; s.render.threads = 2; s.cycles.max_bounces = 8
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; return s
def mat(name, col, rough=.4, metal=0, emit=None, es=0, coat=0, trans=0, ior=1.45, vc=False, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = .08; b.inputs["Transmission Weight"].default_value = trans; b.inputs["IOR"].default_value = ior
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = es
    if vc: a = m.node_tree.nodes.new("ShaderNodeVertexColor"); a.layer_name = "c"; m.node_tree.links.new(a.outputs[0], b.inputs["Base Color"])
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (.1, .1, .12)
    return m
def mesh(name, V, F, m=None, smooth=True, cols=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    if cols is not None: a = me.color_attributes.new("c", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[cols, np.ones(len(cols))].astype(np.float32).ravel())
    for p in me.polygons: p.use_smooth = smooth
    return o
def area(loc, at, size, power, col): l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new("a", l); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o); return o
def cam(loc, at, lens): c = bpy.data.cameras.new("c"); c.lens = lens; o = bpy.data.objects.new("c", c); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; return o
def ball(loc, r, m, seg=24): 
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
