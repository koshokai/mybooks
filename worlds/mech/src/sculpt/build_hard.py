"""build_hard.py（硬表面版：尖棱取面、整机统一减面、硬边法线）；build.py 模型 [分辨率] [三角形数]：雕刻 → 减面 → 展 UV → 烘焙 → 导出到 out/"""
import sys,os,time,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sculpt import *; import sculpt, importlib, multiprocessing as mp
from scipy.ndimage import map_coordinates, distance_transform_edt
from PIL import Image
NAME=sys.argv[1]; OUT=int(sys.argv[2]) if len(sys.argv)>2 else 1024; SS=2 if 'ss' in sys.argv else 1; RES=OUT*SS; TRI=int(sys.argv[3]) if len(sys.argv)>3 else 15000
mod=importlib.import_module('m_'+NAME); PARTS=mod.PARTS; HERE=os.path.dirname(os.path.abspath(__file__))+'/out/'
def dc(p):
    """双重轮廓法：每个格子按面的法线解出尖点，棱角是直的"""
    h=float(p.h if np.isscalar(p.h) else max(p.h)); n=np.ceil((p.hi-p.lo)/h).astype(int)+1; ax=[p.lo[i]+np.arange(n[i])*h for i in range(3)]; G=np.empty(n,F); fld=lambda X: p.base(X.astype(F)).min(1)
    for i in range(0,n[0],24):
        X=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1).reshape(-1,3).astype(F); G[i:i+24]=p.base(X).min(1).reshape(-1,n[1],n[2])
    S=G<0; nc=n-1; cid=lambda c: (c[:,0]*nc[1]+c[:,1])*nc[2]+c[:,2]; E=[];QD=[]
    for a in range(3):
        s0=[slice(None)]*3; s1=[slice(None)]*3; s0[a]=slice(0,-1); s1[a]=slice(1,None); I=np.argwhere(S[tuple(s0)]!=S[tuple(s1)])
        b,c=(a+1)%3,(a+2)%3; ok=(I[:,b]>0)&(I[:,c]>0)&(I[:,b]<nc[b])&(I[:,c]<nc[c]); I=I[ok]
        if not len(I): continue
        J=I.copy(); J[:,a]+=1; g0=G[tuple(I.T)].astype(float); g1=G[tuple(J.T)].astype(float); A=p.lo+I*h; lo_=np.zeros(len(I)); hi_=np.ones(len(I)); d=np.zeros(3); d[a]=h
        for _ in range(4):
            t=np.clip(lo_+(hi_-lo_)*g0/(g0-g1+1e-12),lo_+.02*(hi_-lo_),hi_-.02*(hi_-lo_)); g=fld(A+t[:,None]*d).astype(float); sm_=(g<0)==(g0<0); lo_=np.where(sm_,t,lo_); g0=np.where(sm_,g,g0); hi_=np.where(sm_,hi_,t); g1=np.where(sm_,g1,g)
        t=lo_+(hi_-lo_)*g0/(g0-g1+1e-12); X=A+t[:,None]*d; N=0
        for k in ((1,-1,-1),(-1,-1,1),(-1,1,-1),(1,1,1)): k=np.array(k,float); N=N+k*fld(X+k*.005)[:,None]
        N=N/(np.linalg.norm(N,axis=1)[:,None]+1e-9); q=[]
        for u,w in ((0,0),(-1,0),(-1,-1),(0,-1)): K=I.copy(); K[:,b]+=u; K[:,c]+=w; q.append(K); E.append((cid(K),X,N))
        q=np.stack([cid(K) for K in q],1); fl=S[tuple(I.T)]; q[~fl]=q[~fl][:,::-1]; QD.append(q)
    ci=np.concatenate([e[0] for e in E]); X=np.concatenate([e[1] for e in E]); N=np.concatenate([e[2] for e in E]); u,inv=np.unique(ci,return_inverse=True); inv=inv.reshape(-1); m=len(u); cnt=np.bincount(inv,minlength=m).astype(float); M=np.stack([np.bincount(inv,X[:,k],m) for k in range(3)],1)/cnt[:,None]
    Y=(X-M[inv]); r=(N*Y).sum(1); AA=np.empty((m,3,3)); B=np.empty((m,3))
    for i in range(3):
        B[:,i]=np.bincount(inv,N[:,i]*r,m)
        for j in range(3): AA[:,i,j]=np.bincount(inv,N[:,i]*N[:,j],m)
    w,vv=np.linalg.eigh(AA); iw=np.where(w>.045*w[:,2:3],1/np.maximum(w,1e-9),0); x=np.einsum('nij,nj->ni',vv,iw*np.einsum('nji,nj->ni',vv,B)); cc=np.stack([u//(nc[1]*nc[2]),(u//nc[2])%nc[1],u%nc[2]],1); C0=p.lo+(cc+.5)*h; V_=np.clip(M+x,C0-h*.75,C0+h*.75); bad=np.abs(M+x-C0).max(1)>h*1.6; V_[bad]=M[bad]
    Q=np.searchsorted(u,np.concatenate(QD)); f=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); a_=np.cross(V_[f[:,1]]-V_[f[:,0]],V_[f[:,2]]-V_[f[:,0]]); 
    # 四边形取较平的那条对角线
    d1=np.linalg.norm(np.cross(V_[Q[:,1]]-V_[Q[:,0]],V_[Q[:,2]]-V_[Q[:,0]]),axis=1); n1=np.cross(V_[Q[:,1]]-V_[Q[:,0]],V_[Q[:,2]]-V_[Q[:,0]]); n2=np.cross(V_[Q[:,2]]-V_[Q[:,0]],V_[Q[:,3]]-V_[Q[:,0]]); n3=np.cross(V_[Q[:,2]]-V_[Q[:,1]],V_[Q[:,3]]-V_[Q[:,1]]); n4=np.cross(V_[Q[:,3]]-V_[Q[:,0]],V_[Q[:,1]]-V_[Q[:,0]])*-1
    uu=lambda z: z/(np.linalg.norm(z,axis=1)[:,None]+1e-12); alt=(uu(n3)*uu(n4)).sum(1)>(uu(n1)*uu(n2)).sum(1)+1e-3; f=np.concatenate([np.where(alt[:,None],Q[:,[1,2,3]],Q[:,[0,1,2]]),np.where(alt[:,None],Q[:,[0,1,3]],Q[:,[0,2,3]])])
    k=np.random.RandomState(0).randint(0,len(f),2000); g=0; ce=V_[f[k]].mean(1); fn_=np.cross(V_[f[k,1]]-V_[f[k,0]],V_[f[k,2]]-V_[f[k,0]])
    for e in ((1,-1,-1),(-1,-1,1),(-1,1,-1),(1,1,1)): e=np.array(e,float); g=g+e*fld(ce+e*.02)[:,None]
    if ((g*fn_).sum(1)>0).mean()<.5: f=f[:,::-1]
    return V_.astype(F),f.astype(np.int32)
def islands(v,f):
    """悬空的小碎渣去掉：连通块比整件小得多、又很小的不要"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n=len(v); k,l=connected_components(coo_matrix((np.ones(len(f)*2),(np.concatenate([f[:,0],f[:,1]]),np.concatenate([f[:,1],f[:,2]]))),shape=(n,n)),directed=False)
    if k<2: return v,f
    c=np.bincount(l,minlength=k); lo=np.full((k,3),1e9); hi=-lo; np.minimum.at(lo,l,v); np.maximum.at(hi,l,v); keep=~((np.linalg.norm(hi-lo,axis=1)<.34)&(c<c.max()*.02)); q=keep[l]; m=np.cumsum(q)-1; f=f[q[f].all(1)]; return v[q],m[f].astype(np.int32)
def job(i): return islands(*dc(PARTS[i]))
@nb.njit(cache=True)
def hardn(f,fn,ar,st,fl,c):
    """每个面角自己的法线：只跟夹角小的邻面平均"""
    o=np.zeros((len(f),3,3))
    for t in range(len(f)):
        for k in range(3):
            v=f[t,k]; x=0.;y=0.;z=0.
            for q in range(st[v],st[v+1]):
                g=fl[q]; d=fn[t,0]*fn[g,0]+fn[t,1]*fn[g,1]+fn[t,2]*fn[g,2]
                if d>c: x+=fn[g,0]*ar[g]; y+=fn[g,1]*ar[g]; z+=fn[g,2]*ar[g]
            l=(x*x+y*y+z*z)**.5+1e-12; o[t,k,0]=x/l; o[t,k,1]=y/l; o[t,k,2]=z/l
    return o
@nb.njit(cache=True)
def raster(uv,f,R):
    T=np.full((R,R),-1,np.int32); B=np.zeros((R,R,2),np.float32)
    for t in range(len(f)):
        a=uv[f[t,0]]*R; b=uv[f[t,1]]*R; c=uv[f[t,2]]*R; D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(D)<1e-9: continue
        x0=max(0,int(min(a[0],b[0],c[0])-1)); x1=min(R-1,int(max(a[0],b[0],c[0])+1)); y0=max(0,int(min(a[1],b[1],c[1])-1)); y1=min(R-1,int(max(a[1],b[1],c[1])+1))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                px=x+.5; py=y+.5; u=((px-a[0])*(c[1]-a[1])-(c[0]-a[0])*(py-a[1]))/D; v=((b[0]-a[0])*(py-a[1])-(px-a[0])*(b[1]-a[1]))/D; e=-1e-4 if T[y,x]<0 else 0
                if u>=e-.02 and v>=e-.02 and u+v<=1.02 and (T[y,x]<0 or (u>=0 and v>=0 and u+v<=1)): T[y,x]=t; B[y,x,0]=u; B[y,x,1]=v
    return T,B
def bake(a):
    i,P,N,T_,B_=a; p=PARTS[i]; n=len(P); out=[np.empty((n,3),F),np.empty((n,3),F),np.empty(n,F),np.empty(n,F),np.empty(n,F)]
    for s in range(0,n,60000):
        X=P[s:s+60000].copy(); Nn=N[s:s+60000]; t=np.zeros(len(X),F)
        for _ in range(4): d=p.D(X+Nn*t[:,None]).min(1); t=np.clip(t-d*.9,-.3,.3)
        X=X+Nn*t[:,None]; e=.011; g=0
        for k in ((1,-1,-1),(-1,-1,1),(-1,1,-1),(1,1,1)): k=C(*k); g=g+k*p.D(X+k*e).min(1)[:,None]
        g=g/(np.linalg.norm(g,axis=1)[:,None]+1e-9); bad=(g*Nn).sum(1)<.12; g[bad]=Nn[bad]; V=p.D(X); w=V.argmin(1); cv=np.clip(1+p.D(X-Nn*.09).min(1)/.09,-1,1); ca=np.clip(p.D(X+g*.10).min(1)/.10,0,1)*.5+np.clip(p.D(X+g*.30).min(1)/.30,0,1)*.5
        col=np.zeros((len(X),3),F); ro=np.zeros(len(X),F); em=np.zeros(len(X),F); ed=-p.base(X-Nn*.24)[np.arange(len(X)),w]
        for k,(sh,m) in enumerate(p.L):
            q=w==k
            if q.any(): m.ed=ed[q]; c,r,g_=m.paint(X[q],np.clip(cv[q],0,1)); col[q]=c; ro[q]=r; em[q]=g_
        for o,x in zip(out,(g,col,ro,em,ca)): o[s:s+60000]=x
    return out
if __name__=='__main__':
    t0=time.time(); say=lambda *a: print(f'{time.time()-t0:5.1f}s',*a,flush=True)
    with mp.get_context('fork').Pool(4) as pool: M=pool.map(job,range(len(PARTS)),chunksize=1)
    say('march',sum(len(m[1]) for m in M))
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SP=60.; sc_=[max(.55,p.w)**.5 for p in PARTS]; k=0; VV=[];FF=[]
    for i,(v_,f_) in enumerate(M): VV.append(v_.astype(np.float64)*sc_[i]+np.array([i*SP,0,0])); FF.append(f_+k); k+=len(v_)
    v=np.concatenate(VV); f=np.concatenate(FF); me=bpy.data.meshes.new('a'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(F).ravel()); me.loops.add(len(f)*3); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32)); me.polygons.foreach_set('loop_total',np.full(len(f),3,np.int32)); me.update(); o=bpy.data.objects.new('a',me); bpy.context.collection.objects.link(o)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,TRI/len(f)); d.use_collapse_triangulate=True; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    v=np.empty(len(me.vertices)*3,F); me.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype(np.float64); me.calc_loop_triangles(); f=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',f); f=f.reshape(-1,3); vp=np.round(v[:,0]/SP).astype(int); v[:,0]-=vp*SP; v=(v/np.array(sc_)[vp][:,None]).astype(F); ar=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1); f=f[ar>1e-9]; pi=vp[f[:,0]]; say('decimate',len(f)); bc=np.bincount(pi,minlength=len(PARTS)); print('  '.join(f'{PARTS[i].bone}#{i}:{bc[i]}' for i in np.argsort(-bc)[:26]))
    me=bpy.data.meshes.new('all'); me.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('all',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(getattr(mod,'UVA',50)),island_margin=3/OUT,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT'); q_=np.empty(len(me.loops)*2,F); me.uv_layers.active.data.foreach_get('uv',q_); tw=np.array([getattr(mod,'TEX',{}).get(p.bone,1.) for p in PARTS],F); me.uv_layers.active.data.foreach_set('uv',(q_.reshape(-1,2)*np.repeat(tw[pi],3)[:,None]).ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=2.5/OUT,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    uv=np.empty(len(me.loops)*2,F); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); lv=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); say('uv')
    # 顶点法线取自形体的场
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]).astype(np.float64); ar=np.linalg.norm(fn,axis=1); fn/=ar[:,None]+1e-12; od=np.argsort(f.ravel(),kind='stable'); fl=(od//3).astype(np.int64); st=np.concatenate([[0],np.cumsum(np.bincount(f.ravel(),minlength=len(v)))]).astype(np.int64); cn=hardn(f.astype(np.int64),fn,ar,st,fl,math.cos(math.radians(getattr(mod,'HARD',28)))).reshape(-1,3); tri_of=np.empty(len(lv),np.int64); assert (lv.reshape(-1,3)==f).all(), 'loop order'; cq=np.round(cn*63).astype(np.int64)
    # 合并 uv 相同的角点
    key=np.concatenate([lv[:,None].astype(np.int64),np.round(uv*65535).astype(np.int64),cq],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); V=v[lv[ix]]; N=cn[ix].astype(F); UV=np.round(uv[ix]*65535)/65535; I=inv.reshape(-1,3); VP=vp[lv[ix]]
    Nq=np.round(N*127)/127; T,B=raster(UV.astype(np.float64),I.astype(np.int64),RES); ys,xs=np.nonzero(T>=0); t=T[ys,xs]; bb=B[ys,xs]; W=np.stack([1-bb.sum(1),bb[:,0],bb[:,1]],1); P=(V[I[t]]*W[:,:,None]).sum(1).astype(F); Nn=(Nq[I[t]]*W[:,:,None]).sum(1); Nn=(Nn/(np.linalg.norm(Nn,axis=1)[:,None]+1e-9)).astype(F)
    # 整机粗场：大范围遮蔽
    lo=np.min([p.lo for p in PARTS],0); hi=np.max([p.hi for p in PARTS],0); m=max(-lo[0],hi[0]); lo[0]=-m; hi[0]=m; h=max(.14,float((hi-lo).max())/150); n=np.ceil((hi-lo)/h).astype(int)+1; G=np.full(n,3.,F)
    for p in PARTS:
        if p.bone in ('rifle','blade')+tuple(getattr(mod,'NOAO',())): continue
        a=np.maximum(0,((p.lo-.6-lo)/h).astype(int)); c=np.minimum(n,np.ceil((p.hi+.6-lo)/h).astype(int)+1); X=np.stack(np.meshgrid(*[lo[i]+np.arange(a[i],c[i])*h for i in range(3)],indexing='ij'),-1); d=p.base(X.reshape(-1,3).astype(F)).min(1).reshape(X.shape[:3]); s=tuple(slice(a[i],c[i]) for i in range(3)); G[s]=np.minimum(G[s],d)
        if p.side=='L': r=slice(n[0]-c[0],n[0]-a[0]); G[(r,)+s[1:]]=np.minimum(G[(r,)+s[1:]],d[::-1])
    TP=pi[t]; big=np.ones(len(P),F)
    for r,wg in ((.35,.4),(.8,.35),(1.7,.25)): q=((P+Nn*r-lo)/h).T; big-=wg*(1-np.clip(map_coordinates(G,q,order=1,cval=3)/r,0,1))
    big=1-(1-big)*getattr(mod,'AOK',1.)
    if getattr(mod,'NOAO',None): big[np.array([p.bone in mod.NOAO for p in PARTS])[TP]]=1
    wp=np.isin(TP,[i for i,p in enumerate(PARTS) if p.bone in('rifle','blade')]); big[wp]=1
    jobs=[]; idx=[]
    for i in range(len(PARTS)):
        q=np.nonzero(TP==i)[0]
        for s in range(0,len(q),50000): idx.append(q[s:s+50000]); jobs.append((i,P[idx[-1]],Nn[idx[-1]],None,None))
    say('raster',len(P),'jobs',len(jobs)); g=np.empty((len(P),3),F); col=np.empty((len(P),3),F); ro=np.empty(len(P),F); em=np.empty(len(P),F); ca=np.empty(len(P),F)
    with mp.get_context('fork').Pool(4) as pool:
        for q,r in zip(idx,pool.imap(bake,jobs,chunksize=1)): g[q],col[q],ro[q],em[q],ca[q]=r
    say('bake')
    # 切线空间（和着色器里按 uv 导数求的一致）
    e1=V[I[t,1]]-V[I[t,0]]; e2=V[I[t,2]]-V[I[t,0]]; u1=UV[I[t,1]]-UV[I[t,0]]; u2=UV[I[t,2]]-UV[I[t,0]]; D=u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1]; sg=np.sign(D)[:,None]
    p2=np.cross(e2,Nn); p1=np.cross(Nn,e1); Tt=(p2*u1[:,:1]+p1*u2[:,:1])*sg; Bt=(p2*u1[:,1:]+p1*u2[:,1:])*sg; sc=1/np.sqrt(np.maximum((Tt**2).sum(1),(Bt**2).sum(1))+1e-20)[:,None]; Tt*=sc; Bt*=sc
    gz=(g*Nn).sum(1); gx=(g*Tt).sum(1); gy=(g*Bt).sum(1); a=(Tt*Tt).sum(1); bq=(Tt*Bt).sum(1); c=(Bt*Bt).sum(1); de=a*c-bq*bq+1e-9; nx=(c*gx-bq*gy)/de; ny=(a*gy-bq*gx)/de; L=np.sqrt(nx*nx+ny*ny+gz*gz)+1e-9; nm=np.stack([nx/L,ny/L,np.maximum(gz/L,.05)],1)
    full=lambda x,fill: (lambda A: (A.__setitem__((ys,xs),x),A)[1])(np.full((RES,RES,x.shape[1]),fill,F)); no=distance_transform_edt(T<0,return_distances=False,return_indices=True)
    ao=np.clip(big,0,1)*(.35+.65*ca); srgb=lambda x: np.where(x<.0031308,x*12.92,1.055*np.clip(x,1e-6,1)**(1/2.4)-.055)
    def save(A,n,size,q): A=A[no[0],no[1]][::-1]; im=Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8)); im=im.resize((size,size),Image.LANCZOS) if size!=RES else im; im.save(HERE+n,quality=q,method=6); return os.path.getsize(HERE+n)
    sz=[save(full(srgb(col),0),NAME+'_a.webp',OUT,86),save(full(nm*.5+.5,.5),NAME+'_n.webp',OUT,88),save(full(np.stack([ao,ro,em],1),0),NAME+'_m.webp',OUT if OUT<=512 else OUT*3//4,86)]
    # 二进制
    J=json.load(open(mod.SKEL)) if isinstance(mod.SKEL,str) else mod.SKEL; J=dict(J); J.update(getattr(mod,'META',{})); bn=[b[0] for b in J['bones']]; sc=float(np.abs(V).max())*1.001; side=np.array([p.side=='L' for p in PARTS],np.uint8)[VP]; bone=np.array([bn.index(p.bone if p.bone in bn else p.bone+'.L') for p in PARTS],np.uint8)[VP]
    buf=[]; off={}; k=0
    def put(n,a):
        global k
        b=a.tobytes(); b+=b'\0'*(-len(b)%4); off[n]=k; buf.append(b); k+=len(b)
    I32=len(V)>65535; put('pos',np.round(V/sc*32767).astype(np.int16)); put('nor',np.round(N*127).astype(np.int8)); put('uv',np.round(UV*65535).astype(np.uint16)); put('bone',bone); put('side',side); put('idx',I.astype(np.uint32 if I32 else np.uint16))
    J.update(nv=len(V),ni=int(I.size),scale=sc,groups=[['X',0,int(I.size)]],off=off,idx32=I32,decal={'v':[],'i':[]},tex=1); open(HERE+NAME+'.bin','wb').write(b''.join(buf)); json.dump(J,open(HERE+NAME+'.json','w'),separators=(',',':')); say('done verts',len(V),'tri',len(I),'mirrored',int(len(I)+side[I[:,0]].sum()),'bin',k,'tex',sz)
