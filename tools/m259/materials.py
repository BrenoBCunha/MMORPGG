"""Local shared albedo library. Palette in display RGB, luminance from original maps."""
import bpy,numpy as np
from pathlib import Path
out=Path('local-assets/m259').resolve()
src=out/'src'
def sample(mask,n):
    path=next(src.glob(mask))
    im=bpy.data.images.load(str(path))
    im.scale(n,n)
    rgb=np.array(im.pixels[:]).reshape(n,n,4)[:,:,:3]
    bpy.data.images.remove(im)
    y=(rgb@np.array([.25,.62,.13]))**.45
    return np.clip((y-y.mean())/max(.05,y.std()),-2.3,2.3)
for name,poly,kit,base in [
 ('oak','old_planks_02','Wood-Dark',(113,79,52)),
 ('stone','medieval_wall_01','Brick-Stone',(139,131,112)),
 ('lime','medieval_wall_02','Lime-Render',(216,191,148)),
 ('tile','clay_roof_tiles','Roof-Tiles',(169,89,57)),
 ('reed','thatch_roof_angled','Adobe',(197,153,84)),
 ('pave','stone_tiles_03','Paving-Cobble',(151,137,116))]:
    for n in (64,128,256):
        ph=sample(poly+'*/textures/*diff*.jpg',n)
        other=sample('3D*/**/'+kit+'.png',n)
        if name=='lime':ph,other=other,ph
        if name=='oak':other=.6*other+.4*sample('PSX_Modular*/Textures/wood_planks.jpg',n)
        gain=(.105 if name=='lime' else .18)*(.84*ph+.16*other)
        # Course shadows and tile lips remain legible at isometric distance.
        y,x=(np.indices((n,n))+.5)/n
        if name=='tile':
            v=y*6
            u=x*9+.5*(np.floor(v)%2)
            a=u%1
            b=(v-.11*np.sin(a*np.pi))%1
            glaze=np.sin(np.floor(u)%9*7.75+np.floor(v)*2.81)
            gain=.53*gain+.083*glaze+.065*np.sin(a*np.pi*2)
            gain+=.13*b-.38*(b<.115)-.21*(a<.09)+.09*(b>.87)
        if name=='reed':
            gain=.72*gain+.065*np.cos(x*np.pi*58)+.04*np.cos(x*np.pi*94)
            gain-=.17*((y*4+.024*np.sin(x*10*np.pi))%1<.11)
        rgb=np.array(base)*(1+gain[:,:,None])
        rgb=np.clip(np.round(rgb/8)*8,12,245)/255
        im=bpy.data.images.new(name,n,n,alpha=False)
        im.colorspace_settings.name='Non-Color'
        im.pixels.foreach_set(np.dstack([rgb,np.ones((n,n))]).astype('f').ravel())
        im.filepath_raw=str(out/(name+str(n)+'.png'))
        im.file_format='PNG'
        im.save()
