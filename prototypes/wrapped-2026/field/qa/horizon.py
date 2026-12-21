"""Estimate the distant tree and rooftop silhouettes along the route, independent of Google."""
import base64,json,math
from pathlib import Path
import numpy as np

qa=Path(__file__).resolve().parent
source=qa.parent/'source'
data=(source/'survey.js').read_text().splitlines()
grid=json.loads(data[1].split('=',1)[1])
bands=np.frombuffer(base64.b64decode(data[2].split('"')[1]),dtype=np.uint8).reshape(grid['height'],grid['width'],2)
z,x=np.where(bands[:,:,0]>=3)
trees=[x*5+grid['west'],z*5+grid['north'],bands[z,x,0].astype(float)]
footprints=json.loads((qa/'street-plan.json').read_text())['blocks']
points=[]
for shell,h,use,area in footprints:
    height=h or (5.8 if area>500 else 4)
    for (a,b),(c,d) in zip(shell,shell[1:]):
        n=max(1,math.ceil(math.hypot(c-a,d-b)/4))
        points.extend((a+(c-a)*i/n,b+(d-b)*i/n,height) for i in range(n))
roofs=np.array(points).T
poses=json.loads((qa/'positions.json').read_text())['model']
profile=np.zeros((401,720,2),dtype=np.float32)
for i,(_,u,v) in enumerate(poses[::10]+[poses[-1]]):
    for k,(X,Z,h) in enumerate((trees,roofs)):
        dx=X-u
        dz=Z-v
        length=np.hypot(dx,dz)
        mask=(length>238)&(length<1550)
        angle=np.floor((.5+np.arctan2(dz[mask],dx[mask])/(2*np.pi))*720).astype(int)%720
        # A crown at the transition distance is already in the model. Introduce
        # the far bank gradually so it cannot jump on the 20 m station grid.
        t=np.clip((length[mask]-238)/118,0,1)
        elevation=np.maximum(0,h[mask]-1.75)/length[mask]*t*t*(3-2*t)
        np.maximum.at(profile[i,:,k],angle,elevation)
# Cover a cell's width and soften one-bin spikes. Each row represents 20 GPX metres.
profile=np.maximum.reduce([profile,np.roll(profile,1,1),np.roll(profile,-1,1)])
profile=(np.roll(profile,1,1)+profile*2+np.roll(profile,-1,1))/4
print('raw maximum',profile.max(axis=(0,1)))
# Remove isolated tall cells while preserving actual low angular relief.
for axis in (1,1,0,1):
    pad=[(0,0)]*3
    pad[axis]=(1,1)
    q=np.pad(profile,pad,mode='wrap' if axis==1 else 'edge')
    profile=(np.take(q,range(profile.shape[axis]),axis=axis)+2*profile+np.take(q,range(2,profile.shape[axis]+2),axis=axis))/4
profile=np.minimum(profile,[.042,.052])
encoded=base64.b64encode(np.clip(np.rint(profile*1200),0,255).astype('uint8').tobytes()).decode()
(source/'horizon.js').write_text('// 20 m stations, half-degree bearings. Crown and roof angles.\nexport const elevation="'+encoded+'"\n')
print('Distant skyline',profile.shape,'tree cells',len(x),'footprints',len(footprints),'median / 95th angles',np.percentile(profile,[50,95]))
