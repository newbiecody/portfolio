# python3 pack.py SRC_DIR BLOCK_ID  -> static/blocks/BLOCK_ID (compact geometry and webp textures)
from PIL import Image,ImageFilter
import numpy as np,json,base64,sys,os
d,i=sys.argv[1:3];o=f'{os.path.dirname(os.path.abspath(__file__))}/../../static/blocks/{i}';os.makedirs(o,exist_ok=True);G=json.load(open(d+'/geo.json'))
b=lambda a:base64.b64encode(a.tobytes()).decode()
def pk(m,flags=False):
    p=np.array(m['p']);r=dict(p=b(np.round(p*1000).clip(-32767,32767).astype('<i2')),u=b(np.round(np.array(m['u']).clip(0,1)*65535).astype('<u2')))
    if flags:
        f=np.array(m['f']).reshape(-1,3)[:,0];t=np.array(m['t']).reshape(-1,3)[:,0];r['g']=b((f+2*t).astype('u1'));r['h']=round(float(p.reshape(-1,3)[t.repeat(3)==0][:,1].max()),4)
    return r
if i=='142':
    Q=.175;X0=-55*Q;CW=14.25*Q;HC=[17,17,15,13,12,10,8,7];M=G['mod'];t=np.array(M['t']);ty=t//10;mods=[]
    for k in range(4):
        s=ty==k;mods.append(dict(p=np.array(M['p']).reshape(-1,3)[s].ravel(),u=np.array(M['u']).reshape(-1,2)[s].ravel(),f=np.array(M['f'])[s],t=t[s]%10))
    LIT={(1,13),(2,9),(4,8),(6,5)};fl=[[round(X0+CW*(c+.5),3),round((3.6+r*2.8)*Q,3),0,0,y,a,l,int((c,r) in LIT)] for c,r,y,a,l in G['flats']]
    nb=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'block_142_neighbours.json')))
    core=[[X0+CW*(c+.5),3.6*Q+h*2.8*Q/2,-.75,CW*.98,h*2.8*Q-.3,1.2,0] for c,h in enumerate(HC)]
    G=dict(mods=mods,flats=fl,rest=G['rest'],roof=G['roof'],trees=G['trees'],nb=nb,core=core,meta=dict(id='142',push=1.35,spread=0,idle=9.6,q=Q,fh=2.8*Q,w=CW,wide=20.2,zf=2.8*Q,top=[[X0,63*Q],[X0+114*Q,27*Q]],view=[[-14.5,3.7,35.5,.1,5.9,0],[-5,3.9,36.5,.2,6.1,0],None,[14,5.2,37,.2,5.9,0]],city=0))
G['meta']['spread']={'142':0,'259':1.3,'duxton':-.10,'rochor':-.24}[i]
# Small black specks in the ground render, where two roads overlap: fill them in.
def mend(im):
    import cv2
    a=np.array(im)[:,:,::-1].copy();n,l,s,_=cv2.connectedComponentsWithStats((a.max(2)<26).astype('u1'),connectivity=8);m=np.zeros(a.shape[:2],'u1')
    for k in range(1,n):
        if 6<=s[k,4]<1200:m[l==k]=255
    return Image.fromarray(cv2.inpaint(a,cv2.dilate(m,np.ones((5,5),'u1')),5,cv2.INPAINT_TELEA)[:,:,::-1])
assert len(G['flats'])==99 and sum(f[7] for f in G['flats'])==4
R={**G,'mods':[pk(m,True) for m in G['mods']],'rest':pk(G['rest']),'roof':pk(G['roof'])}
json.dump(R,open(o+'/geo.json','w'),separators=(',',':'));print(i,'geo',os.path.getsize(o+'/geo.json')//1024,'KB')
for n,q in(('flats',66),('apart',64),('rest',70),('roof',70),('ground',70)):
    im=Image.open(f'{d}/{n}.png').convert('RGB')
    if n=='ground' and i!='142':im=mend(im)
    im.filter(ImageFilter.GaussianBlur(.5)).save(f'{o}/{n}.webp',quality=q,method=6);print(n,im.size,os.path.getsize(f'{o}/{n}.webp')//1024,'KB')
