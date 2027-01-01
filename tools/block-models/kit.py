# Shared kit for the block models. exec'd by each block script after it sets Q (scene units per metre).
import bpy,bmesh,json,time,sys,random,math,glob,mathutils
from mathutils import Matrix,Vector
SP,K,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=SP;sc.cycles.max_bounces=5;sc.cycles.use_denoising=False;sc.view_settings.view_transform='Standard'
W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;nt=W.node_tree;b=nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground');o=nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld');nt.links.new(b.outputs[0],o.inputs[0]);b.inputs[0].default_value=(.60,.80,1,1);b.inputs[1].default_value=.70
l=bpy.data.lights.new('s','SUN');l.energy=2.35;l.angle=.012;l.color=(1,.94,.83);lo=bpy.data.objects.new('s',l);sc.collection.objects.link(lo)
lo.rotation_euler=(math.radians(47),0,math.radians(34))   # morning sun: from the east, front right, high
MATS=[]
def mat(name,col,stain=.8,scale=(6,6,.5),lo_=.34,hi=.52):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;k=m.node_tree.links;bs=next(x for x in n if x.type=='BSDF_PRINCIPLED');bs.inputs['Roughness'].default_value=.95
    tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');k.new(tc.outputs['Object'],mp.inputs[0]);mp.inputs['Scale'].default_value=scale
    a=n.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=1.7;a.inputs['Detail'].default_value=9;k.new(mp.outputs[0],a.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].position=lo_;e[1].position=hi;s=stain if isinstance(stain,tuple) else tuple(c*stain for c in col);e[0].color=(*s,1);e[1].color=(*col,1);k.new(a.outputs[0],r.inputs[0]);k.new(r.outputs[0],bs.inputs['Base Color']);MATS.append(m);return len(MATS)-1
WHITE=mat('white',(.82,.82,.80));CREAM=mat('cream',(.74,.70,.62));PEACH=mat('peach',(.90,.47,.25),.9);ORANGE=mat('orange',(.84,.13,.06),.9);MAROON=mat('maroon',(.62,.13,.10),.85)
LGREY=mat('lgrey',(.56,.56,.56),.92);TCREAM=mat('tcream',(.70,.67,.60),.92);GREY=mat('grey',(.30,.32,.34));PANE=mat('pane',(.05,.08,.10));FRAME=mat('frame',(.16,.18,.19));TILE=mat('tile',(.34,.06,.04));WOOD=mat('wood',(.50,.36,.16));LEAF=mat('leaf',(.06,.20,.03));SIGN=mat('sign',(.70,.06,.03),.95)
RED=mat('red',(.75,.05,.03),.95);YEL=mat('yel',(.85,.55,.04),.95);BLUE=mat('blue',(.05,.30,.62),.95);ROPE=mat('rope',(.10,.14,.30),.95)
GRASS=mat('grass',(.17,.285,.055),(.105,.205,.035),(.9,.9,.9),.36,.62);PATH=mat('path',(.58,.55,.49),.86,(3,3,3));ROAD=mat('road',(.21,.215,.225),.85,(2,2,2));RUB=mat('rub',(.52,.16,.15),.9,(3,3,3));RUB2=mat('rub2',(.34,.20,.44),.9,(3,3,3));CAN=mat('can',(.05,.12,.02))
DOORS=[mat('d%d'%i,c) for i,c in enumerate([(.12,.28,.40),(.36,.16,.08),(.10,.28,.18),(.55,.48,.38)])]
CLOTH=[mat('c%d'%i,c,.92) for i,c in enumerate([(.80,.08,.08),(.10,.30,.70),(.88,.87,.83),(.90,.62,.08),(.08,.50,.46),(.88,.38,.46)])]
WALL,PARA,DOOR,CA,CB,CC=100,101,102,103,104,105
def bx(u0,u1,v0,v1,z0,z1,m,lay=0,bev=0,rx=0):return dict(c=((u0+u1)/2*Q,-(v0+v1)/2*Q,(z0+z1)/2*Q),s=((u1-u0)*Q,(v1-v0)*Q,(z1-z0)*Q),m=m,l=lay,b=bev*Q,rx=rx)
DARK=mat('dark',(.105,.115,.125),.8);SLATE=mat('slate',(.20,.215,.235),.85);BEIGE=mat('beige',(.80,.755,.665),.86);SHADE=mat('shade',(.40,.365,.31),.85);PAVE=mat('pave',(.50,.48,.44),.88,(1.2,1.2,1.2));WATER=mat('water',(.10,.22,.20),.8,(.5,.5,.5));GOLD=mat('gold',(.80,.42,.04),.92);MROOF=mat('mroof',(.33,.07,.05),.85)
W2=106
_=None
def rb(u,v,w,d,z0,z1,m,ang=0,lay=0,bev=0):  # box centred on (u,v), turned by ang (0 = facing the viewer)
    return dict(c=(u*Q,-v*Q,(z0+z1)/2*Q),s=(w*Q,d*Q,(z1-z0)*Q),m=m,l=lay,b=bev*Q,rx=0,r=Matrix.Rotation(ang,4,'Z'))
def arc(r0,r1,a0,a1,z0,z1,m,n=None,cu=0,cv=0,lay=0):  # curved wall or disc, angles in degrees from the viewer side
    return dict(arc=(cu,cv,r0,r1,math.radians(a0),math.radians(a1),z0,z1,n or max(1,round((a1-a0)/9))),m=m,l=lay,b=0)
def ext(pts,z0,z1,m,lay=0):return dict(ext=(pts,z0,z1),m=m,l=lay,b=0)
def turn(L,u=0,v=0,z=0,phi=0):
    M=Matrix.Translation((u*Q,-v*Q,z*Q))@Matrix.Rotation(phi,4,'Z');return[{**q,'T':M@q.get('T',Matrix.Identity(4))} for q in L]
def glaze(a,b_,v,z0,z1,n,L,fr=WHITE):
    L+=[bx(a,b_,v-.10,v,z0,z1,FRAME),bx(a+.08,b_-.08,v,v+.03,z0+.08,z1-.08,PANE)]
    for i in range(1,n):x=a+(b_-a)*i/n;L.append(bx(x-.05,x+.05,v+.02,v+.07,z0,z1,fr))
def raw(q):
    t=bmesh.new()
    if 'arc' in q:
        cu,cv,r0,r1,a0,a1,z0,z1,n=q['arc'];full=abs(a1-a0-math.tau)<1e-4
        P=lambda r,a,z:t.verts.new(((cu+r*math.sin(a))*Q,-(cv+r*math.cos(a))*Q,z*Q))
        if r0<=0:
            for z in(z0,z1):t.faces.new([P(r1,a0+(a1-a0)*i/n,z) for i in range(n+(0 if full else 1))]+([] if full else [P(0,0,z)]))
            for i in range(n):a,b_=[a0+(a1-a0)*(i+j)/n for j in(0,1)];t.faces.new([P(r1,a,z0),P(r1,b_,z0),P(r1,b_,z1),P(r1,a,z1)])
        else:
            for i in range(n):
                a,b_=[a0+(a1-a0)*(i+j)/n for j in(0,1)]
                for r in(r0,r1):t.faces.new([P(r,a,z0),P(r,b_,z0),P(r,b_,z1),P(r,a,z1)])
                for z in(z0,z1):t.faces.new([P(r0,a,z),P(r0,b_,z),P(r1,b_,z),P(r1,a,z)])
            if not full:
                for a in(a0,a1):t.faces.new([P(r0,a,z0),P(r1,a,z0),P(r1,a,z1),P(r0,a,z1)])
        bmesh.ops.remove_doubles(t,verts=t.verts[:],dist=1e-5);bmesh.ops.recalc_face_normals(t,faces=t.faces)
    elif 'ext' in q:
        pts,z0,z1=q['ext'];B,A_=[[t.verts.new((x*Q,-y*Q,z*Q)) for x,y in pts] for z in(z0,z1)];t.faces.new(A_);t.faces.new(B)
        for i in range(len(pts)):j=(i+1)%len(pts);t.faces.new([B[i],B[j],A_[j],A_[i]])
        bmesh.ops.recalc_face_normals(t,faces=t.faces)
    else:
        bmesh.ops.create_cube(t,size=1,matrix=Matrix.Translation(q['c'])@(q['r'] if 'r' in q else Matrix.Rotation(q['rx'],4,'X'))@Matrix.Diagonal((*q['s'],1)))
        if q['b']:bmesh.ops.bevel(t,geom=t.edges[:],offset=q['b'],segments=1,affect='EDGES')
    if 'T' in q:t.transform(q['T'])
    return t
def mesh(name,L):
    bm=bmesh.new();bm.faces.layers.int.new('lay');bm.faces.layers.int.new('sym')
    for q in L:
        t=raw(q)
        a=t.faces.layers.int.new('lay');c=t.faces.layers.int.new('sym')
        for f in t.faces:f[a]=q['l'];f[c]=q['m']
        me=bpy.data.meshes.new('t');t.to_mesh(me);t.free();bm.from_mesh(me);bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
def sel(o):bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def unwrap(o,mg):
    sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=mg);bpy.ops.object.mode_set(mode='OBJECT')
def dump(o,typ=None):
    me=o.data;me.calc_loop_triangles();uv=me.uv_layers[0].data;R=dict(p=[],n=[],u=[],f=[],t=[]);la=me.attributes.get('lay');sy=me.attributes.get('sym')
    for t in me.loop_triangles:
        for li in t.loops:
            v=me.vertices[me.loops[li].vertex_index].co;n=t.normal
            R['p']+=[round(v.x,3),round(v.z,3),round(-v.y,3)];R['n']+=[round(n.x,2),round(n.z,2),round(-n.y,2)];R['u']+=[round(uv[li].uv.x,4),round(uv[li].uv.y,4)]
            if typ is not None:R['f'].append(1 if sy.data[t.polygon_index].value==PANE else 0);R['t'].append(typ*10+la.data[t.polygon_index].value)
    if typ is None:R['f']=[0]*(len(R['p'])//3);R['t']=R['f']
    return R

def link(bm,name):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
    for m in MATS:me.materials.append(m)
    return o
def solid(L,name,extra=(),mg=.002):
    o=mesh(name,L);me=o.data
    for m in MATS:me.materials.append(m)
    for p,s in zip(me.polygons,me.attributes['sym'].data):p.material_index=s.value
    if extra:
        bpy.ops.object.select_all(action='DESELECT')
        for e in extra:e.select_set(True)
        o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
    unwrap(o,mg);return o
def tube(a,b_,r,m):
    A_,B_=[Vector((p[0]*Q,-p[1]*Q,p[2]*Q)) for p in(a,b_)];d=B_-A_;return dict(c=tuple((A_+B_)/2),s=(r*2*Q,r*2*Q,d.length),m=m,l=0,b=0,rx=0,r=d.to_track_quat('Z','Y').to_matrix().to_4x4())
def text(s,size,u,v,z,phi,m,width=None,font='Serif-Bold',depth=.08):
    cu=bpy.data.curves.new('t','FONT');cu.body=s;cu.size=size*Q;cu.extrude=depth*Q;cu.align_x='CENTER';cu.align_y='CENTER';cu.resolution_u=2
    f=glob.glob(f'/usr/share/fonts/truetype/liberation*/Liberation{font}.ttf')
    if f:cu.font=bpy.data.fonts.load(f[0])
    o=bpy.data.objects.new('t',cu);sc.collection.objects.link(o);bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    xs=[q.co.x for q in me.vertices];k=(width*Q)/(max(xs)-min(xs)) if width else 1
    for q in me.vertices:q.co.x*=k
    me.transform(Matrix.Translation((u*Q,-v*Q,z*Q))@Matrix.Rotation(phi,4,'Z')@Matrix.Rotation(math.pi/2,4,'X'))
    o=bpy.data.objects.new('t',me);sc.collection.objects.link(o);me.materials.clear()
    for mm in MATS:me.materials.append(mm)
    for p in me.polygons:p.material_index=m
    return o
G=dict(mods=[],flats=[])
def pieces(MODS,FL,seed=1):
    """MODS: list of element lists. FL: dicts u,v,z,phi,t,mp,la,lit. Bakes together and apart, exports instancing data."""
    assert len(FL)==99,len(FL);assert sum(f.get('lit',0) for f in FL)==4
    SRC=[mesh('M%d'%i,L) for i,L in enumerate(MODS)]
    for i,q in enumerate(SRC):unwrap(q,.003);d=dump(q,0);G['mods'].append(d)
    full,apart=bmesh.new(),bmesh.new()
    for N,f in enumerate(FL):
        t=bmesh.new();t.from_mesh(SRC[f['t']].data);L=t.faces.layers.int['lay'];Y=t.faces.layers.int['sym'];la=f.get('la',0);aw=f.get('aw',0)
        bmesh.ops.delete(t,geom=[x for x in t.faces if (x[L]==1 and not aw) or (x[L]==2 and not la)],context='FACES')
        uvl=t.loops.layers.uv.active;tx,ty=N%10,N//10
        for x in t.faces:
            x.material_index=f['mp'].get(x[Y],x[Y]) if x[Y]>=100 else x[Y]
            for lp in x.loops:lp[uvl].uv=((lp[uvl].uv.x*.97+.015+tx)/10,(lp[uvl].uv.y*.97+.015+ty)/10)
        R_=Matrix.Rotation(f['phi'],4,'Z')
        for bm_,off in((full,(f['u']*Q,-f['v']*Q,f['z']*Q)),(apart,((N%10-4.5)*7,(N//10-4.5)*7,3))):
            me=bpy.data.meshes.new('q');t.to_mesh(me);me.transform(Matrix.Translation(off)@R_);bm_.from_mesh(me);bpy.data.meshes.remove(me)
        t.free();G['flats'].append([round(f['u']*Q,3),round(f['z']*Q,3),round(f['v']*Q,3),round(f['phi'],4),f['t'],int(aw),int(la),int(f.get('lit',0))])
    a,b_=link(full,'all'),link(apart,'apart')
    for q in SRC:bpy.data.objects.remove(q)
    return a,b_
SITE=[]
def lay(bm,m,name='st'):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    for f in bm.faces:
        if f.normal.z<0:f.normal_flip()
        f.material_index=m
    SITE.append(link(bm,name))
def stroke(pts,w,m,z):
    z+=.004*len(SITE);bm=bmesh.new()
    for (a,b_),(c,d) in zip(pts,pts[1:]):
        L=math.hypot(c-a,d-b_) or 1;nx,ny=-(d-b_)/L*w/2,(c-a)/L*w/2;bm.faces.new([bm.verts.new((x*Q,-y*Q,z*Q)) for x,y in((a+nx,b_+ny),(c+nx,d+ny),(c-nx,d-ny),(a-nx,b_-ny))])
    for a,b_ in pts:bm.faces.new([bm.verts.new(((a+w/2*math.cos(i*math.pi/6))*Q,-(b_+w/2*math.sin(i*math.pi/6))*Q,(z+.002)*Q)) for i in range(12)])
    lay(bm,m)
def road(pts,w):stroke(pts,w+3,PATH,.02);stroke(pts,w,ROAD,.06)
def poly(pts,m,z=.02):
    z+=.004*len(SITE);bm=bmesh.new();bm.faces.new([bm.verts.new((x*Q,-y*Q,z*Q)) for x,y in pts]);lay(bm,m)
def disc(u,v,ru,rv,m,z=.02):poly([(u+ru*math.cos(i*math.tau/48),v+rv*math.sin(i*math.tau/48)) for i in range(48)],m,z)
def rows(f,*L):return[f(*p) for p in L]
def finish(allm,aparto,rest,roof,base=GRASS):
    strip=lambda d:{k:d[k] for k in('p','u')}
    G['rest'],G['roof']=strip(dump(rest)),strip(dump(roof))
    json.dump(G,open(OUT+'/geo.json','w'),separators=(',',':'));print('tris',[len(m['f'])//3 for m in G['mods']],len(G['rest']['u'])//6,len(G['roof']['u'])//6,'trees',len(G['trees']),'nb',len(G['nb']),flush=True)
    if SP==0:sys.exit()
    bpy.ops.mesh.primitive_plane_add(size=64);gr=bpy.context.object
    for m in MATS:gr.data.materials.append(m)
    gr.data.polygons[0].material_index=base
    bpy.ops.object.select_all(action='DESELECT')
    for e in SITE:e.select_set(True)
    gr.select_set(True);bpy.context.view_layer.objects.active=gr;bpy.ops.object.join()
    PX=[]
    for u,v,s,_r,k in G['trees']:
        if k==3 or max(abs(u),abs(v))*Q>34:continue
        for i in range({0:9,1:5,2:7}[k]):
            a=i*2.4;d=math.sqrt((i+.4)/9)*(12 if k==0 else 5)*s;zc={0:15.5,1:11,2:11}[k]*s*(1.05 if k<2 else 1);rr={0:4.6,1:3.6,2:1.5}[k]*s
            if k==2:d=2.4*s;a=i/7*math.tau
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rr*Q,location=((u+d*math.cos(a))*Q,-(v+d*math.sin(a))*Q,zc*Q));q=bpy.context.object;q.scale=(1,1,.5);PX.append(q)
        PX.append(mesh('tr',[bx(u-.3*s,u+.3*s,v-.3*s,v+.3*s,0,12*s,CAN)]))
    for fl,kind,p in G['nb']:
        P=list(zip(p[::2],p[1::2]))
        if max(max(abs(x),abs(y)) for x,y in P)*Q<40:PX.append(mesh('nb',[ext(P,0,3.6+(fl-1)*2.8,CAN)]))
    for q in PX:q.data.materials.append(MATS[CAN])
    def bake(o,k,name,hide=()):
        for q in bpy.data.objects:q.hide_render=q in hide
        im=bpy.data.images.new(name,k,k)
        for m in MATS:
            n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n
        sel(o);t=time.time();bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT','COLOR'},margin=3);im.filepath_raw=f'{OUT}/{name}.png';im.file_format='PNG';im.save();print(name,round(time.time()-t),'s',flush=True)
    lo2=K<2000
    cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=64;cd.clip_end=500;co=bpy.data.objects.new('c',cd);sc.collection.objects.link(co);co.location=(0,0,200);sc.camera=co
    for q in bpy.data.objects:
        q.hide_render=q is aparto
        if q.type=='MESH':q.visible_camera=q is gr
    sc.render.resolution_x=sc.render.resolution_y=1024 if lo2 else 2048;sc.render.filepath=OUT+'/ground.png';sc.render.image_settings.file_format='PNG';sc.cycles.samples=max(16 if lo2 else 24,SP);t=time.time();bpy.ops.render.render(write_still=True);print('ground',round(time.time()-t),'s',flush=True);sc.cycles.samples=SP
    small=1024 if lo2 else 2048
    bake(roof,small,'roof',[aparto]+PX);bake(rest,small,'rest',[aparto]+PX)
    bake(aparto,1024 if lo2 else 1800,'apart',[allm,roof,rest,gr]+PX);bake(allm,K,'flats',[aparto]+PX)
