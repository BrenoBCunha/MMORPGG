"""Use exactly the M259 source selection, yaw, materials and camera setup, seen from the sun."""
from pathlib import Path
source=Path(__file__).resolve().parents[1]/'m259/depth.py'
base=source.read_text(encoding='utf8')
selection=base[base.index('bpy.ops.wm.read_factory_settings'):]
base=base[:base.index('    layer=scene.view_layers')]
base=base.replace("out=root/'m259'","out=root/'m259r'").replace("src=out/'src'","src=root/'m259/src'").replace('Vector((1,-1,1))','Vector((-24,-18,31))')
exec(base+"""
    # The same physical scale is used for each of the eight shape profiles.
    density=448/height
    w,h=[2*math.ceil((b-a)*density/2+3) for a,b in zip(lo[:2],hi[:2])]
    scene.render.resolution_percentage=100
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    cam.ortho_scale=max(w,h)/density
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    path=out/(key+'-sun.png')
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True,scene=scene.name)
    im=bpy.data.images.load(str(path))
    a=np.empty(len(im.pixels),dtype='f')
    im.pixels.foreach_get(a)
    a=a.reshape(h,w,4)
    assert a[:,:,3].max()>.9
    print(key,w,h,'coverage',a[:,:,3].mean(),flush=True)
    a[:,:,:3]=1
    im.pixels.foreach_set(a.ravel())
    im.filepath_raw=str(path)
    im.file_format='PNG'
    im.save()
    meta[key]=dict(w=w/448,h=h/448,x=mid[0]/height,y=mid[1]/height)
    (out/'sun.json').write_text(json.dumps(meta,indent=2))
    bpy.context.window.scene=s
    bpy.data.scenes.remove(work)
"""+selection)
