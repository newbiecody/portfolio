# Rochor Centre, Blocks 1-4 Rochor Road (1977, repainted 1994, demolished 2018-19). Podium and slabs: OpenStreetMap as mapped in June 2016. Storeys 5-16 are flats over a 3-storey podium. Colours from photos.
Q=.125
exec(open('kit.py').read())
FH,PZ=2.8,12.0;Z0=PZ+3.5;D=14.0;NF=11
S=lambda e,s:(round(-(e-131),1),round(-(s-58),1))    # seen from Rochor Canal, looking south
hue=dict(y=[(.78,.40,.02),(.86,.52,.05),(.88,.66,.20),(.88,.78,.48)],r=[(.36,.015,.035),(.58,.03,.075),(.76,.22,.30),(.84,.52,.56)],b=[(.015,.09,.24),(.02,.20,.42),(.10,.40,.62),(.45,.67,.78)],g=[(.01,.20,.07),(.03,.36,.12),(.18,.54,.26),(.52,.74,.52)])
M={k:[mat(k+str(i),c,.88) for i,c in enumerate(v)] for k,v in hue.items()}
def slab(e0,s0,de,ds,n,L):   # -> n pieces along the slab, front turned to the viewer
    u,v=S(e0,s0);du,dv=-de,-ds;l=math.hypot(du,dv);du/=l;dv/=l
    if du<0:du,dv=-du,-dv
    ph=math.atan2(-dv,du);return[(u+du*L*(i-(n-1)/2),v+dv*L*(i-(n-1)/2),ph) for i in range(n)]
SEC=[('y',*c,0) for c in slab(167.5,26.25,69,-8.5,2,34.8)]+[('r',*c,1) for c in slab(79.25,45,42,57,2,35.4)]+[('b',*c,1) for c in slab(171.75,67,69.5,-9,2,35.2)]+[('g',*c,2) for c in slab(153,104,60,-7,2,29.4)]+[('g',*c,3) for c in slab(114.5,93.5,18,24,1,26)]
LEN=[34.8,35.4,29.4,26.0]
def flat(L_,win):  # corridor side or window side to the viewer; the other one behind
    h=L_/2;n=round(L_/5.85);w=L_/n;L=[rb(0,0,L_-.04,D-2.6,.0,2.8,WALL),rb(0,0,L_-.02,D-.3,0,.24,WHITE)]
    def windows(E):
        for i in range(n):
            x=-h+w*i
            E+=[rb(x+w*.36,D/2-1.0,w*.66,1.7,0,2.8,WALL),rb(x+w*.86,D/2-.35,w*.26,.22,.22,1.15,W2),rb(x+.16,D/2-.45,.34,.95,0,2.8,WHITE),rb(x+w*.71,D/2-.45,.30,.95,0,2.8,WHITE)]
            glaze(x+w*.10,x+w*.40,D/2-.12,1.0,2.25,2,E);glaze(x+w*.44,x+w*.66,D/2-.12,1.0,2.25,2,E)
            E+=[rb(x+w*.38,D/2+.1,w*.60,.5,2.34,2.46,WHITE),rb(x+w*.55,D/2+.12,.8,.42,.25,.8,GREY,0,2)]
    def corr(E):
        E+=[rb(0,D/2-.24,L_,.2,.22,1.28,PARA),rb(0,D/2-.24,L_,.2,2.5,2.8,WHITE)]
        for i in range(n):
            x=-h+w*i;E+=[rb(x+.15,D/2-.75,.3,1.3,0,2.8,WHITE),rb(x+1.2,D/2-1.27,.95,.06,.24,2.25,DOOR)];glaze(x+2.2,x+w-.5,D/2-1.24,1.1,2.25,3,E)
    a,b_=[],[];(windows if win else corr)(a);(corr if win else windows)(b_);L+=a+turn(b_,phi=math.pi)
    for s in(-1,1):   # gable: pale panels in a coloured frame
        for y,wd in((-3.5,5.4),(3.3,5.8)):L.append(rb(s*(h-.02),y,.16,wd,.42,2.62,W2))
        L.append(rb(s*(h-.02),0,.12,D-.6,0,2.8,WALL))
    for x in(-h*.5,h*.3):
        for j,c in enumerate((CA,CB,CC)):L.append(rb(x,D/2+.6+.7*j,.06,.6,.7,1.45,c,0,2))
        L.append(rb(x,D/2+1.2,.07,2.6,1.45,1.52,WOOD,0,2))
    return L
MODS=[flat(LEN[0],0),flat(LEN[1],1),flat(LEN[2],1),flat(LEN[3],1)];MODS+=[flat(LEN[1]-.2,1)];FL=[];random.seed(1977)
def shades(k,r,c):
    q=3-min(3,int((r+.5)/12*4+((r*7+c*3)%5-2)*.12));q=max(0,min(3,q));m=M[k];return{WALL:m[q],PARA:m[max(0,q-1)] if (r+c)%3 else m[q],W2:m[min(3,q+1)] if q<2 else WHITE}
for c,(k,u,v,ph,t) in enumerate(SEC):
    for r in range(NF):
        cl=random.sample(CLOTH,3);FL.append(dict(u=u,v=v,z=Z0+r*FH,phi=ph,t=t,mp={**shades(k,r,c),DOOR:random.choice(DOORS),CA:cl[0],CB:cl[1],CC:cl[2]},la=random.random()<.35,lit=(c,r) in((0,7),(2,4),(3,8),(1,3))))
allm,aparto=pieces(MODS,FL)
# ---- standing: podium of shops, garden deck with red shelters, stair towers ----
PD=[S(*p) for p in[(172.9,-4.5),(130,.8),(59.6,9.5),(46.6,16.8),(120.3,119.2),(184.1,113.6),(186.4,111.9),(184.1,78.6),(187.5,74.6),(210,72.8),(209.4,61.9),(217.2,61),(217,48),(207.6,41.7),(205,10.7),(176.5,14.2)]]
cx,cy=sum(p[0] for p in PD)/len(PD),sum(p[1] for p in PD)/len(PD);inn=lambda k:[(cx+(u-cx)*k,cy+(v-cy)*k) for u,v in PD]
B=[ext(inn(.965),0,PZ-.4,DARK)]
for i in range(3):z=4*i;B+=[ext(PD,z+3.55,z+3.75,WHITE),ext(PD,z+2.75,z+3.05,LGREY)]
# parapet bands, coloured along the street like the photos
def fascia(z0,z1,cols,seg=11):
    for (a,b_),(c,d) in zip(PD,PD[1:]+PD[:1]):
        L=math.hypot(c-a,d-b_);n=max(1,round(L/seg));an=math.atan2(-(d-b_),c-a)
        for i in range(n):
            f=(i+.5)/n;u,v=a+(c-a)*f,b_+(d-b_)*f;e=131-u;k=cols[(i//2)%len(cols)] if cols else (M['r'] if e<100 else M['y'])[1 if z0<9 else 2]
            B.append(rb(u,v,L/n+.02,.35,z0,z1,k,an))
fascia(3.75,4.85,None);fascia(7.75,8.85,[WHITE]);fascia(8.0,8.35,None);fascia(11.75,13.0,[WHITE])
for (a,b_),(c,d) in zip(PD,PD[1:]+PD[:1]):
    L=math.hypot(c-a,d-b_)
    for i in range(int(L/6)+1):
        f=i*6/L;B.append(rb(a+(c-a)*f,b_+(d-b_)*f,.6,.6,0,PZ,WHITE,math.atan2(-(d-b_),c-a)))
B+=[ext(inn(.98),PZ-.3,PZ,PAVE)]
SIGNC=[RED,YEL,BLUE,GREY,M['g'][1],MAROON,ORANGE]
random.seed(3)
for (a,b_),(c,d) in zip(PD[:4],PD[1:5]):
    L=math.hypot(c-a,d-b_);an=math.atan2(-(d-b_),c-a)
    for i in range(int(L/6)):
        f=(i+.5)*6/L;sx=random.choice((1,1,.7));B.append(rb(a+(c-a)*f,b_+(d-b_)*f,5*sx,.3,2.7,3.6,random.choice(SIGNC),an))
for k,u,v,ph,t in SEC:   # open 4th storey under each slab
    h=LEN[t]/2;E=[rb(0,0,2*h,D,Z0-.5,Z0-.02,WHITE),rb(-h*.45,0,7,D-6,PZ,Z0-.4,M[k][2]),rb(h*.5,-1,5,D-8,PZ,Z0-.4,CREAM)]+[rb(-h+1+(2*h-2)*i/6,y,.7,.8,PZ,Z0-.4,WHITE) for i in range(7) for y in(-D/2+.6,D/2-.6)];B+=turn(E,u,v,0,ph)
def tower(u,v,ph,k,off):B.extend(turn([rb(0,0,5.6,6.4,PZ,Z0+12*FH+3.4,M[k][0]),rb(0,3.25,1.4,.12,PZ+1,Z0+12*FH+2,WHITE),rb(0,0,6.2,7,Z0+12*FH+3.4,Z0+12*FH+3.9,M[k][0])],*(off),0,ph))
for k,i in(('y',0),('r',2),('b',4),('g',6)):
    a,b_=SEC[i],SEC[i+1];tower(0,0,a[3],k,((a[1]+b_[1])/2-math.sin(a[3])*4.6,(a[2]+b_[2])/2-math.cos(a[3])*4.6))
def shelter(u,v,w,d,ph=0,h=3.0):   # red pitched shelters on the deck
    E=[rb(x*(w/2-.3),y*(d/2-.3),.25,.25,PZ,PZ+h,MAROON) for x in(-1,0,1) for y in(-1,1)]
    for s in(-1,1):q=rb(0,s*d*.27,w+1,d*.62,PZ+h+.35,PZ+h+.5,MROOF,0);q['r']=Matrix.Rotation(s*.42,4,'X');E.append(q)
    B.extend(turn(E,u,v,0,ph))
for e,s,w,d in((108,16,14,5),(122,30,5,16),(121,52,14,6),(112,48,6,6),(196,48,10,6),(116,70,6,12)):shelter(*S(e,s),w,d)
gu,gv=S(98,4.6);ga=math.atan2(-(PD[2][1]-PD[1][1]),PD[2][0]-PD[1][0])   # the white frame gateway
E=[]
for x in(-7,-3.5,0,3.5,7):
    for y in(-2.5,2.5):E.append(rb(x,y+3,.55,.55,0,9.5+(3.5-abs(x)*.5),WHITE))
for y in(.5,5.5):
    for s in(-1,1):
        for f in(0,1.6):E.append(tube((0,y,13.6-f*2),(s*8.6,y,9.2-f*2),.28,WHITE))
    E+=[tube((-8,y,z),(8,y,z),.22,WHITE) for z in(4.6,6.3,8.2)]
for x in(-7,-3.5,0,3.5,7):E.append(tube((x,.5,13.5-abs(x)*.5),(x,5.5,13.5-abs(x)*.5),.2,WHITE))
B+=turn(E,gu,gv,0,ga)
rest=solid(B,'rest')
# ---- 16th storey, eaves and tanks (lift away) ----
R=[];ex=[]
Zr=Z0+NF*FH
for c,(k,u,v,ph,t) in enumerate(SEC):
    h=LEN[t]/2;mm=shades(k,11,c);E=[]
    for q in MODS[t]:
        if q['l']==0:E.append({**q,'m':{**mm,DOOR:DOORS[0]}.get(q['m'],q['m'])})
    E+=[rb(0,0,2*h+.4,D+1.6,2.8,3.35,M[k][0]),rb(0,0,2*h,D-1,3.35,3.9,LGREY),rb(h*.3,0,7,6,3.9,6.6,M[k][1]),rb(h*.3,0,7.6,6.6,6.6,6.9,M[k][0]),rb(-h*.5,1,3,3,3.9,5.6,LGREY)]
    R+=turn(E,u,v,Zr,ph)
k,u,v,ph,t=min((c for c in SEC if c[0]=='r'),key=lambda c:-c[2]);h=LEN[t]/2
for s in(-1,1):
    gu_,gv_=u+s*math.cos(ph)*(h+.12),v-s*math.sin(ph)*(h+.12)
    ex.append(text('Rochor Centre',2.1,gu_,gv_,Zr+1.4,ph+s*math.pi/2,WHITE,11.4,'Serif-BoldItalic',.12))
roof=solid(R,'roof',ex)
# ---- canal, roads, planting ----
P=lambda L:[S(*p) for p in L]
poly(P([(-150,-20),(40,8),(330,10),(420,330),(-60,330),(-240,120)]),PAVE,.01)
CN=[(-318,-183),(-135,-104),(-93,-93),(-63,-82),(20,-22),(52,-15),(95,-25),(126,-37),(214,-75),(244,-95),(439,-284)]
stroke(P(CN),17,PATH,.02);stroke(P(CN),13,WATER,.05)
road(P([(-247,-144),(-189,-112),(-79,-64),(7,-4),(40,-2),(78,-10),(131,-14),(187,-11),(261,41),(371,115)]),13);road(P([(446,-265),(310,-125),(262,-88),(190,-62),(131,-40),(60,-44),(57,-71)]),11)
road(P([(-194,235),(-19,28),(7,-4),(36,-39),(139,-201),(248,-372)]),17);road(P([(7,-4),(35,36),(101,124),(155,167),(242,246)]),17);road(P([(354,-65),(155,167),(-24,383)]),10)
TR=[];random.seed(4)
def tr(e,s,z,k):u,v=S(e,s);TR.append((u,v,z,round(random.random()*6,2),k))
def along(L,oe,os,step,z,k):
    for (a,b_),(c,d) in zip(L,L[1:]):
        n=math.hypot(c-a,d-b_)
        for i in range(int(n/step+.5)):f=(i+.5)*step/n;tr(a+(c-a)*f+oe,b_+(d-b_)*f+os,z*(.85+random.random()*.3),k)
along(CN[3:9],4,11,17,.42,1);along(CN[2:9],-6,-13,21,.52,0);along([(190,2),(261,52),(330,96)],0,-14,17,.5,0);along([(222,30),(214,110)],0,0,15,.5,1);along([(30,48),(98,140)],0,0,19,.42,1)
for e,s in((62,2),(74,.5),(150,-7),(165,-8.5),(182,0)):tr(e,s,.8,2)
G['trees']=TR
def nb(fl,k,p):return[fl,k,[c for q in p for c in S(*q)]]
G['nb']=[nb(6,4,[(-69,50),(-130,1),(-81,-58),(-20,-8)]),nb(24,0,[(22,168),(48,180),(86,229),(60,260),(-7,206)]),nb(21,0,[(8,191),(72,242),(63,254),(-1,202)]),nb(24,0,[(-14,214),(-64,275),(4,330),(54,269)]),nb(9,0,[(48,132),(74,109),(128,170),(105,207)]),nb(20,4,[(-62,101),(-38,107),(13,136),(-27,192),(-98,146)]),nb(12,4,[(-146,19),(-94,59),(-103,86),(-95,93),(-135,142),(-163,121)]),nb(14,4,[(18,33),(59,90),(28,125),(-38,78)]),
 nb(15,4,[(65,423),(-9,380),(53,307),(113,357)]),nb(12,4,[(-110,165),(-92,180),(-150,249),(-168,234)]),nb(18,4,[(-180,246),(-114,300),(-147,331),(-201,272)]),nb(18,0,[(-168,305),(-143,276),(-121,294),(-145,323)]),
 nb(3,3,[(130,206),(146,187),(212,248),(199,275)]),nb(3,3,[(125,263),(149,292),(111,335),(84,311)]),nb(4,3,[(214,192),(246,194),(237,220)]),nb(3,3,[(157,314),(186,290),(180,298),(168,320)]),
 nb(30,4,[(300,330),(345,320),(355,360),(310,372)]),nb(38,4,[(240,400),(280,395),(285,430),(245,436)]),nb(26,4,[(380,200),(420,195),(425,240),(385,246)]),nb(22,0,[(-260,40),(-190,30),(-186,46),(-256,57)])]
G['core']=[[u*Q,(Z0+NF*FH/2)*Q,v*Q,(LEN[t]-2)*Q,(NF*FH-1.5)*Q,5*Q,ph] for k,u,v,ph,t in SEC]
G['meta']=dict(id='rochor',push=1.1,spread=0,idle=6.5,q=Q,fh=FH*Q,w=35*Q,wide=21.5,zf=round(20*Q,2),top=[[-86*Q,52*Q],[86*Q,52*Q]],view=[[-14.5,7.2,35.5,.1,3.7,0],[-6,6.6,36.5,.2,4.3,0],None,[12,8.6,36.5,.2,3.7,0]],city=1)
finish(allm,aparto,rest,roof)
