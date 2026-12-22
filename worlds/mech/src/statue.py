# 乐园门口的「澜」立像：把游戏里的姿势减面，存成顶点色小模型
import bpy, bmesh, numpy as np, glob, json, struct
COL=dict(A=(0xd3dcde,1),A2=(0x93a5ad,1),B=(0x141d29,1),C=(0xf0700e,1),F=(0x2b323b,1),S=(0x59656e,1),V=(0x04080c,1),G=(0x4fd8ff,2)); slots=list(COL)
KEEP=dict(A=.115,A2=.12,B=.075,C=.2,F=.045,S=.06,V=.3,G=.3)
V=[];N=[];C=[]; tot=0
for s in slots:
    a=np.fromfile(f'out/st_{s}.f32','<f4').reshape(-1,3); a=a[:, [0,2,1]]*np.array([1,-1,1])
    bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('m'); me.from_pydata(a.tolist(),[],np.arange(len(a)).reshape(-1,3).tolist()); o=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.003); bm.to_mesh(me); bm.free()
    d=o.modifiers.new('d','DECIMATE'); d.ratio=KEEP[s]; q=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q.calc_loop_triangles()
    vv=np.array([v.co for v in q.vertices]); tr=np.array([t.vertices for t in q.loop_triangles]); nn=np.array([t.normal for t in q.loop_triangles]); print(s,len(a)//3,'->',len(tr)); tot+=len(tr)
    p=vv[tr].reshape(-1,3); n=np.repeat(nn,3,0); V.append(p[:,[0,2,1]]*np.array([1,1,-1])); N.append(n[:,[0,2,1]]*np.array([1,1,-1])); h=COL[s][0]; C.append(np.tile([h>>16&255,h>>8&255,h&255,255 if s=='G' else 0],(len(p),1)))
V=np.concatenate(V);N=np.concatenate(N);m=np.abs(V).max()
# 只存位置和每段颜色；法线（硬边）在网页里现算
q=np.round(V/m*32767).astype('i2'); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.reshape(-1); rng=[]; k=0
for c in C: rng.append([int(c[0][0])<<16|int(c[0][1])<<8|int(c[0][2]),int(c[0][3]>0),k,len(c)]); k+=len(c)
h=json.dumps(dict(nv=len(u),ni=len(inv),m=float(m),g=rng)).encode(); h+=b' '*(-len(h)%4); b=struct.pack('<I',len(h))+h+u.astype('<i2').tobytes(); b+=b'\0'*(-len(b)%4); b+=inv.astype('<u2').tobytes(); open('out/lan_statue.bin','wb').write(b); print('verts',len(u),len(b)//1024,'KB')
