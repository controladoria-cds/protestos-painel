# python build-mapa.py  -> brasil.js (contorno dos estados, simplificado, projeção equiretangular)
import json,math,os,urllib.request
SRC='https://raw.githubusercontent.com/codeforamerica/click_that_hood/master/public/data/brazil-states.geojson'
tmp=os.path.join(os.environ.get('TEMP','.'),'brazil-states.geojson')
if not os.path.exists(tmp): urllib.request.urlretrieve(SRC,tmp)
g=json.load(open(tmp,encoding='utf8'))
LON0,LAT1,LAT0,K=-74.2,5.4,-33.8,20.0
C=math.cos(math.radians(-15))
px=lambda lon:(lon-LON0)*C*K
py=lambda lat:(LAT1-lat)*K
def dp(pts,t):
    if len(pts)<3:return pts
    a,b=pts[0],pts[-1];dx,dy=b[0]-a[0],b[1]-a[1];n=math.hypot(dx,dy) or 1e-9
    best,i=0,0
    for j in range(1,len(pts)-1):
        d=abs(dy*pts[j][0]-dx*pts[j][1]+b[0]*a[1]-b[1]*a[0])/n
        if d>best:best,i=d,j
    if best>t:return dp(pts[:i+1],t)[:-1]+dp(pts[i:],t)
    return [a,b]
d=[]
for f in g['features']:
    geo=f['geometry'];polys=geo['coordinates'] if geo['type']=='MultiPolygon' else [geo['coordinates']]
    for poly in polys:
        ring=[(px(x),py(y)) for x,y in poly[0]]
        if len(ring)<4:continue
        m=len(ring)//2;r=dp(ring[:m+1],0.35)[:-1]+dp(ring[m:],0.35)  # anel fechado: divide ao meio
        if len(r)<4:continue
        d.append('M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in r)+'Z')
W=round(px(-34.7)+4);H=round(py(LAT0)+4)
open('brasil.js','w').write('window.BRASIL='+json.dumps({'w':W,'h':H,'lon0':LON0,'lat1':LAT1,'k':K,'c':C,'path':''.join(d)})+';')
print(W,H,len(''.join(d)))
