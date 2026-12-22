from lib import *
# 腿部拉长 + 手脚放大：装甲按 z 重映射，圆形关节只平移（不被拉扁）
KN=[(0,0),(1.2,1.25),(4.92,5.75),(8.3,9.9),(8.4,10.0),(40,41.6)]
def zmap(z):
    for (a,A),(b,B) in zip(KN,KN[1:]):
        if z<=b: return A+(B-A)*(z-a)/(b-a)
    return z+1.6
LEG={'thigh','shin','knee','calf','foot','toe'}
def joint(p, bone=None):
    p=V(p); return V((1.2+(p.x-1.2)*1.16+.22,p.y*1.16,zmap(p.z)))
def scale_about(bones, c, s):
    c=V(c)
    for o in PARTS:
        if o['bone'] in bones:
            for v in o.data.vertices: v.co=c+(v.co-c)*s
def widen(bones, cx, s, dx, z0=None):
    for o in PARTS:
        if o['bone'] in bones:
            for v in o.data.vertices: v.co.x=cx+(v.co.x-cx)*s+dx; v.co.y*=s
def stretch():
    widen({'thigh','shin','knee','calf'},1.2,1.16,.22); widen({'foot','toe'},1.36,1.10,.30)
    widen({'skirtF','skirtS','skirtB'},.5,1.1,.05)
    scale_about({'head'},(0,.1,14.2),1.12)
    scale_about({'foot','toe'},(1.36,.2,0),1.14)
    scale_about({'hand','f1','f2'},(3.05,0,8.05),1.22)
    for o in PARTS:
        if o['bone'] in ('rifle','blade'): continue
        vs=o.data.vertices
        if o['bone'] in LEG:
            zs=[v.co.z for v in vs]; h=max(zs)-min(zs)
            if o['bone'] in ('foot','toe') : dz=0; 
            elif h<1.3: m=(max(zs)+min(zs))/2; dz=zmap(m)-m
            else:
                for v in vs: v.co.z=zmap(v.co.z)
                continue
            for v in vs: v.co.z+=dz
        else:
            for v in vs: v.co.z+=1.6
        o.data.update()
