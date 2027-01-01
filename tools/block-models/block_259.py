# Block 259, Ang Mo Kio Ave 2 (1981). Footprint: Flatlas / data.gov.sg. 25 storeys, 4 round flats a floor. Facade from photos.
Q=.16
exec(open('kit.py').read())
FH,GF,NF=2.8,4.0,24;TOP=GF+NF*FH
a0=math.radians(96);Z,X=(math.cos(a0),math.sin(a0)),(math.sin(a0),-math.cos(a0))
S=lambda e,s:(round(e*X[0]+s*X[1],1),round(e*Z[0]+s*Z[1],1))
LOBES=[S(-5.5,-10.3),S(10.4,-4.85),S(5.35,10.15),S(-10.5,4.7)];RL=6.45
def lobe(m):   # m=1 or -1 mirrors the plan
    A=lambda a,b_:(min(m*a,m*b_),max(m*a,m*b_));L=[arc(0,RL-.02,-180,180,0,.22,WALL,40)]
    L+=[arc(0,4.7,-180,180,.22,2.79,SHADE,28)]
    lo_,hi=A(-38,84)                                   # shaded balcony, split by slanted fins
    L+=[arc(RL-.16,RL,lo_,hi,.0,1.42,WALL),arc(RL-.16,RL,lo_,hi,2.52,2.80,WALL),arc(4.7,RL-.05,lo_,hi,2.62,2.79,WALL)]
    n=15
    for i in range(n+1):
        a=math.radians(lo_+(hi-lo_)*i/n);r=RL-.62;L.append(rb(r*math.sin(a),r*math.cos(a),.13,1.15,1.40,2.54,WALL,a+m*.42))
    for i in range(8):
        a=math.radians(lo_+(hi-lo_)*(i+.5)/8);L+=[rb(4.72*math.sin(a),4.72*math.cos(a),1.35,.10,.9,2.4,PANE,a)]
    for p,q in((-122,-100),(-82,-52),(98,126)):          # window strips in the solid wall
        b_,c=A(p,q);L+=[arc(RL-.16,RL,b_,c,0,1.02,WALL),arc(RL-.16,RL,b_,c,2.38,2.80,WALL),arc(RL-.22,RL-.12,b_,c,1.02,2.38,PANE)]
        k=max(2,round((c-b_)/6.5))
        for i in range(k+1):
            a=math.radians(b_+(c-b_)*i/k);r=RL-.10;L.append(rb(r*math.sin(a),r*math.cos(a),.09,.12,1.02,2.38,WHITE,a))
        L.append(arc(RL-.10,RL-.02,b_,c,1.92,1.98,WHITE))
    for p,q in((-180,-122),(-100,-82),(-52,-38),(84,98),(126,180)):b_,c=A(p,q);L.append(arc(RL-.16,RL,b_,c,0,2.80,WALL))
    for a in(-91,91):r=RL+.28;t=math.radians(m*a);L.append(rb(r*math.sin(t),r*math.cos(t),.85,.42,.5,1.05,GREY,t,2))
    for a in(-20,18,52):t=math.radians(m*a);L.append(rb(5.35*math.sin(t),5.35*math.cos(t),.6,.6,.22,1.95,LEAF,t,2,.1))
    return L
def ring(k):
    L=[arc(0,5.1,-180,180,0,1.7,WALL,36)]
    if k==1:L=[arc(0,4.6,-180,180,0,1.7,SHADE,30),arc(4.95,5.1,-180,180,0,.45,WALL,36),arc(4.95,5.1,-180,180,1.35,1.7,WALL,36)]+[rb(5*math.sin(a),5*math.cos(a),.35,.2,.4,1.4,WALL,a) for a in(i*math.tau/18 for i in range(18))]
    return L
MODS=[lobe(1),lobe(-1),ring(0),ring(1)];FL=[];random.seed(259)
for i,(u,v) in enumerate(LOBES):
    for r in range(NF):
        FL.append(dict(u=u,v=v,z=GF+r*FH,phi=math.atan2(u,v),t=(i+1)%2,mp={WALL:BEIGE},la=random.random()<.45,lit=(i,r) in((3,18),(2,14),(3,9),(2,5))))
for k in range(3):FL.append(dict(u=0,v=0,z=TOP+3.4+1.7*k,phi=0,t=3 if k==1 else 2,mp={WALL:BEIGE}))
allm,aparto=pieces(MODS,FL)
# ---- what stays standing: lift core, void deck, mound ----
ca=math.radians(19)-a0+math.pi/2;B=[rb(0,0,8.6,7.4,0,TOP+2.6,SHADE,ca)]
for r in range(NF+2):z=GF+r*FH;B+=[rb(0,0,10.4,9.0,z-.18,z+.95,LGREY,ca)]
for i in range(-1,2):B+=[rb(i*2.6*math.cos(-ca),i*2.6*math.sin(-ca),.35,9.1,GF,TOP+2.6,BEIGE,ca)]
B+=[arc(0,21,-180,180,0,.55,PATH,48),arc(0,20,-180,180,.5,.7,LGREY,48)]
for u,v in LOBES:
    B+=[arc(0,6.3,-180,180,GF-.45,GF-.02,BEIGE,36,u,v)]
    for i in range(9):a=i*math.tau/9;B.append(rb(u+5.5*math.sin(a),v+5.5*math.cos(a),.75,.75,.6,GF-.4,BEIGE,a))
    B.append(arc(0,2.6,-180,180,.6,GF-.4,SHADE,20,u,v))
B+=[rb(0,24,3,18,2.7,2.9,WHITE)]+[rb(x,y,.2,.2,0,2.7,WHITE) for x in(-1.3,1.3) for y in(16.5,20,24,28,32)]
sg=[]   # the town sign on its hedge bank, facing the junction
for i in range(26):
    a=math.radians(-62+i*4.6);B.append(rb(6+17*math.sin(a),42+17*math.cos(a),1.7,2.0,0,1.15,LEAF,a,0,.25))
sg.append(text('ANG MO KIO',3.6,6,55,2.35,0,GOLD,17,'Sans-Bold',.18))
B.append(rb(6,54.7,18,.5,0,.7,GREY))
rest=solid(B,'rest',sg)
# ---- crown: plain rounded parapets and the tank's base (lifts away) ----
R=[]
for u,v in LOBES:
    R+=[arc(0,RL,-180,180,TOP,TOP+2.3,BEIGE,44,u,v),arc(0,RL-.35,-180,180,TOP+2.3,TOP+2.75,BEIGE,44,u,v),arc(RL-1.0,RL-.35,-180,180,TOP+2.75,TOP+2.95,LGREY,44,u,v)]
R+=[arc(0,4.4,-180,180,TOP+2.4,TOP+3.4,SHADE,30),arc(0,5.3,-180,180,TOP+8.5,TOP+8.75,BEIGE,36)]
roof=solid(R,'roof')
# ---- roads, park, river, planting ----
P=lambda L:[S(*p) for p in L]
poly(P([(-300,182),(-130,166),(-57,182),(60,234),(117,270),(300,345),(300,365),(110,285),(55,248),(-60,196),(-130,180),(-300,196)]),WATER)
road(P([(-250,70),(-146,79),(-65,86),(11,96),(51,101),(85,106),(168,131),(300,172)]),15)
road(P([(38,-118),(10,-83),(-36,-30),(-50,-5),(-57,20),(-62,62),(-66,82)]),13);road(P([(38,-118),(66,-162),(100,-225),(129,-279)]),13)
road(P([(9,-47),(24,-37),(38,-39),(55,-37),(49,-98),(38,-118)]),6);road(P([(105,-119),(112,-48)]),6);road(P([(33,-120),(66,-160),(112,-137),(164,-132)]),7)
for p in([(-19,2),(-31,4),(-42,1),(-48,25),(-51,49),(-48,66)],[(-22,16),(-29,22),(-28,29),(4,73),(5,88)],[(24,-24),(24,-11),(-11,-21),(-21,9),(11,19),(24,-11)],[(28,-24),(39,-31),(202,16)],[(-345,140),(-324,108),(-7,120),(56,131),(102,145),(179,165),(300,205)],[(0,120),(8,141),(29,150),(44,188)],[(-30,29),(-20,48),(6,73)]):stroke(P(p),2.6,PATH,.05)
TR=[];random.seed(3)
def tr(e,s,z,k):u,v=S(e,s);TR.append((u,v,z,round(random.random()*6,2),k))
for e,s,z,k in((-44,46,.5,1),(-36,70,.5,0),(-62,-14,.6,0),(-74,30,.62,0),(-78,66,.6,0),(-100,50,.66,0),(-120,20,.7,0),(-96,-10,.66,0),(34,66,.56,0),(58,78,.6,0),(84,86,.6,0),(40,34,.5,1),(52,44,.55,1),(30,-60,.5,1),(-30,-60,.62,0),(-60,-50,.62,0),(-86,-60,.6,0),(118,96,.6,0),(150,108,.6,0),(24,44,.42,1),(-46,26,.45,1),(70,20,.6,0),(96,40,.6,0),(120,30,.6,0),(-140,60,.62,0),(-150,-20,.66,0),(-170,30,.66,0)):tr(e,s,z,k)
for i in range(9):tr(-120+i*33,128+i*4+random.random()*14,.55+random.random()*.15,0)
for i in range(7):tr(-100+i*40,152+i*9,.5+random.random()*.12,1)
for e,s in((-26,34),(-31,27),(33,20),(35,12),(16,62)):tr(e,s,.9,2)
for i in range(30):
    a=i/30*math.tau
    if not(-.35<math.sin(a)<.35 and math.cos(a)>0):TR.append((round(22.5*math.sin(a),1),round(22.5*math.cos(a),1),round(.8+random.random()*.4,2),round(a,2),3))
for i in range(12):TR.append((round(-9+i*2.7,1),round(56.6+random.random(),1),round(.6+random.random()*.3,2),i*1.1,3))
TR=[t for t in TR if t[4]==3 or not(t[1]>70 and abs(t[0]+t[1]*.4)<40)]
G['trees']=TR
def nb(fl,k,p):return[fl,k,[c for q in p for c in S(*q)]]
row=lambda x0,x1,y0,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
G['nb']=[nb(27,0,[(247,-32),(244,-45),(258,-56),(268,-42),(294,-28),(290,-16)]),nb(30,0,[(250,-81),(281,-86),(299,-77),(277,-65),(265,-59)]),nb(30,0,[(211,96),(226,72),(284,88),(284,120)]),nb(30,0,[(270,38),(279,17),(318,20),(320,39)]),
 nb(25,0,[(121,-39),(167,-51),(170,-30),(131,-18)]),nb(25,0,[(172,-69),(214,-80),(219,-58),(180,-49)]),nb(4,2,[(206,49),(230,-21),(267,-8),(244,61)]),nb(12,0,[(297,-252),(388,-222),(371,-205),(300,-234)]),nb(15,0,[(311,-205),(393,-171),(386,-157),(304,-189)]),
 nb(2,2,[(-218,-178),(-79,-195),(-77,-169),(-215,-153)]),nb(2,2,[(-77,-196),(12,-205),(14,-183),(-74,-170)]),nb(2,2,[(-165,-228),(-62,-241),(-58,-215),(-161,-203)]),nb(2,2,[(-98,-267),(-25,-273),(-30,-248),(-95,-241)]),nb(2,2,[(-14,-220),(-16,-245),(26,-252),(28,-228)]),
 nb(2,2,[(75,-127),(99,-131),(101,-42),(83,-40)]),nb(2,2,[(115,-106),(158,-102),(158,-124),(117,-125)]),nb(2,2,[(90,-158),(158,-142),(162,-164),(92,-180)]),nb(2,2,[(143,-187),(212,-182),(210,-162),(141,-165)]),nb(2,2,[(121,-230),(161,-228),(159,-206),(121,-212)]),
 nb(12,0,[(-88,238),(-80,215),(-40,231),(-56,256)]),nb(14,0,[(2,282),(10,253),(24,259),(10,286)])]
G['core']=[[*[c*Q for c in(u,GF+NF*FH/2,v)],7*Q,(NF*FH-2)*Q,7*Q,math.atan2(u,v)] for u,v in LOBES]
G['meta']=dict(id='259',push=1.24,spread=1.3,idle=11.5,q=Q,fh=FH*Q,w=2*RL*Q,wide=17,zf=round(17*Q,2),top=[[-19*Q,TOP*Q],[-5*Q,TOP*Q],[-4.9*Q,(TOP+8)*Q],[4.9*Q,(TOP+8)*Q],[5*Q,TOP*Q],[19*Q,TOP*Q]],view=[[-12.4,3.0,30.2,.1,6.0,0],[-4.6,3.6,33,.2,6.3,0],None,[10.5,4.6,32,.2,6.0,0]],city=0)
finish(allm,aparto,rest,roof)
