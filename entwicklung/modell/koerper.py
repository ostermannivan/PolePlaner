# Baut die 3D-Figur aus den freien (CC0) MakeHuman-Daten: Form, Skelett, Kleidung, Haare -> koerper.glb
import bpy, bmesh, json, gzip, numpy as np, sys, os
from mathutils import Vector
MP='/home/user/mh/mpfb2/src/mpfb/data/'; MH='/home/user/mh/deb/x/usr/share/makehuman/data/'
OUT=sys.argv[-1]
# ---------- Grundnetz
V=[];UV=[];F=[];FU=[];G=[];g=None
for l in open(MP+'3dobjs/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': UV.append([float(x) for x in p[1:3]])
    elif p[0]=='g': g=p[1]
    elif p[0]=='f':
        F.append([int(x.split('/')[0])-1 for x in p[1:]]); FU.append([int(x.split('/')[1])-1 for x in p[1:]]); G.append(g)
V=np.array(V)
def target(name,w):
    if abs(w)<1e-6: return
    with gzip.open(MP+'targets/'+name+'.target.gz','rt') as f:
        for l in f:
            if l[0]=='#' or not l.strip(): continue
            p=l.split(); V[int(p[0])]+=w*np.array([float(x) for x in p[1:4]])
muscle={'averagemuscle':.45,'maxmuscle':.55}; weight={'averageweight':.62,'minweight':.38}
target('macrodetails/caucasian-female-young',1)
for m,a in muscle.items():
    for w,b in weight.items():
        target(f'macrodetails/universal-female-young-{m}-{w}',a*b)
        target(f'macrodetails/height/female-young-{m}-{w}-maxheight',a*b*.18)
        target(f'macrodetails/proportions/female-young-{m}-{w}-idealproportions',a*b*.75)
for n,w in [('mouth-corner-puller',.55),('eye-left-slit',.12),('eye-right-slit',.12),('eyebrows-left-extern-up',.25),('eyebrows-right-extern-up',.25),('cheek-raise',0)]:
    for s in ('',):
        fn=f'expression/units/caucasian/{n}'
        if os.path.exists(MP+'targets/'+fn+'.target.gz'): target(fn,w)
# Brust glätten (Sport-BH-Form)
nb={}
for f,gn in zip(F,G):
    if gn=='body':
        for a,b in zip(f,f[1:]+f[:1]): nb.setdefault(a,set()).add(b); nb.setdefault(b,set()).add(a)
for s_ in (1,-1):
    c=[v for v in nb if .4<s_*V[v][0]<1.6 and 2.5<V[v][1]<6]
    tip=max(c,key=lambda v:V[v][2]); d={v:np.linalg.norm(V[v]-V[tip]) for v in c}; r=[v for v in c if d[v]<.42]
    print('Brust',V[tip],len(r))
    for _ in range(25):
        n={v:V[list(nb[v])].mean(0) for v in r}
        for v in r: V[v]+=(n[v]-V[v])*.6*(1-d[v]/.42)
# ---------- Skelett
rig=json.load(open(MP+'rigs/standard/rig.default.json')); rig=rig.get('bones',rig)
cubes={}
for f,gn in zip(F,G):
    if gn.startswith('joint-'): cubes.setdefault(gn,set()).update(f)
def pos(d):
    if d['strategy']=='CUBE': return V[list(cubes[d['cube_name']])].mean(0)
    if d['strategy']=='MEAN': return V[d['vertex_indices']].mean(0)
    if d['strategy']=='VERTEX': return V[d['vertex_index']].copy()
    raise Exception(d['strategy'])
keep=['root','spine05','spine04','spine03','spine02','spine01','neck01','neck02','neck03','head']
for s in 'LR':
    keep+=[f'{b}.{s}' for b in ['pelvis','upperleg01','upperleg02','lowerleg01','lowerleg02','foot','toes','clavicle','shoulder01','upperarm01','upperarm02','lowerarm01','lowerarm02','wrist']]
    keep+=[f'finger{i}-{j}.{s}' for i in range(1,6) for j in (1,2,3)]
def mapb(b):
    while True:
        if b in keep: return b
        if b.startswith('toe'): return 'toes'+b[-2:]
        b=rig[b]['parent']
        if not b: return 'root'
head={}; tail={}; parent={}
for b in keep:
    if b.startswith('toes'):
        s=b[-2:]; head[b]=np.mean([pos(rig[f'toe{i}-1{s}']['head']) for i in (1,2,3,4)],0); tail[b]=pos(rig['toe2-3'+s]['tail']); parent[b]='foot'+s; continue
    head[b]=pos(rig[b]['head']); tail[b]=pos(rig[b]['tail'])
    p=rig[b]['parent']; parent[b]=mapb(p) if p else None
W=np.zeros((len(V),len(keep)),np.float64); idx={b:i for i,b in enumerate(keep)}
for b,ws in json.load(open(MP+'rigs/standard/weights.default.json'))['weights'].items():
    if b not in rig: continue
    j=idx[mapb(b)]
    for v,w in ws: W[v,j]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
# Zopf-Knochen
S=.1
body=[i for i,gn in enumerate(G) if gn=='body']
bv=sorted({v for i in body for v in F[i]}); ymin=V[bv][:,1].min()
T=lambda P:(P-np.array([0,ymin,0]))*S
print('Größe',(V[bv][:,1].max()-ymin)*S)
bpy.ops.wm.read_factory_settings(use_empty=True)
def img(path,name,size=None,op=None):
    im=bpy.data.images.load(path); im.name=name
    return im
def mat(name,color=(1,1,1,1),image=None,rough=.5,alpha=False,double=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=color; b.inputs['Roughness'].default_value=rough
    if image:
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=image; m.node_tree.links.new(t.outputs['Color'],b.inputs['Base Color'])
        if alpha: m.node_tree.links.new(t.outputs['Alpha'],b.inputs['Alpha'])
    m.use_backface_culling=not double
    return m
def mesh(name,verts,faces,uvs,fuv,weights,material,bones=keep):
    me=bpy.data.meshes.new(name); 
    me.from_pydata([(v[0],-v[2],v[1]) for v in verts],[],faces); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    if uvs is not None:
        ul=me.uv_layers.new(name='UVMap'); k=0
        for p,fu in zip(me.polygons,fuv):
            for li,u in zip(p.loop_indices,fu): ul.data[li].uv=uvs[u]
    for p in me.polygons: p.use_smooth=True
    for j,b in enumerate(bones):
        vg=ob.vertex_groups.new(name=b)
        for v in np.nonzero(weights[:,j]>1e-3)[0]: vg.add([int(v)],float(weights[v,j]),'REPLACE')
    me.materials.append(material); return ob
def sub(faces,fuv,verts,weights):
    used=sorted({v for f in faces for v in f}); mp={v:i for i,v in enumerate(used)}
    return verts[used],[[mp[v] for v in f] for f in faces],fuv,weights[used]
TX=OUT+'/tex/'; 
skin=mat('Haut',image=img(TX+'haut.jpg','haut'),rough=.5)
P=T(V); bf=[F[i] for i in body]; bfu=[FU[i] for i in body]
vb,fb,ub,wb=sub(bf,bfu,P,W)
koerper=mesh('Koerper',vb,fb,UV,ub,wb,skin)
if '--teste' in sys.argv: pass
# ---------- Kleidung: Hautkopie, sauber beschnitten und leicht nach außen versetzt
H={b:T(head[b][None])[0] for b in keep}
def cloth(name,cuts_fn,off,material,it=0):
    o=koerper.copy(); o.data=koerper.data.copy(); o.name=name; bpy.context.collection.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(o.data)
    cuts_fn(bm)
    for i in range(it):
        nc={v:sum((e.other_vert(v).co for e in v.link_edges),Vector())/len(v.link_edges) for v in bm.verts if not v.is_boundary and v.link_edges}
        for v,c in nc.items(): v.co=v.co.lerp(c,.5)
    # nur größte zusammenhängende Fläche behalten
    seen=set(); isl=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v];seen.add(v);c=[]
        while st:
            x=st.pop();c.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y);st.append(y)
        isl.append(c)
    isl.sort(key=len,reverse=True); bmesh.ops.delete(bm,geom=[v for c in isl[1:] for v in c],context='VERTS')
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0035)
    for _ in range(6):
        nc={}
        for v in bm.verts:
            if v.is_boundary:
                n=[e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(n)==2: nc[v]=v.co.lerp((n[0]+n[1])/2,.5)
        for v,c in nc.items(): v.co=c
    from mathutils.bvhtree import BVHTree
    b0=bmesh.new(); b0.from_mesh(koerper.data); tr=BVHTree.FromBMesh(b0)
    for v in bm.verts:
        c,n,_,d=tr.find_nearest(v.co)
        if (v.co-c).dot(n)<-.0002: v.co=c
    bm.normal_update()
    # Abstand zum Rand -> Rand liegt an
    for v in bm.verts:
        k=.55 if v.is_boundary else 1
        v.co+=v.normal*off*k
    # Saum: Rand nach innen umlegen
    be=[e for e in bm.edges if e.is_boundary]
    r=bmesh.ops.extrude_edge_only(bm,edges=be); nv=[x for x in r['geom'] if isinstance(x,bmesh.types.BMVert)]
    bm.normal_update()
    for v in nv: v.co-=v.normal*off*1.1
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth=True
    return o
def cut(bm,co,no,keepside,geomfilter=None):
    # schneidet an Ebene, löscht die Seite in Richtung no (nur bei passenden Flächen)
    fs=[f for f in bm.faces if geomfilter is None or geomfilter(f.calc_center_median())]
    g=fs+list({e for f in fs for e in f.edges})+list({v for f in fs for v in f.verts})
    bmesh.ops.bisect_plane(bm,geom=g,dist=1e-5,plane_co=co,plane_no=no,clear_outer=False,clear_inner=False)
    n=Vector(no); c=Vector(co)
    d=[f for f in bm.faces if (geomfilter is None or geomfilter(f.calc_center_median())) and (f.calc_center_median()-c).dot(n)>1e-6]
    bmesh.ops.delete(bm,geom=d,context='FACES')
hipz=H['upperleg01.L'][1]; hipx=H['upperleg01.L'][0]; knz=H['lowerleg01.L'][1]; shz=H['upperarm01.L'][1]; shx=H['upperarm01.L'][0]
print('hip',hipz,hipx,'knie',knz,'schulter',shz,shx,'spine',{b:round(float(H[b][1]),3) for b in keep[:10]})
nb=min(v[1] for v in P[bv]) 
def arms_off(bm):
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.calc_center_median().x)>shx*1.6],context='FACES')
def fcut(bm,f):
    # schneidet entlang der Linie f=0 und entfernt f>0
    val={v:f(v.co) for v in bm.verts}
    for v,x in val.items():
        if abs(x)<4e-4: val[v]=-1e-9
    new=[]
    for e in list(bm.edges):
        a,b=e.verts
        if val[a]*val[b]<0:
            t=val[a]/(val[a]-val[b]); r=bmesh.utils.edge_split(e,a,t); val[r[1]]=0; new.append(r[1])
    bmesh.ops.connect_verts(bm,verts=new)
    bmesh.ops.delete(bm,geom=[p for p in bm.faces if max((val.get(v,0) for v in p.verts),key=abs)>1e-8],context='FACES')
def noarm(bm):
    dl=bm.verts.layers.deform.active; ids=[i for i,b in enumerate(keep) if b.startswith(('upperarm02','lowerarm','wrist','finger'))]
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if sum(v[dl].get(i,0) for i in ids)>.97],context='VERTS')
def shorts(bm):
    noarm(bm); fcut(bm,lambda c:c.z-(hipz+.108-.12*c.y))
    fcut(bm,lambda c:(hipz-.122+.42*max(0,abs(c.x)-.03))-c.z)
def top(bm):
    noarm(bm); fcut(bm,lambda c:(shz-.235)-c.z)
    nw=shx-.079
    def neck(c):
        d=.185 if c.y<.0 else .165; zc=shz+.10; a=abs(c.x)/nw
        return 1-(a**2.6+(max(0,zc-c.z)/d)**2.6) if c.z<zc else 1-a
    fcut(bm,neck)
    fcut(bm,lambda c:abs(c.x)-min(.162,shx-.036+(max(0,shz-.04-c.z)/.07)**3*.06))
mr=mat('Top',(0.72,.23,.27,1),rough=.62,double=True); ms=mat('Shorts',(.035,.032,.036,1),rough=.6,double=True)
otop=cloth('Top',top,.007,mr,7); osh=cloth('Shorts',shorts,.0045,ms,2)
# ---------- mhclo-Teile
def mhclo(path,npz,name,material,ext=None,wfix=None):
    d=np.load(npz); sc=[1,1,1]; rows=[]; inv=False
    for l in open(path):
        p=l.split()
        if not p or p[0][0]=='#': continue
        if p[0] in('x_scale','y_scale','z_scale'):
            ax='xyz'.index(p[0][0]); sc[ax]=abs(V[int(p[1])][ax]-V[int(p[2])][ax])/float(p[3])
        if p[0]=='verts': inv=True; continue
        if inv and p[0].lstrip('-').isdigit():
            if len(p)>=9: rows.append(([int(x) for x in p[:3]],[float(x) for x in p[3:6]],[float(x) for x in p[6:9]]))
            elif len(p)==1: rows.append(([int(p[0])]*3,[1,0,0],[0,0,0]))
        elif inv and p[0]=='delete_verts': inv=False
    n=len(d['coord']); rows=rows[:n]; assert len(rows)==n,(len(rows),n)
    co=np.array([sum(V[i]*w for i,w in zip(a,b))+np.array(c)*sc for a,b,c in rows])
    ww=np.array([sum(W[i]*max(w,0) for i,w in zip(a,b)) for a,b,c in rows]); ww/=np.maximum(ww.sum(1,keepdims=True),1e-9)
    fv=d['fvert']; fu=d['fuvs']; fs=[];fuv=[]
    for a,b in zip(fv,fu):
        a=list(a);b=list(b)
        if a[3]==a[0] or a[3]==a[2]: a=a[:3];b=b[:3]
        fs.append([int(x) for x in a]);fuv.append([int(x) for x in b])
    co=T(co); bones=keep
    if wfix: ww,bones=wfix(co,ww)
    return mesh(name,co,fs,d['texco'],fuv,ww,material,bones),co
eyem=mat('Auge',image=img(TX+'auge.png','auge'),rough=.12)
mhclo(MH+'eyes/low-poly/low-poly.mhclo',MH+'eyes/low-poly/low-poly.npz','Augen',eyem)
brow=mat('Braue',image=img(TX+'braue.png','braue'),rough=.8,alpha=True,double=True)
mhclo(MH+'eyebrows/eyebrow001/eyebrow001.mhclo',MH+'eyebrows/eyebrow001/eyebrow001.npz','Brauen',brow)
lash=mat('Wimper',image=img(TX+'wimper.png','wimper'),rough=.8,alpha=True,double=True)
mhclo(MH+'eyelashes/eyelashes01/eyelashes01.mhclo',MH+'eyelashes/eyelashes01/eyelashes01.npz','Wimpern',lash)
hm=mat('Haar',image=img(TX+'haar.png','haar'),rough=.55,alpha=True,double=True)
zopf={}
def hairw(co,ww):
    hd=H['head']
    # Zopf = alles hinter dem Haargummi
    top_=P[bv][:,1].max(); print('haar z',co[:,2].min(),co[:,2].max(),'y',co[:,1].min(),co[:,1].max())
    np.save(OUT+'/haar.npy',co)
    n=len(keep); w2=np.zeros((len(co),n+4)); w2[:,idx['head']]=1
    tie=np.array(ZOPF); d=co-tie; 
    L=np.linalg.norm(d,axis=1); dy=tie[1]-co[:,1]; m=(co[:,2]<tie[2]+np.clip((dy-.05)/.07,0,1)*.045)&(dy>-.05)
    seg=.085
    for i in np.nonzero(m)[0]:
        t=max(0,(L[i]-.015)/seg); k=min(int(t),3); f=min(t-k,1) if k<3 else 0
        w2[i]=0
        cur=n+k; prv=n+k-1 if k>0 else idx['head']
        a=min(1,.5+f); w2[i,cur]=a; w2[i,prv]+=1-a
    for k in range(4): zopf[f'zopf{k+1}']=tie+np.array([0,-seg*k,-seg*k*.06])
    return w2,keep+list(zopf)
ZOPF=(0,H['head'][1]+.095,H['head'][2]-.115)
mhclo(MH+'hair/ponytail01/ponytail01.mhclo',MH+'hair/ponytail01/ponytail01.npz','Haare',hm,wfix=hairw)
# verdeckte Haut entfernen
def hide():
    from mathutils.bvhtree import BVHTree
    dep=bpy.context.evaluated_depsgraph_get()
    bm=bmesh.new(); bm.from_mesh(koerper.data); bm.normal_update()
    cov=set()
    for o,marg in((otop,0),(osh,0)):
        b2=bmesh.new(); b2.from_mesh(o.data); t=BVHTree.FromBMesh(b2); edge=[v.co.copy() for v in b2.verts if v.is_boundary]
        from mathutils.kdtree import KDTree
        kd=KDTree(len(edge)); [kd.insert(c,i) for i,c in enumerate(edge)]; kd.balance()
        for v in bm.verts:
            h=t.find_nearest(v.co,.02)
            if h[0] is not None and kd.find(v.co)[2]>.021: cov.add(v.index)
    d=[f for f in bm.faces if all(v.index in cov for v in f.verts)]
    print('verdeckt',len(d),'von',len(bm.faces)); bmesh.ops.delete(bm,geom=d,context='FACES'); bm.to_mesh(koerper.data); bm.free()
import os
if not os.environ.get("OHNE_VERDECKEN"): hide()
# ---------- Export
allb=dict(H); par=dict(parent)
for i,(k,v) in enumerate(zopf.items()): allb[k]=v; par[k]='head' if i==0 else f'zopf{i}'
json.dump({'bones':[{'n':b,'p':par[b],'h':[round(float(x),5) for x in allb[b]],'t':[round(float(x),5) for x in (T(tail[b][None])[0] if b in tail else allb[b]+[0,-.08,-.03])]} for b in allb]},open(OUT+'/skelett.json','w'))
dep=bpy.context.evaluated_depsgraph_get()
# eigenes, kompaktes Binärformat: je Netz Positionen (int16), Normalen (int8), UV (uint16), Knochen/Gewichte (uint8), Index (uint16)
bn=list(allb); blob=bytearray(); info=[]
for o in [koerper,otop,osh]+[bpy.data.objects[n] for n in('Augen','Brauen','Wimpern','Haare')]:
    me=o.data; me.calc_loop_triangles(); uvl=me.uv_layers[0].data; gn={g.index:bn.index(g.name) for g in o.vertex_groups}
    key={}; vv=[];tri=[]
    vw=[]
    for v in me.vertices:
        a=sorted([(g.weight,gn[g.group]) for g in v.groups if g.group in gn],reverse=True)[:4]; a+=[(0,0)]*(4-len(a)); s=sum(x[0] for x in a) or 1
        q=[round(x[0]/s*255) for x in a]; q[0]+=255-sum(q); vw.append(([x[1] for x in a],q))
    for t in me.loop_triangles:
        for li,vi in zip(t.loops,t.vertices):
            u=uvl[li].uv; k=(vi,round(u.x*4096),round(u.y*4096))
            if k not in key:
                key[k]=len(vv); v=me.vertices[vi]; n=v.normal; vv.append((v.co.x,v.co.z,-v.co.y,n.x,n.z,-n.y,u.x,1-u.y,*vw[vi][0],*vw[vi][1]))
            tri.append(key[k])
    A=np.array(vv); 
    parts=[('pos',(A[:,:3]*16000).round().astype('<i2')),('nor',(A[:,3:6]*127).round().astype('i1')),('uv',(np.clip(A[:,6:8],0,1)*65535).round().astype('<u2')),('ji',A[:,8:12].astype('u1')),('jw',A[:,12:16].astype('u1')),('idx',np.array(tri).astype('<u2'))]
    assert len(vv)<65536
    e={'name':o.name,'n':len(vv),'t':len(tri)}
    for nme,arr in parts:
        while len(blob)%4: blob.append(0)
        e[nme]=len(blob); blob+=arr.tobytes()
    info.append(e); print(o.name,len(vv),len(tri)//3)
sk=json.load(open(OUT+'/skelett.json')); hdr=json.dumps({'netze':info,'knochen':sk['bones']},separators=(',',':')).encode(); hdr+=b' '*((4-len(hdr)%4)%4)
open(OUT+'/koerper.bin','wb').write(len(hdr).to_bytes(4,'little')+hdr+bytes(blob)); print('bin',len(blob))
