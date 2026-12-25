import numpy as np, fast_simplification as fs, json, struct, sys
P=np.fromfile('p.f32','<f4').reshape(-1,3); C=np.fromfile('c.u8','u1').reshape(-1,4)
key=np.round(P/.004).astype('i8'); u,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); V=P[first]; F=inv.reshape(-1,3); F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
print(len(V),len(F)); v,f=fs.simplify(V.astype('f4'),F.astype('i4'),target_count=9000,agg=4); print('->',len(v),len(f))
# 每个面取原模型上最近几处的颜色
oc=P.reshape(-1,3,3).mean(1); occ=C.reshape(-1,3,4).astype('f4').mean(1); on=np.cross(P[1::3]-P[0::3],P[2::3]-P[0::3]); on/=np.linalg.norm(on,axis=1,keepdims=True)+1e-9
fc=v[f].mean(1); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); ar=np.linalg.norm(fn,axis=1); fn/=ar[:,None]+1e-9
col=np.zeros((len(f),4))
for i in range(0,len(f),256):
    d=((fc[i:i+256,None]-oc[None])**2).sum(-1)+(1-(fn[i:i+256,None]*on[None]).sum(-1))*.35; k=np.argpartition(d,4,axis=1)[:,:4]; w=1/(np.take_along_axis(d,k,1)+.01); w/=w.sum(1,keepdims=True); col[i:i+256]=(occ[k]*w[...,None]).sum(1)
m=float(np.abs(v).max()); q=np.round(v/m*32767).astype('<i2'); glow=col[:,3]>110; order=np.argsort(glow,kind='stable'); f=f[order]; col=col[order]; ns=int((~glow).sum())
h=json.dumps(dict(nv=len(q),nf=len(f),ns=ns,m=m)).encode(); h+=b' '*(-len(h)%4); b=struct.pack('<I',len(h))+h+q.tobytes(); b+=b'\0'*(-len(b)%4); b+=f.astype('<u2').tobytes()+np.clip(col[:,:3],0,255).astype('u1').tobytes(); open('luan_statue.bin','wb').write(b); print(len(b),'发光面',int(glow.sum()),'高',v[:,1].min(),v[:,1].max())
