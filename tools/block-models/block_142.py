# Block 142, Potong Pasir Ave 3, at true scale. u = along the facade, v = towards the lawn (SE), metres.
# Outline, storeys and paths: Flatlas (data.gov.sg HDB Existing Building / Property Information, OpenStreetMap).
import bpy,bmesh,json,time,sys,random,math,glob
from mathutils import Matrix
SP,K,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
Q=.175                      # scene units per metre
U0,U1,VF,VB=-55.0,59.0,2.8,-10.0
CW,FH,GF=(U1-U0)/8,2.8,3.6  # column width, floor height, void deck height
H=[17,17,15,13,12,10,8,7];assert sum(H)==99
roofz=lambda u:63.0-36.0*(u-U0)/(U1-U0)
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
h=CW/2;P=.06
def glaze(a,b_,v,z0,z1,n,L):
    L+=[bx(a,b_,v-.10,v,z0,z1,FRAME),bx(a+.08,b_-.08,v,v+.03,z0+.08,z1-.08,PANE)]
    for i in range(1,n):x=a+(b_-a)*i/n;L.append(bx(x-.04,x+.04,v+.02,v+.07,z0,z1,WHITE))
def shell(L):L+=[bx(-h+.02,h-.02,VB,VF,0,.26,WHITE,0,.03)]
def corridor(L,a,b_,doors=1):
    L+=[bx(a,b_,VB,.9,.26,2.79,WALL),bx(a,b_,VF-.18,VF,.26,1.28,PARA,0,.03)];n=max(1,round((b_-a)/4.75));w=(b_-a)/n
    for i in range(n):
        x=a+w*i;L+=[bx(x+.5,x+1.45,.9,.98,.26,2.3,DOOR),bx(x+.62,x+1.33,.98,1.02,.4,2.15,FRAME)];glaze(x+1.9,x+w-.5,.98,1.15,2.3,3,L)
        L+=[bx(x+1.9+j*(w-2.4)/9,x+1.93+j*(w-2.4)/9,1.05,1.08,1.15,2.3,WHITE) for j in range(1,9)]
def ribbon(L,a,b_,wall,para,n):
    L+=[bx(a,b_,VB,VF-.55,.26,2.79,wall),bx(a,b_,VF-.6,VF,.26,1.28,para,0,.03),bx(a,b_,VF-.5,VF-.12,2.42,2.79,WHITE)];glaze(a+.12,b_-.12,VF-.45,1.28,2.42,n,L)
A=[];shell(A);corridor(A,-h+.02,h-.02);A+=[bx(-h,-h+.35,.9,VF+.04,.0,2.8,WHITE)]
C=[];shell(C);t=CW/3
ribbon(C,-h+.02,-h+t,WALL,PARA,5);corridor(C,-h+t,-h+2*t);ribbon(C,-h+2*t,h-.02,WALL,PARA,5)
C+=[bx(x-.13,x+.13,.9,VF+.05,0,2.8,WHITE) for x in(-h+t,-h+2*t)]+[bx(-h,-h+.3,.9,VF+.06,0,2.8,WHITE)]
def end(m):
    L=[];shell(L);a,b_=sorted((m*-h,m*(-h+9.4)));k=1 if m>0 else -1
    L+=[bx(a+.02,b_-.02,VB,VF-.1,.0,2.8,WALL)]
    for i in range(3):x=a+.55+i*2.9;glaze(x,x+2.45,VF-.04,1.15,2.3,4,L);L+=[bx(x-.1,x+2.55,VF-.1,VF+.22,2.36,2.46,WHITE),bx(x-.05,x+2.5,VF-.1,VF+.12,1.02,1.12,WHITE)]
    L+=[bx(a+.7,a+1.5,VF-.1,VF+.38,.38,.92,GREY)]
    c,d=sorted((m*(-h+9.4),m*h));corridor(L,c+.02,d-.02);p=m*(-h+9.4);L+=[bx(p-.4,p+.4,VB,VF+.05,0,2.8,WHITE)];return L
EL,ER=end(1),end(-1)
AW=[bx(-h,h,VF-.05,VF+1.35,2.50,2.60,TILE,1,0,.30)]+[bx(-h+.6*i,-h+.6*i+.1,VF-.05,VF+1.35,2.59,2.66,TILE,1,0,.30) for i in range(24)]
LA=[]
for x,cl in((-5.2,(CA,CB,CC)),(-3.4,(CC,CA,CB)),(4.6,(CB,CC,CA))):
    LA.append(bx(x-.035,x+.035,VF-.2,VF+2.6,1.52,1.59,WOOD,2))
    for j,c in enumerate(cl):LA.append(bx(x-.03,x+.03,VF+.25+.75*j,VF+.85+.75*j,.72+.12*j,1.52,c,2))
for x in(-1.6,-.9,1.7,2.3):LA+=[bx(x-.2,x+.2,VF-.75,VF-.35,.26,.66,TILE,2),bx(x-.33,x+.33,VF-.88,VF-.22,.66,1.75,LEAF,2,.08)]
def mesh(name,L):
    bm=bmesh.new();bm.faces.layers.int.new('lay');bm.faces.layers.int.new('sym')
    for q in L:
        t=bmesh.new();bmesh.ops.create_cube(t,size=1,matrix=Matrix.Translation(q['c'])@(q['r'] if 'r' in q else Matrix.Rotation(q['rx'],4,'X'))@Matrix.Diagonal((*q['s'],1)))
        if q['b']:bmesh.ops.bevel(t,geom=t.edges[:],offset=q['b'],segments=1,affect='EDGES')
        a=t.faces.layers.int.new('lay');c=t.faces.layers.int.new('sym')
        for f in t.faces:f[a]=q['l'];f[c]=q['m']
        me=bpy.data.meshes.new('t');t.to_mesh(me);t.free();bm.from_mesh(me);bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
def sel(o):bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def unwrap(o,mg):
    sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=mg);bpy.ops.object.mode_set(mode='OBJECT')
SRC=[mesh('A',A+AW+LA),mesh('C',C+AW+LA),mesh('L',EL),mesh('R',ER)]
for q in SRC:unwrap(q,.004)
def dump(o,typ=None):
    me=o.data;me.calc_loop_triangles();uv=me.uv_layers[0].data;R=dict(p=[],n=[],u=[],f=[],t=[]);la=me.attributes.get('lay');sy=me.attributes.get('sym')
    for t in me.loop_triangles:
        for li in t.loops:
            v=me.vertices[me.loops[li].vertex_index].co;n=t.normal
            R['p']+=[round(v.x,3),round(v.z,3),round(-v.y,3)];R['n']+=[round(n.x,2),round(n.z,2),round(-n.y,2)];R['u']+=[round(uv[li].uv.x,4),round(uv[li].uv.y,4)]
            if typ is not None:R['f'].append(1 if sy.data[t.polygon_index].value==PANE else 0);R['t'].append(typ*10+la.data[t.polygon_index].value)
    if typ is None:R['f']=[0]*(len(R['p'])//3);R['t']=R['f']
    return R
ds=[dump(q,i) for i,q in enumerate(SRC)];G=dict(mod={k:sum((d[k] for d in ds),[]) for k in ds[0]},flats=[])
random.seed(142);full,apart=bmesh.new(),bmesh.new();N=0
for c,hh in enumerate(H):
    for r in range(hh):
        typ=2 if c==0 else 3 if c==7 else 0 if c==1 else 1
        aw=(c in(2,3) and r in(11,7,3)) or (c in(4,5) and r in(7,3));la=c in(1,2,3,5) and not aw and random.random()<.30
        wall=(ORANGE if (c==0 and r in(12,13)) or (c==7 and r in(4,5)) else PEACH) if typ>1 else (CREAM if (r+c)%4 else WHITE)
        para=ORANGE if r==11 and c in(1,2,3) else PEACH if r in(7,3) and 0<c<7 else WHITE
        cl=random.sample(CLOTH,3);mp={WALL:wall,PARA:para,DOOR:random.choice(DOORS),CA:cl[0],CB:cl[1],CC:cl[2]}
        t=bmesh.new();t.from_mesh(SRC[typ].data);L=t.faces.layers.int['lay'];Y=t.faces.layers.int['sym']
        bmesh.ops.delete(t,geom=[f for f in t.faces if (f[L]==1 and not aw) or (f[L]==2 and not la)],context='FACES')
        uvl=t.loops.layers.uv.active;tx,ty=N%10,N//10
        for f in t.faces:
            f.material_index=mp.get(f[Y],f[Y])
            for lp in f.loops:lp[uvl].uv=((lp[uvl].uv.x*.97+.015+tx)/10,(lp[uvl].uv.y*.97+.015+ty)/10)
        for bm_,off in((full,((U0+CW*(c+.5))*Q,0,(GF+r*FH)*Q)),(apart,((c-4)*7,(r-8)*7,3))):
            me=bpy.data.meshes.new('q');t.to_mesh(me);me.transform(Matrix.Translation(off));bm_.from_mesh(me);bpy.data.meshes.remove(me)
        t.free();G['flats'].append([c,r,typ,int(aw),int(la)]);N+=1
def link(bm,name):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
    for m in MATS:me.materials.append(m)
    return o
allm,aparto=link(full,'all'),link(apart,'apart')
for q in SRC:bpy.data.objects.remove(q)
def solid(L,name,extra=(),mg=.003):
    o=mesh(name,L);me=o.data
    for m in MATS:me.materials.append(m)
    for p,s in zip(me.polygons,me.attributes['sym'].data):p.material_index=s.value
    if extra:
        bpy.ops.object.select_all(action='DESELECT')
        for e in extra:e.select_set(True)
        o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
    unwrap(o,mg);return o
def tube(a,b_,r,m):   # square bar between two (u,v,z) points
    from mathutils import Vector
    A_,B_=[Vector((p[0]*Q,-p[1]*Q,p[2]*Q)) for p in(a,b_)];d=B_-A_;return dict(c=tuple((A_+B_)/2),s=(r*2*Q,r*2*Q,d.length),m=m,l=0,b=0,rx=0,r=d.to_track_quat('Z','Y').to_matrix().to_4x4())
# ---- base: void deck, lift towers, linkway, playground ----
B=[bx(U0,U1,VB,VF,GF-.35,GF,WHITE,0,.05),bx(U0-1,U1+1,VB-1,VF+1.2,0,.15,PATH)]
for i in range(25):
    u=U0+.5+(U1-U0-1)*i/24
    for v in(VF-.5,-3.4,VB+.5):B.append(bx(u-.3,u+.3,v-.4,v+.4,.1,GF-.3,WHITE if v>0 else CREAM))
B+=[bx(-47,-36,VB+1,-2,.1,GF-.3,PEACH),bx(-14,-3,VB+1,-3,.1,GF-.3,CREAM),bx(24,36,VB+1,-2,.1,GF-.3,PEACH),bx(48,56,VB+1,-4,.1,GF-.3,CREAM)]
for a in(-28,12,40):B+=[bx(a-.7,a+.7,.0,1.4,.75,.85,WHITE),bx(a-.12,a+.12,.58,.82,.1,.75,GREY)]+[bx(a+dx-.2,a+dx+.2,.7+dy-.2,.7+dy+.2,.1,.55,ORANGE) for dx,dy in((-1.1,0),(1.1,0),(0,1.1),(0,-1.1))]
for a,b_,top in((2.6,6.2,45.4),(39.4,43.6,35.2)):
    z=0;i=0
    while z<top-.1:
        q=min(2.8,top-z);B+=[bx(a,b_,-1.2,VF+1.5,z+.05,z+q,(LGREY,TCREAM,TCREAM)[i%3] if a<10 else (TCREAM,TCREAM,LGREY)[i%3]),bx(a+.05,b_-.05,-1.1,VF+1.45,z,z+.06,GREY)];z+=q;i+=1
    B+=[bx(a-.25,b_+.25,-1.4,VF+1.75,top,top+.35,WHITE)]
def way(pts,w=1.3):
    for (a,b_),(c,d) in zip(pts,pts[1:]):
        n=max(1,round(math.hypot(c-a,d-b_)/5))
        for i in range(n+1):
            x,y=a+(c-a)*i/n,b_+(d-b_)*i/n;B.append(bx(x-.09,x+.09,y-.09,y+.09,0,2.6,WHITE))
        q=tube((a,b_,2.7),(c,d,2.7),.07,WHITE);q['s']=(w*2*Q,.16*Q,q['s'][2]+w*Q);import mathutils
        ang=math.atan2(-(d-b_),c-a);q['c']=((a+c)/2*Q,-(b_+d)/2*Q,2.7*Q);q['s']=((math.hypot(c-a,d-b_)+w*1.6)*Q,w*2*Q,.16*Q);q['r']=Matrix.Rotation(ang,4,'Z');q['m']=WHITE;B.append(q)
way([(-30,4.5),(-26,15),(-26,62)])
px,py=-13.5,44   # playground: red pyramid climbing frame, slide, swings
ring=[(px+4.6*math.cos(i*math.pi/3),py+4.6*math.sin(i*math.pi/3)) for i in range(6)];apex=(px,py,7.4)
for i,(a,b_) in enumerate(ring):
    c,d=ring[(i+1)%6];B.append(tube((a,b_,0),apex,.11,RED))
    for f in(.25,.5,.75):B.append(tube((a+(px-a)*f,b_+(py-b_)*f,7.4*f),(c+(px-c)*f,d+(py-d)*f,7.4*f),.07 if f==.25 else .05,RED if f==.25 else ROPE))
B+=[tube((px,py,0),apex,.13,RED),bx(px-.9,px+.9,py-.9,py+.9,7.2,7.35,RED)]
B+=[bx(-22.5,-20.5,40,42,1.5,1.62,BLUE),tube((-20.5,41,1.55),(-17.6,41,.25),.32,YEL)]+[bx(u,u+.12,v,v+.12,0,2.9,YEL) for u in(-22.5,-20.6) for v in(40,41.9)]+[bx(-22.7,-20.3,39.8,42.2,2.9,3.05,RED)]
for u in(-8,-4.5):B+=[tube((u,49,0),(u,50.2,2.4),.07,BLUE),tube((u,51.4,0),(u,50.2,2.4),.07,BLUE)]
B+=[tube((-8,50.2,2.4),(-4.5,50.2,2.4),.07,BLUE)]+[bx(u,u+.5,50,50.4,.5,.58,YEL) for u in(-7.3,-5.8)]
for u,v in((-28,30),(-28,48),(8,46),(30,46)):B+=[bx(u-.8,u+.8,v-.25,v+.25,.42,.5,WOOD),bx(u-.7,u-.55,v-.2,v+.2,0,.42,GREY),bx(u+.55,u+.7,v-.2,v+.2,0,.42,GREY)]
rest=solid(B,'rest')
# ---- roof: one long slope, open lattice, sign, deep maroon terraces (lifts away) ----
def slopebox(u0,u1,v0,v1,dz0,dz1,m):
    q=bpy.data.meshes.new('s');t=bmesh.new();v=[t.verts.new((u*Q,-vv*Q,(roofz(u)+dz)*Q)) for u in(u0,u1) for vv in(v0,v1) for dz in(dz0,dz1)]
    for f in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(1,5,7,3),(0,2,6,4)):t.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(t,faces=t.faces);t.to_mesh(q);t.free();o=bpy.data.objects.new('s',q);sc.collection.objects.link(o)
    for mm in MATS:q.materials.append(mm)
    for p in q.polygons:p.material_index=m
    return o
def wall(u0,u1,v0,v1,z0,m,dz=-.2):  # from z0 up to the slope
    q=slopebox(u0,u1,v0,v1,-1,dz,m)
    for i,vv in enumerate(q.data.vertices):
        if i in(0,2,4,6):vv.co.z=z0*Q
    return q
T0=GF+17*FH;ls=U0+25.5
ex=[slopebox(U0-.3,U1+.5,VF-.55,VF+.12,-.95,.1,WHITE),slopebox(U0-.3,U1+.5,VB-.05,VB+.5,-.95,.1,WHITE),slopebox(ls,U1+.5,VB,VF,-.35,.05,WHITE),
    wall(ls,U0+2*CW,VB,VF,T0,WHITE)]
R=[bx(U0,ls,VF-.35,VF+.02,T0,T0+2.9,WHITE),bx(U0,ls,VB,VB+.3,T0,T0+2.9,WHITE),bx(U0,U0+.35,VB,VF,T0,T0+2.9,WHITE),bx(U0,ls,VB,VF,T0,T0+.25,LGREY),bx(-46,-37,-7.5,-1.5,T0+.25,T0+4.6,LGREY),bx(U0,ls,VF-.4,VF-.05,T0+5.6,T0+5.95,WHITE),bx(U0,ls,VB+.1,VB+.45,T0+5.6,T0+5.95,WHITE)]
for i in range(14):
    u=U0+.2+(ls-U0-.4)*i/13
    for v in(VF-.4,VB+.1):R.append(bx(u-.17,u+.17,v,v+.35,T0+2.8,roofz(u)-.6,WHITE))
    if i%3==0:R.append(bx(u-.12,u+.12,VB,VF,T0+5.6,T0+5.9,WHITE))
bay=CW/3
for c in range(2,8):
    zc=GF+H[c]*FH
    for j in range(3):
        a=U0+c*CW+j*bay;b_=a+bay;zr=roofz(b_)-.4
        ex.append(wall(a-.14,a+.14,VB,VF+.03,zc,WHITE));ex.append(wall(a+.1,b_-.1,-3.4,-3.1,zc,MAROON,-.3))
        R+=[bx(a+.14,b_-.14,-3.4,VF-.05,zc,zc+.12,CREAM),bx(a+.14,b_-.14,VF-.2,VF-.02,zc,zc+1.0,MAROON if (j+c)%2 else WHITE)];glaze(a+.8,b_-.8,-3.05,zc+.2,zc+2.3,3,R)
        z=zc+FH
        while z+1.6<zr:
            d=VF-1.5-(z-zc)*.25;R+=[bx(a+.14,b_-.14,-3.4,d,z-.15,z,CREAM),bx(a+.14,b_-.14,d-.16,d,z,z+.95,MAROON)]
            if z+2.5<zr:glaze(a+.8,b_-.8,-3.05,z+.15,z+2.2,3,R)
            z+=FH
        R+=[bx(a+.14,b_-.14,VF-2.0,VF-.1,zc+2.35,zc+2.45,TILE,0,0,.22)]
ex.append(wall(U1-.2,U1+.1,VB,VF+.03,GF+H[7]*FH,WHITE))
def text(s,size,loc,font):
    cu=bpy.data.curves.new('t','FONT');cu.body=s;cu.size=size;cu.extrude=.012;cu.align_x='CENTER';cu.align_y='CENTER';cu.resolution_u=2;cu.space_character=.92
    if font:cu.font=bpy.data.fonts.load(font)
    o=bpy.data.objects.new('t',cu);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(math.pi/2,0,0);bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));me.transform(o.matrix_world);bpy.data.objects.remove(o)
    xs=[v.co.x for v in me.vertices];cx=(max(xs)+min(xs))/2;k=(24.6*Q)/(max(xs)-min(xs))
    for v in me.vertices:v.co.x=cx+(v.co.x-cx)*k
    o=bpy.data.objects.new('t',me);sc.collection.objects.link(o);me.materials.clear()
    for mm in MATS:me.materials.append(mm)
    for p in me.polygons:p.material_index=SIGN
    return o
F=next(iter(glob.glob('/usr/share/fonts/truetype/liberation*/LiberationSerif-Bold.ttf')+glob.glob('/usr/share/fonts/truetype/dejavu/DejaVuSerifCondensed-Bold.ttf')),None)
ex.append(text('WELCOME TO POTONG PASIR',2.5*Q,((U0+ls)/2*Q,-(VF+.05)*Q,(T0+1.45)*Q),F))
roof=solid(R,'roof',ex)
G['rest'],G['roof']=dump(rest),dump(roof)
# ---- planting: kind 0 rain tree, 1 round tree, 2 palm, 3 shrub ----
TR=[(-83,30,.66,.3,0),(-70,12,.5,1.1,1),(-97,62,.72,2.2,0),(-46,24,.40,.6,1),(34,38,.60,2.4,0),(50,52,.52,4,1),(20,66,.46,.4,1),(76,26,.60,5.2,0),(90,-8,.6,3.1,0),(93,-46,.62,1.7,0),(-64,-8,.5,.2,1),(-80,-32,.6,1.9,0),(-108,30,.66,4.4,0),(-126,58,.7,.9,0),(66,40,.45,2.9,1),(120,20,.7,1.3,0),(124,-30,.7,3.3,0),(-60,64,.42,5,1),(4,62,.40,2,1),
 (-61,12,1.0,0,2),(-57.5,16,.86,1.2,2),(63,9,1.0,2.1,2),(66.5,14,.85,3.9,2),(70,7,.92,.7,2),(-36,63,.9,1.5,2),(40,62,.95,.2,2)]
random.seed(7)
for i in range(26):
    a=i/26*math.tau;TR.append((round(-13.5+12.6*math.cos(a),1),round(44+12.2*math.sin(a),1),round(.8+random.random()*.35,2),round(a,2),3)) if not(1.35<a<1.9 or 2.9<a<3.4) else None
for i in range(34):
    u=-52+i*3.3
    if min(abs(u-4.4),abs(u-41.5),abs(u+29))>4:TR.append((round(u,1),6.0+random.random()*.6,round(.7+random.random()*.4,2),round(random.random()*6,2),3))
G['trees']=TR
json.dump(G,open(OUT+'/geo.json','w'),separators=(',',':'));print({k:len(v.get('f',[])) for k,v in G.items() if isinstance(v,dict)},'flats',N,flush=True)
if SP==0:sys.exit()
# ---- ground, painted from the real path and road lines ----
bpy.ops.mesh.primitive_plane_add(size=64);gr=bpy.context.object
for m in MATS:gr.data.materials.append(m)
gr.data.polygons[0].material_index=GRASS;SITE=[]
def stroke(pts,w,m,z,closed=False):
    z+=.012*len(SITE)*.35
    if closed:pts=pts+[pts[0]]
    bm=bmesh.new()
    for (a,b_),(c,d) in zip(pts,pts[1:]):
        L=math.hypot(c-a,d-b_) or 1;nx,ny=-(d-b_)/L*w/2,(c-a)/L*w/2;bm.faces.new([bm.verts.new((x*Q,-y*Q,z*Q)) for x,y in((a+nx,b_+ny),(c+nx,d+ny),(c-nx,d-ny),(a-nx,b_-ny))])
    for a,b_ in pts:bm.faces.new([bm.verts.new(((a+w/2*math.cos(i*math.pi/6))*Q,-(b_+w/2*math.sin(i*math.pi/6))*Q,(z+.002)*Q)) for i in range(12)])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    for f in bm.faces:
        if f.normal.z<0:f.normal_flip()
        f.material_index=m
    SITE.append(link(bm,'st'))
R1=[(-165,95),(-153,91),(-148,87),(-114,77),(-100,76),(-41,74),(12,75),(25,76),(38,81),(57,93)]
R2=[(110,-170),(110,-28),(110,-9),(107,9),(103,20),(94,37),(57,93),(49,105),(45,117),(42,127),(41,147),(41,175)]
R3=[(102,-170),(102,-85),(102,-13),(100,3),(96,16),(90,29),(44,94),(36,115),(32,138),(31,155),(35,175)]
CP=[(47,-44),(61,-44),(62,-29),(59,-25),(-45,-25),(-44,-40),(-39,-44)]
for r,w in((R1,6),(R2,7.5),(R3,7.5)):stroke(r,w+2.4,PATH,.02);stroke(r,w,ROAD,.05)
stroke(CP,13,ROAD,.03,True);stroke([(62,-117),(62,-44)],7,ROAD,.03);stroke([(62,-85),(111,-85)],7,ROAD,.03)
for p in([(-23,34),(-13,33),(-9,34),(-6,37),(-3,40),(7,43),(48,44),(52,46),(54,50),(54,54),(45,64),(40,66),(35,66),(20,64)],[(-3,40),(-3,44),(-4,48),(7,48),(13,51),(17,55),(19,61),(20,69)],[(-4,48),(-7,51),(-10,54),(-24,54)],[(-21,70),(-26,62),(-26,15),(-30,2)],[(-138,79),(-122,73),(-105,70),(-42,70),(20,69),(39,74)],[(-107,61),(-107,13),(-89,7),(-75,-20)],[(122,-65),(121,-2),(117,19),(112,29),(82,74),(77,91)],[(59,0),(85,6),(85,-6)],[(54,54),(60,57)]):stroke(p,2.4,PATH,.06)
def disc(u,v,ru,rv,m,z):
    bm=bmesh.new();f=bm.faces.new([bm.verts.new(((u+ru*math.cos(i*math.tau/48))*Q,-(v+rv*math.sin(i*math.tau/48))*Q,z*Q)) for i in range(48)]);bm.normal_update()
    if f.normal.z<0:f.normal_flip()
    f.material_index=m;SITE.append(link(bm,'d'))
disc(-13.5,44,11.4,11,RUB,.19);disc(-13.5,44,6.4,6.4,RUB2,.21);disc(-6.3,50.2,3.4,2.6,BLUE,.23)
bpy.ops.object.select_all(action='DESELECT')
for e in SITE:e.select_set(True)
gr.select_set(True);bpy.context.view_layer.objects.active=gr;bpy.ops.object.join()
uv=gr.data.uv_layers.active.data
for p in gr.data.polygons:
    for li in p.loop_indices:
        co=gr.data.vertices[gr.data.loops[li].vertex_index].co;uv[li].uv=(co.x/64+.5,co.y/64+.5)
# simple tree stand-ins and neighbours, only to cast shadows on the ground
PX=[]
for u,v,s,_,k in TR:
    if k==3:continue
    for i in range({0:9,1:5,2:7}[k]):
        a=i*2.4;d=math.sqrt((i+.4)/9)*(12 if k==0 else 5)*s/.6*.6;zc={0:15.5,1:11,2:11}[k]*s*(1.05 if k<2 else 1);rr={0:4.6,1:3.6,2:1.5}[k]*s
        if k==2:d=2.4*s;a=i/7*math.tau
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rr*Q,location=((u+d*math.cos(a))*Q,-(v+d*math.sin(a))*Q,zc*Q));q=bpy.context.object;q.scale=(1,1,.5);PX.append(q)
    PX.append(mesh('tr',[bx(u-.3*s,u+.3*s,v-.3*s,v+.3*s,0,12*s,CAN)]))
for u0,u1,v0,v1,z in((-40,55,-71.6,-57.3,46),(67,84,-71,3,13),(-74,-60,-67,-28,48),(-98,-87,-22,6,48),(128,145,-16,54,13)):PX.append(mesh('nb',[bx(u0,u1,v0,v1,0,z,WHITE)]))
for q in PX:q.data.materials.append(MATS[CAN])
def bake(o,k,name,hide=()):
    for q in bpy.data.objects:q.hide_render=q in hide
    im=bpy.data.images.new(name,k,k)
    for m in MATS:
        n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n
    sel(o);t=time.time();bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT','COLOR'},margin=3);im.filepath_raw=f'{OUT}/{name}.png';im.file_format='PNG';im.save();print(name,round(time.time()-t),'s',flush=True)
lowres=K<2000
import mathutils
cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=64;cd.clip_end=500;co=bpy.data.objects.new('c',cd);sc.collection.objects.link(co);co.location=(0,0,200);sc.camera=co
for q in bpy.data.objects:
    q.hide_render=q is aparto
    if q.type=='MESH':q.visible_camera=q is gr
sc.render.resolution_x=sc.render.resolution_y=2048;sc.render.filepath=OUT+'/ground.png';sc.render.image_settings.file_format='PNG';sc.cycles.samples=max(24,SP);t=time.time();bpy.ops.render.render(write_still=True);print('ground',round(time.time()-t),'s',flush=True);sc.cycles.samples=SP
bake(roof,1024 if lowres else 2048,'roof',[aparto]+PX);bake(rest,1024 if lowres else 2048,'rest',[aparto])
bake(aparto,1024 if lowres else 1600,'apart',[allm,roof,rest,gr]+PX);bake(allm,K,'flats',[aparto]+PX)
