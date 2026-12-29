"""Capture the four structures and the selected static environment meshes."""
from pathlib import Path
import sys, os
here=Path(__file__).resolve().parent
prev=here.parent/'m2510'
source=(prev/'bake.py').read_text(encoding='utf8')
exec(source[:source.index('# height, embed')].replace("local-assets/m2510","local-assets/m2511"))
src=root.parent/'environment/sources'
# Larger section tile, same physical resolution and distance transform.
exec((prev/'contact.py').read_text().replace('size=512','size=768').replace('size//16','size//24'))
# Height, embed, centre in XZ, yaw in degrees, local solids and entry.
plans={
 'Capela':(10.7,.10,-31,-4,90,[(0,1.1,6.42,10.95),(0,-6.65,5.6,4.25)],[0,7.1]),
 'Casa_03':(6.65,.11,-12,14,0,[(-.88,0,7.38,5.12),(5.10,0,4.42,4.16),(-7,0,.23,4.2)],[-1,3.05]),
 'Ferraria':(8.45,.10,20,-14,0,[(-.63,-2.05,9.76,6.2),(-.94,2,.15,1.9),(2.26,1.58,1.45,.84)]+[(x,4.95,.38,.38) for x in (-4.72,-.63,3.42)],[-2.68,1.58]),
 'Taverna':(9.55,.12,1,32,0,[(-1.48,-.18,13.12,5.42),(7.62,2.4,.22,.22),(7.62,-2.6,.22,.22)],[-1.58,3.04])}
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def capture(key,obs,pts,meta,ppm):
    global scene,work,cam,camera,layer,tree,file
    scene=bpy.data.scenes.new('Pinavia')
    bpy.context.window.scene=scene
    for o in obs:
        scene.collection.objects.link(o)
        o.hide_render=False
    exec(rig,globals())
    sun.energy=3.12
    bg.inputs[1].default_value=.29
    scene.view_settings.exposure=-.13
    scene.cycles.samples=24 if key in plans else 10
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    for solar,axis,density in [(True,(-24,-18,31),48),(False,(1,-1,1),ppm)]:
        rot=(-Vector(axis)).to_track_quat('-Z','Y')
        camera.rotation_euler=rot.to_euler()
        points=pts@np.array(rot.to_matrix())
        lo,hi=points.min(0),points.max(0)
        del points
        cx,cy,_=(hi+lo)/2
        camera.location=rot@Vector((cx,cy,60))
        w,h=[12*math.ceil(((b-a)*density+12)/12) for a,b in zip(lo[:2],hi[:2])]
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        cam.ortho_scale=max(w,h)/density
        path=out/(key+('_sun.png' if solar else '.png'))
        scene.render.filepath=str(path)
        if not solar:
            exec(depth,globals())
            file.file_name=key+'_z'
        bpy.ops.render.render(write_still=True,scene=scene.name)
        im=read(path,w,h)
        if solar:
            meta['sun']=dict(w=w/density,h=h/density,x=cx,y=cy,axis=axis,ppm=density,res=[w,h])
            im[:,:,:3]=1
        else:
            exr=next(out.glob(key+'_z*.exr'))
            d=60-read(exr,w,h)[:,:,0]
            exr.unlink()
            ok=(d>=lo[2]-.01)&(d<=hi[2]+.01)&(im[:,:,3]>.12)
            assert ok.sum()>50 and not any(q.any() for q in (ok[0],ok[-1],ok[:,0],ok[:,-1]))
            meta.update(width=w/density,span=h/density,cx=cx,cy=cy,range=[float(d[ok].min()),float(d[ok].max())],ppm=ppm,res=[w,h])
            raw=np.where(ok,np.rint((d-meta['range'][0])/np.ptp(meta['range'])*65534+1),0).astype('uint16')
            im[~ok]=0
            png(out/(key+'_depth.png'),np.stack([raw>>8,raw&255,raw*0],axis=2).astype('uint8'))
        png(path,np.rint(im*255).astype('uint8'))
    (out/(key+'.json')).write_text(json.dumps(meta,indent=2,default=float))
    print('DONE',key,meta['res'],flush=True)
for key,(height,sink,x,z,yaw,boxes,door) in plans.items():
    if args and key not in args:continue
    report=json.loads((root/(key+'.json')).read_text())
    bpy.ops.wm.open_mainfile(filepath=str(src/'structures'/(key+'.blend')),load_ui=False)
    o=bpy.data.objects['geometry_0']
    scale=height/report['size'][2]
    mid=(Vector(report['lo'])+Vector(report['hi']))*.5
    mid.z=report['lo'][2]
    o.matrix_world=Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(scale,4)@Matrix.Translation(-mid)@o.matrix_world
    bpy.context.view_layer.update()
    a=np.empty(3*len(o.data.vertices),'f')
    o.data.vertices.foreach_get('co',a)
    m=np.array(o.matrix_world)
    pts=a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
    o.data.vertices.foreach_get('normal',a)
    assert np.isfinite(a).all()
    report['nullNormals']=int((np.linalg.norm(a.reshape(-1,3),axis=1)<.01).sum())
    del a
    report['nodes']=[n.type for n in o.active_material.node_tree.nodes]
    tree=o.active_material.node_tree
    colorIn=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color']
    ao=tree.nodes.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value=.58
    ao.samples=4
    mix=tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=.46
    tree.links.new(colorIn.links[0].from_socket,mix.inputs[1])
    tree.links.new(ao.outputs['AO'],mix.inputs[2])
    tree.links.new(mix.outputs[0],colorIn)
    png(out/(key+'_contact.png'),contact(o.data,pts,sink))
    meta=dict(id=key,height=height,xyz=np.ptp(pts,axis=0)[[0,2,1]].tolist(),source=report,
        scale=scale,pivot=list(mid),yaw=yaw,x=x,z=z,sink=sink,boxes=boxes,door=door,camera=[45,35.2643897])
    capture(key,[o],pts,meta,96)
    del pts
if 'environment' in args:
    exec((here/'environment.py').read_text(encoding='utf8'))