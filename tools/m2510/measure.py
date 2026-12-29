"""Blender probe for registered material patches in the Casa_02 pilot."""
from pathlib import Path
import bpy,numpy as np
root=Path('local-assets/m2510').resolve()
for name in ['unlit','Standard','AgX','processed/Casa_02_96','processed/Casa_02_B']:
    p=root/((name if '/' in name else 'Casa_02_'+name)+'.png')
    if not p.exists():continue
    im=bpy.data.images.load(str(p))
    im.colorspace_settings.name='Non-Color'
    a=np.empty(len(im.pixels),'f')
    im.pixels.foreach_get(a)
    a=a.reshape(im.size[1],im.size[0],4)[::-1]*255
    if name.endswith('_B'):
        rgb=a[:,:,:3]/255
        lin=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
        y=lin@np.array([.2126,.7152,.0722])
        def smooth(lo,hi,x):
            t=np.clip((x-lo)/(hi-lo),0,1)
            return t*t*(3-2*t)
        gain=.18*smooth(.009,.06,y)*(1-smooth(.32,.72,y))*(1-smooth(.14,.38,np.ptp(lin,axis=2)))
        lo,hi=lin.min(2),lin.max(2)
        gain=np.minimum(gain,np.minimum(lo/np.maximum(y-lo,.00001),(1-hi)/np.maximum(hi-y,.00001)))
        c=lin+gain[:,:,None]*(lin-y[:,:,None])
        print('C gamut fraction',np.mean(((c<0)|(c>1)).any(axis=2)))
        for label,ox,oy in [('tile',190,222),('plaster',443,525),('door',542,685)]:
            i,j=int(oy*1.5),int(ox*1.5)
            print(label,'chroma gain',round(100*gain[i,j],2),'%')
    print(name,flush=True)
    for label,x,y,r in [('tile',190,222,25),('thatch',498,344,25),('plaster',443,525,7),('beam',461,530,2),('stone',455,637,14),('side',669,697,14),('door',542,685,8)]:
        u,v=int(x*1.5),int(y*1.5)
        patch=a[v-r:v+r,u-r:u+r,:3]
        print(label,np.rint(np.median(patch,axis=(0,1))).astype(int).tolist(),end=' ')
    print()
