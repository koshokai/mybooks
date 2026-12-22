import sys; sys.path.insert(0,'.')
SRC=open('city.py').read(); exec(SRC.split('def bush')[0])
SLOTS[:]=['CONC','FLOOR','PANEL','MET','DARK','CORR','DEC','SCR','LIT','LITO']; SCALE.update(FLOOR=8.,PANEL=6.,DARK=4.)
HS=json.load(open('out/hsigns.json')); R=random.Random(11); PART=['']
_add=add
def add(bm,m,xf=Matrix(),tint=(1,1,1),**k):
    o=_add(bm,m,xf,tint,**k); o['part']=PART[0]; return o
def bev(b,w=.06): bmesh.ops.bevel(b,geom=[e for e in b.edges if e.is_manifold and e.calc_face_angle(0)>.6],offset=w,segments=1,affect='EDGES',profile=.5,clamp_overlap=True); return b
def B(x0,x1,y0,y1,z0,z1,m,t=(1,1,1),w=.05,xf=Matrix()):
    """three 坐标盒子：x, y(高), z(前)"""
    b=box(((x0+x1)/2,-(z0+z1)/2,(y0+y1)/2),(abs(x1-x0),abs(z1-z0),abs(y1-y0))); w and bev(b,w); return add(b,m,xf,t)
def P3(x,y,z): return V((x,-z,y))
def bar(a,b,r,m,t=(1,1,1),seg=8): return add(cyl(P3(*a),P3(*b),r,seg=seg),m,Matrix(),t)
def sq(a,b,w,m,t=(1,1,1),h=None): beam(P3(*a),P3(*b),w,m,Matrix(),t,h)
def decal(n,c,u,v,w,h,m='DEC',t=(1,1,1)):
    """贴花：中心 c，横向 u，纵向 v"""
    u0,v0,u1,v1=HS[n]; c=P3(*c); u=P3(*u); v=P3(*v); bm=bmesh.new(); ul=bm.loops.layers.uv.new('UVMap'); f=bm.faces.new([bm.verts.new(c+u*a*w/2+v*b*h/2) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])
    for l,(p,e) in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[ul].uv=(u0+(u1-u0)*p,v0+(v1-v0)*e)
    add(bm,m,Matrix(),t,keep=True)
YEL=(.95,.62,.10); ORG=(.86,.30,.06); STEEL=(.50,.54,.58); DK=(.16,.18,.20); WHT=(.78,.80,.80); NAVY=(.12,.18,.26)
HX,ZB,ZF,HT=30.,-34.,46.,34.
# 地面：大块钢板 + 中央圆台 + 弹射轨道
for i in range(6):
    for j in range(9):
        x0=-30+i*10; z0=-40+j*10
        if abs(x0+5)<10 and -10<z0+5<10: continue
        B(x0+.04,x0+9.96,-.5,0,z0+.04,z0+9.96,'FLOOR',tuple([R.uniform(.88,1.06)]*3),.05)
b=lathe([(0,-1),(9.4,-1),(9.4,.0),(9.2,.18),(8.2,.18),(8.15,.06),(7.9,.06),(7.85,.18),(0,.18)],64); add(b,'FLOOR',Matrix(),(.80,.83,.86))
for a in range(4):   # 圆台外侧补平
    s=[(1,1),(1,-1),(-1,1),(-1,-1)][a]; pts=[(s[0]*10,s[1]*10)]+[(s[0]*9.44*math.cos(t),s[1]*9.44*math.sin(t)) for t in [math.pi/2*k/14 for k in range(15)]]; pts.insert(1,(s[0]*10,0)); pts.append((0,s[1]*10))
    bm=bmesh.new(); vs=[bm.verts.new((x,-z,0)) for x,z in pts]
    for k in range(1,len(vs)-1):
        try: bm.faces.new((vs[0],vs[k],vs[k+1]))
        except ValueError: pass
    for f in bm.faces:
        f.normal_update()
        if f.normal.z<0: f.normal_flip()
    add(bm,'FLOOR')
for s in(-1,1):
    B(s*3.2-.45,s*3.2+.45,.0,.16,9.6,45.8,'MET',STEEL,.04); B(s*3.2-.10,s*3.2+.10,.16,.19,9.6,45.8,'DARK',DK,0)
    for k in range(9): decal('arrow',(s*0+0,.02,13+k*4) if s>0 else (0,.021,13+k*4),(-1,0,0),(0,0,1),1.5,2.2) if s>0 else None
    for k in range(4): B(s*(5.0)-.18,s*(5.0)+.18,.0,.10,12+k*9,18+k*9,'LIT',(1,1,1),0)
for k in range(12): a=k*math.tau/12+.13; bar((math.cos(a)*8.7,.17,math.sin(a)*8.7),(math.cos(a)*8.7,.24,math.sin(a)*8.7),.24,'LITO' if k%3==0 else 'MET',(1,1,1) if k%3==0 else STEEL,12)
decal('haz',(0,.03,11.2),(-1,0,0),(0,0,-1),12.6,.8); 
for s in(-1,1): decal('haz',(s*12,.03,2),(0,0,s),(s,0,0),18,1.1); decal('warn',(s*15.5,.03,16),(-1,0,0),(0,0,-1) ,8,1.76)
decal('lan',(0,.03,-19),(1,0,0),(0,0,-1),24,7.2)
# 墙
for s in(-1,1):
    for j in range(8):
        z0=ZB+j*10
        for k in range(5): y0=k*6.8; B(s*30,s*30.8,y0+.05,y0+6.75,z0+.05,z0+9.95,'PANEL',tuple(c*R.uniform(.86,1.08) for c in ((.56,.60,.63) if k else NAVY)),.10)
        # 立柱（工字钢）+ 竖向灯带
        sq((s*29.2,0,z0),(s*29.2,30,z0),.35,'MET',STEEL,2.0); B(s*28.0,s*28.35,0,30,z0-.75,z0+.75,'MET',STEEL,.04); B(s*29.75,s*30,0,30,z0-.75,z0+.75,'MET',STEEL,.04)
        sq((s*28.2,29.5,z0),(s*22,HT,z0),.9,'MET',STEEL)
        if j: B(s*27.86,s*28.0,2.2,8.2,z0-.12,z0+.12,'LIT',(1,1,1),0); B(s*27.86,s*28.0,12,19,z0-.12,z0+.12,'LIT',(1,1,1),0)
        for e in range(3): bar((s*29.5,1.6+e*.5,z0+.8),(s*29.5,1.6+e*.5,z0+9.2),.12,'MET',[ORG,STEEL,WHT][e])
    # 走道两层
    for y in (9.6,20.4):
        B(s*24.4,s*30,y-.35,y,ZB,44,'DARK',(.30,.32,.35),.04); B(s*24.3,s*24.5,y-.55,y+.12,ZB,44,'MET',YEL,.03)
        for h in(.55,1.1): bar((s*24.5,y+h,ZB),(s*24.5,y+h,44),.045,'MET',YEL,6)
        for k in range(40): bar((s*24.5,y,ZB+k*2),(s*24.5,y+1.1,ZB+k*2),.04,'MET',YEL,6)
        for j in range(8): sq((s*24.6,y-.4,ZB+j*10),(s*29.4,y-3.6,ZB+j*10),.28,'MET',STEEL)
        for j in range(8): B(s*26.6,s*27.4,y-.42,y-.35,ZB+j*10+3,ZB+j*10+7,'LIT',(.7,.7,.7),0)
    # 楼梯
    n=22
    for k in range(n): B(s*25,s*27.2,k*9.6/n+.1,k*9.6/n+.18,20+k*.62,20.6+k*.62,'DARK',(.4,.42,.45),0)
    for q in(25,27.2): sq((s*q,0,20),(s*q,9.6,33.8),.16,'MET',YEL,.5); bar((s*q,1.1,20),(s*q,10.7,33.8),.05,'MET',YEL,6)
# 后墙
for i in range(6):
    for k in range(5): x0=-30+i*10; y0=k*6.8; B(x0+.05,x0+9.95,y0+.05,y0+6.75,ZB-.8,ZB,'PANEL',tuple(c*R.uniform(.86,1.08) for c in ((.50,.55,.59) if k else NAVY)),.10)
decal('zi',(0,24.6,ZB+.06),(1,0,0),(0,1,0),12,12); decal('team',(-20.8,4.6,ZB+.06),(1,0,0),(0,1,0),15,1.6); decal('en',(-20.8,3.3,ZB+.06),(1,0,0),(0,1,0),15,.75)
for s in(-1,1):
    B(s*10.4,s*11.2,0,32,ZB,ZB+1.2,'MET',STEEL,.05); B(s*10.72,s*10.88,2,30,ZB+1.2,ZB+1.32,'LIT',(1,1,1),0)
    for k,n in enumerate(('s0','s2') if s<0 else ('s1','s3')): decal(n,(s*17.3,13.0+0*k+(k*4.9),ZB+.62),(1,0,0),(0,1,0),6.6,4.5,'SCR'); B(s*17.3-3.5,s*17.3+3.5,10.6+k*4.9,15.4+k*4.9,ZB,ZB+.6,'DARK',DK,.06)
    # 通风大风扇
    add(ring(P3(s*24,26,ZB),P3(0,0,1),4,3.4,.9,40,.05),'MET',Matrix(),ORG); add(cyl(P3(s*24,26,ZB+.1),P3(s*24,26,ZB+.7),.8,seg=20),'MET',Matrix(),STEEL)
    for k in range(7): a=k*math.tau/7; add(box((0,1.9,0),(1.3,3,.08)),'DARK',Matrix.Translation(P3(s*24,26,ZB+.45))@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(.45,4,'Y'),(.35,.37,.4))
# 屋顶：桁架、灯排、行车
B(-30.5,30.5,HT,HT+.6,ZB-1,ZF+1,'CORR',(.42,.45,.48),0)
for j in range(9):
    z=ZB+j*10; sq((-29,31.4,z),(29,31.4,z),.5,'MET',STEEL); sq((-29,33.6,z),(29,33.6,z),.5,'MET',STEEL)
    for i in range(14): x=-28+i*4; sq((x,31.4,z),(x+2,33.6,z),.22,'MET',STEEL); sq((x+2,33.6,z),(x+4 if i<13 else x+2,31.4,z),.22,'MET',STEEL)
for j in range(7):
    for x in(-15,-5,5,15): B(x-3.4,x+3.4,30.75,30.95,ZB+j*10+4.6,ZB+j*10+5.6,'LIT',(1.0,1.0,1.0),0); B(x-3.6,x+3.6,30.95,31.3,ZB+j*10+4.4,ZB+j*10+5.8,'DARK',DK,0); bar((x-2,31.3,ZB+j*10+5.1),(x-2,33.8,ZB+j*10+5.1),.05,'DARK',DK,6); bar((x+2,31.3,ZB+j*10+5.1),(x+2,33.8,ZB+j*10+5.1),.05,'DARK',DK,6)
B(-29,29,28.2,29.8,-13.2,-11.4,'MET',YEL,.08); B(-29,29,28.2,29.8,-16.6,-14.8,'MET',YEL,.08); B(-6,-1,29.8,31,-17,-11,'MET',ORG,.08)
for dx in(-.3,.3): bar((-3.5+dx,29,-14),(-3.5+dx,23.6,-14),.05,'DARK',DK,6)
B(-4.2,-2.8,22.2,23.6,-14.5,-13.5,'MET',YEL,.1); add(tube([P3(-3.5,22.3,-14),P3(-3.5,21.4,-14),P3(-3.0,20.9,-14),P3(-3.0,20.4,-14),P3(-3.6,20.1,-14),P3(-4.1,20.5,-14)],.16,8),'MET',Matrix(),STEEL)
# 软管
for s in(-1,1):
    for k in range(3): add(tube([P3(s*(2+k),31,-6-k),P3(s*(3.2+k),25,-7-k),P3(s*(2.2+k*.7),19,-9),P3(s*(4+k),13,-12-k),P3(s*(6+k),6,-13),P3(s*(7+k),0,-14-k)],.16,7),'DARK',Matrix(),[(.3,.3,.32),ORG,(.25,.27,.3)][k])
# 门框 + 沙堆道具
for s in(-1,1): B(s*16,s*30.5,0,34,ZF,ZF+1.6,'PANEL',(.42,.46,.50),.1); B(s*15.4,s*16.4,0,28,ZF-.6,ZF+1.8,'MET',YEL,.08); decal('haz',(s*15.9,8,ZF-.66),(0,1,0),(s,0,0),15,.9)
B(-16,16,27,34,ZF,ZF+1.6,'PANEL',(.42,.46,.50),.1); B(-16.4,16.4,26.4,27.4,ZF-.6,ZF+1.8,'MET',YEL,.08)
CC=[(.55,.13,.08),(.10,.26,.42),(.75,.42,.10),(.16,.36,.27),(.60,.58,.52)]
for s in(-1,1):
    for k in range(9):
        z=-30+k*8.2+R.uniform(-1,1)
        if 18<z<36 : continue
        for q in range(R.randint(1,3)): x=s*R.uniform(19.5,23); w=R.uniform(.7,1.4); h0=0 if q==0 else 0; B(x-w,x+w,h0,h0+w*1.5,z-w+q*2.6,z+w+q*2.6,'CORR' if R.random()<.4 else 'PANEL',R.choice(CC),.06)
    for k in range(6): z=-26+k*2; x=s*17.5; add(lathe([(0,0),(.55,0),(.58,.05),(.55,.5),(.58,.55),(.55,1.05),(.58,1.1),(.55,1.6),(0,1.6)],16,P3(x+R.uniform(-.8,.8),0,z)),'MET',Matrix(),R.choice((ORG,(.16,.36,.45),YEL)))
    # 弹药 / 火箭吊舱架
    B(s*20,s*23,0,.5,2,9,'MET',STEEL,.05)
    for k in range(4): add(lathe([(0,0),(.5,.1),(.55,.6),(.55,5.2),(.3,6.2),(0,6.6)],14,P3(s*21.5+(k%2-.5)*1.4,1.2+(k//2)*1.3,2.2),P3(0,0,1)),'MET',Matrix(),WHT); 
    for z in(3.2,7.2): B(s*20.2,s*22.8,.5,1.0,z-.2,z+.2,'DARK',DK,.03); B(s*20.2,s*22.8,1.75,2.0,z-.2,z+.2,'DARK',DK,.03)
# 工作人员（剪影级别）
def man(x,z,y=0,rot=0,vest=ORG,pose=0):
    X_=Matrix.Translation(P3(x,y,z))@Matrix.Rotation(rot,4,'Z')
    for s in(-1,1): add(loft([S(0,-.09,.09,-.22,.10,.04),S(.12,-.08,.08,-.10,.10,.04),S(.50,-.085,.085,-.09,.09,.04),S(.92,-.10,.10,-.12,.12,.05)]),'PANEL',X_@Matrix.Translation((s*.13,0,0)),(.10,.13,.18))
    add(loft([S(.88,-.21,.21,-.13,.13,.06),S(1.15,-.19,.19,-.12,.13,.06),S(1.42,-.25,.25,-.14,.13,.07),S(1.52,-.10,.10,-.09,.08,.04)]),'PANEL',X_,vest)
    for s in(-1,1):
        a=[V((s*.27,0,1.44)),V((s*.34,-.02,1.16)),V((s*.30,-.18,.95))] if not pose else [V((s*.27,0,1.44)),V((s*.32,-.16,1.22)),V((s*.12,-.36,1.24))]
        add(cyl(a[0],a[1],.065,.055,8),'PANEL',X_,vest); add(cyl(a[1],a[2],.055,.045,8),'PANEL',X_,vest)
    add(lathe([(0,0),(.07,.02),(.105,.10),(.11,.18),(0,.18)],12,(0,0,1.53)),'PANEL',X_,(.62,.42,.30)); add(lathe([(.14,0),(.13,.03),(.125,.10),(.07,.16),(0,.18)],14,(0,0,1.68)),'PANEL',X_,YEL if vest==ORG else WHT)
    if pose: add(box((0,-.38,1.26),(.26,.18,.02)),'SCR',X_)
for a in((6.5,13.5,0,2.6,ORG,1),(7.6,12.8,0,-.4,(.85,.87,.88),0),(-13.5,7,0,1.9,ORG,0),(-14.6,8.4,0,.5,ORG,1),(25.4,10,9.6,-1.4,(.85,.87,.88),1),(-25.4,2,9.6,1.5,ORG,0),(-25.3,-16,20.4,1.4,ORG,0)): man(*a)
# 整备架（可动：左右两半沿 x 滑开）
for s,nm in((1,'armL'),(-1,'armR')):
    PART[0]=nm
    for z in(-9.5,-4.5): sq((s*13.2,0,z),(s*13.2,24,z),1.0,'MET',ORG)
    for y in(4,9,14,19,23.6): sq((s*13.2,y,-9.5),(s*13.2,y,-4.5),.5,'MET',ORG)
    for k in range(4): sq((s*13.2,4+k*5,-9.5),(s*13.2,9+k*5,-4.5),.25,'MET',ORG)
    B(s*12.2,s*14.2,-.0,.9,-10.4,-3.6,'DARK',DK,.08)
    for y,z1 in((6.2,4.5),(12.4,5.5)):
        B(s*9.4,s*13.6,y-.3,y,-9.8,z1,'DARK',(.34,.36,.39),.04); B(s*9.3,s*9.5,y-.4,y+.1,-9.8,z1,'MET',YEL,.03)
        for h in(.55,1.1): bar((s*13.5,y+h,-9.8),(s*13.5,y+h,z1),.045,'MET',YEL,6); bar((s*9.5,y+h,z1),(s*13.5,y+h,z1),.045,'MET',YEL,6)
        for k in range(8): z=-9.8+k*(z1+9.8)/7; bar((s*13.5,y,z),(s*13.5,y+1.1,z),.04,'MET',YEL,6)
        B(s*10.8,s*12.2,y-.36,y-.3,-6,z1-1,'LIT',(.9,.9,.9),0)
    # 夹臂
    sq((s*13.2,15.8,-6.5),(s*8.2,15.8,-5.6),.9,'MET',WHT); sq((s*8.4,15.8,-5.6),(s*6.7,15.2,-3.4),.8,'MET',WHT); B(s*5.9,s*7.3,14.4,16,-3.8,-2.4,'MET',ORG,.12)
    sq((s*13.2,7.6,-6.5),(s*7.6,7.6,-5),.8,'MET',WHT); B(s*6.2,s*8.0,6.8,8.4,-5.4,-3.4,'MET',ORG,.12)
    B(s*13.7,s*14.0,16,17.2,-7.8,-6.2,'LITO',(1,1,1),0)
PART[0]=''
for s,nm in((1,'doorL'),(-1,'doorR')):
    PART[0]=nm; B(0,s*16.2,0,27.2,ZF-.1,ZF+.8,'PANEL',(.36,.40,.45),.0)
    for k in range(5): B(s*.3,s*15.9,.4+k*5.4,5.2+k*5.4,ZF-.45,ZF-.1,'PANEL',(.40,.45,.50) if k%2 else (.34,.39,.44),.12)
    for k in range(4): sq((s*(2+k*4),.3,ZF-.6),(s*(2+k*4),27,ZF-.6),.4,'MET',STEEL)
    B(0,s*.5,0,27.2,ZF-.8,ZF+.9,'MET',YEL,.05); decal('n3' if s>0 else 'n0',(s*8,15,ZF-.84),(-1,0,0),(0,1,0),6.4,8)
    B(0,s*16.2,0,1.2,ZF-.7,ZF,'DARK',DK,.05); decal('haz',(s*8,1.8,ZF-.72),(-1,0,0),(0,1,0),15,.9)
PART[0]=''
parts=sorted({o['part'] for o in OB})
for o in OB:
    if o['part']:
        base=o.data.materials[0].name.split('.')[0]; key=base+'@'+o['part']
        if key not in MATS: m=mat(base).copy(); m.name=key; MATS[key]=m
        o.data.materials[0]=MATS[key]
ns={}; exec(SRC[SRC.index('def join'):SRC.index('nearO')].split('_n=')[0],globals()); allO=join(list(OB),'hangar')
allO.data.calc_loop_triangles(); print('tris',len(allO.data.loop_triangles),'t',round(time.time()-T0,1),[s.material.name for s in allO.material_slots],flush=True)
T_='tex/'; TEX=dict(CONC='conc.webp',FLOOR='floor.webp',PANEL='panel.webp',CORR='corr.webp'); BASE=dict(FLOOR=.30,PANEL=.62,CORR=.7,CONC=.5)
import os
for s in allO.material_slots:
    m=s.material; n=m.name.split('@')[0].split('.')[0]; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=0; b.inputs['Roughness'].default_value=.6
    vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='tint'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; nt.links.new(vc.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(1,1,1,1)
    f=T_+TEX[n] if n in TEX else 'out/hsigns.png' if n in('DEC','SCR') else None
    if f:
        ti=nt.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(os.path.abspath(f),check_existing=True); uvn=nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map='UVMap'; nt.links.new(uvn.outputs[0],ti.inputs[0])
        
        if n in TEX:
            g=nt.nodes.new('ShaderNodeVectorMath'); g.operation='SCALE'; g.inputs['Scale'].default_value=2*BASE[n]; nt.links.new(ti.outputs[0],g.inputs[0]); nt.links.new(g.outputs[0],mx.inputs[7])
        else: nt.links.new(ti.outputs[0],mx.inputs[7])
        if n=='DEC': nt.links.new(ti.outputs[1],b.inputs['Alpha'])
    nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    if n in('LIT','LITO','SCR'): b.inputs['Emission Color'].default_value={'LIT':(.80,.92,1,1),'LITO':(1,.42,.08,1),'SCR':(.2,.6,.8,1)}[n]; b.inputs['Emission Strength'].default_value={'LIT':9,'LITO':14,'SCR':.8}[n]
exec(SRC[SRC.index('S_=V('):SRC.index("if MODE=='prev'")])
if MODE=='prev':
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
    sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; sc.render.resolution_x,sc.render.resolution_y=900,500; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.0
    vs={'a':((12,-36,7),(0,2,12),22),'b':((-20,20,16),(4,-20,8),20),'c':((0,-43,16),(0,30,13),20)}
    for k in sys.argv[2]: a,b,l=vs[k]; shot(f'out/hg_{k}.jpg',a,b,l)
    sys.exit()
exec(open('hangar_bake.py').read())
