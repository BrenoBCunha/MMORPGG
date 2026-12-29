"""Blender 5.3, run after inspect_models. One source in memory at a time."""
import bpy, numpy as np, json, math, zlib, struct, sys
from mathutils import Vector, Matrix
from pathlib import Path
root=Path('local-assets/m2510').resolve()
out=root/'processed'
out.mkdir(exist_ok=True)
base=(Path(__file__).resolve().parents[1]/'m259/depth.py').read_text(encoding='utf8')
# Share the calibrated Cycles rig, Z pass and camera with the trees.
def section(a,b):
    import textwrap
    return textwrap.dedent(base[base.index(a):base.index(b,base.index(a))])
rig=section('    scene.render.engine','    camera.rotation_euler')
depth=section('    layer=scene.view_layers','    for ppm in')
def png(path,a):
    h,w,c=a.shape
    def chunk(t,data):
        return struct.pack('>I',len(data))+t+data+struct.pack('>I',zlib.crc32(t+data))
    data=b''.join(b'\0'+row.tobytes() for row in a[::-1])
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6 if c==4 else 2,0,0,0))+chunk(b'IDAT',zlib.compress(data))+chunk(b'IEND',b''))
def read(path,w,h):
    im=bpy.data.images.load(str(path))
    # PNG from Standard is already display encoded. Read the bytes as data.
    if path.suffix=='.png':
        im.colorspace_settings.name='Non-Color'
    a=np.empty(w*h*4,'f')
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h,w,4)
def variants(w,h):
    for density in [64,80,96]:
        W,H=w*density//96,h*density//96
        ij=np.ix_(((np.arange(H)+.5)*h/H).astype(int),((np.arange(W)+.5)*w/W).astype(int))
        yield density,W,H,ij

def write_colors(key,im,w,h):
    color=np.rint(im*255).astype('uint8')
    for density,W,H,ij in variants(w,h):
        png(out/(key+'_'+str(density)+'.png'),color[ij])

# height, embed, world x,z, rects (local x,z,width,depth), doorstep
plans={
 'Casa_01':(6.05,.10,-8.7,2,[(.48,0,7.35,4.35),(-3.73,-.43,1,.92)],[-1.9,2.9]),
 'Casa_02':(9.1,.13,5,-11,[(-.65,-.7,11.45,7.6),(-3.9,3.88,4.8,1.73),(5.8,-.62,1.4,2.69)],[-3,5.55]),
 'Casa_04':(8.35,.11,-17,-20,[(0,-1.22,11.45,4.85),(-.57,2.52,.22,2.73),(1.49,3.67,.24,.24),(3.52,3.67,.24,.24),(5.52,2.52,.24,2.73)],[-4.03,2.1]),
 'Torre_de_Vigia':(15.6,.18,17.5,25.5,[(0,.03,5.3,5.35),(-.5,3.2,1.9,1.22)]+[(i*2.35,j*2.32,.98,1.12) for i in (-1,1) for j in (-1,1)],[-.5,4.55])}
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
diagnose='--diagnose' in args
calibrate='--calibrate' in args
color_only='--color-only' in args or diagnose or calibrate
selected=[a for a in args if not a.startswith('--')]
for key,(height,sink,x,z,boxes,door) in plans.items():
    if selected and key not in selected:continue
    if color_only:
        original=json.loads((out/(key+'.json')).read_text())
        report=original['source']
    else:
        report=json.loads((root/(key+'.json')).read_text())
    bpy.ops.wm.open_mainfile(filepath=str(root/'sources'/(key+'.blend')),load_ui=False)
    o=bpy.data.objects['geometry_0']
    scene=bpy.data.scenes.new('Pinavia')
    bpy.context.window.scene=scene
    scene.collection.objects.link(o)
    scale=height/report['size'][2]
    mid=(Vector(report['lo'])+Vector(report['hi']))*.5
    mid.z=report['lo'][2]
    o.matrix_world=Matrix.Scale(scale,4)@Matrix.Translation(-mid)@o.matrix_world
    bpy.context.view_layer.update()
    a=np.empty(3*len(o.data.vertices),'f')
    o.data.vertices.foreach_get('co',a)
    m=np.array(o.matrix_world)
    pts=a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
    normals=np.empty_like(a)
    o.data.vertices.foreach_get('normal',normals)
    assert np.isfinite(normals).all()
    report['nullNormals']=int((np.linalg.norm(normals.reshape(-1,3),axis=1)<.01).sum())
    report['nodes']=[n.type for n in o.active_material.node_tree.nodes]
    print(key,report['nodes'],report['nullNormals'],flush=True)
    exec(rig)
    scene.cycles.samples=24
    tree=o.active_material.node_tree
    bsdf=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    colorIn=bsdf.inputs['Base Color']
    albedo=colorIn.links[0].from_socket
    ao=tree.nodes.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value=.58
    ao.samples=4
    mix=tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=.32
    tree.links.new(colorIn.links[0].from_socket,mix.inputs[1])
    tree.links.new(ao.outputs['AO'],mix.inputs[2])
    tree.links.new(mix.outputs[0],colorIn)
    if calibrate:
        assert not diagnose
        sun.energy=3.12
        bg.inputs[1].default_value=.29
        scene.view_settings.exposure=-.13
        mix.inputs[0].default_value=.46
        from runpy import run_path
        contact=run_path(str(Path(__file__).with_name('contact.py')))['contact']
        png(out/(key+'_contact.png'),contact(o.data,pts,sink))
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    meta=dict(id=key,height=height,xyz=[scale*report['size'][0],height,scale*report['size'][1]],source=report,
        scale=scale,pivot=list(mid),yaw=0,x=x,z=z,sink=sink,boxes=boxes,door=door,camera=[45,35.2643897],variants={})
    for solar,axis,ppm in [(True,(-24,-18,31),48),(False,(1,-1,1),96)]:
        if solar and color_only:continue
        rot=(-Vector(axis)).to_track_quat('-Z','Y')
        camera.rotation_euler=rot.to_euler()
        points=pts@np.array(rot.to_matrix())
        lo,hi=points.min(0),points.max(0)
        cx,cy,_=(hi+lo)/2
        camera.location=rot@Vector((cx,cy,60))
        w,h=[12*math.ceil(((b-a)*ppm+12)/12) for a,b in zip(lo[:2],hi[:2])]
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        cam.ortho_scale=max(w,h)/ppm
        path=out/(key+('_sun.png' if solar else '_96.png'))
        if color_only:
            assert original['variants']['96']==[w,h] and original['height']==height
            assert np.allclose([cx,cy],[original['cx'],original['cy']],atol=1e-6)
            path=root/(key+'_capture.png')
        scene.render.filepath=str(path)
        if not solar and not color_only:
            exec(depth)
            file.file_name=key+'_z'
        if diagnose:
            # Identical camera and light transport, two display transforms.
            bpy.ops.render.render(scene=scene.name)
            for transform in ['Standard','AgX']:
                scene.view_settings.view_transform=transform
                bpy.data.images['Render Result'].save_render(str(root/(key+'_'+transform+'.png')),scene=scene)
            scene.view_settings.view_transform='Standard'
            emission=tree.nodes.new('ShaderNodeEmission')
            tree.links.new(albedo,emission.inputs['Color'])
            output=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
            tree.links.new(emission.outputs[0],output.inputs['Surface'])
            scene.render.filepath=str(root/(key+'_unlit.png'))
            bpy.ops.render.render(write_still=True,scene=scene.name)
            continue
        bpy.ops.render.render(write_still=True,scene=scene.name)
        im=read(path,w,h)
        if solar:
            meta['sun']=dict(w=w/ppm,h=h/ppm,x=cx,y=cy,axis=axis,ppm=ppm,res=[w,h])
            alpha=np.rint(im[:,:,3]*255).astype('uint8')
            im8=np.full((h,w,4),255,'uint8')
            im8[:,:,3]=alpha
            png(path,im8)
            continue
        if color_only:
            path.unlink()
            old=read(out/(key+'_96.png'),w,h)
            valid=old[:,:,3]>.38
            assert np.max(np.abs(im[:,:,3][valid]-old[:,:,3][valid]))<.005
            print(key,'RGB median Blender / previous',*[np.rint(np.median(pic[valid,:3],axis=0)*255) for pic in (im,old)],flush=True)
            im[:,:,3]=old[:,:,3]
            im[im[:,:,3]==0]=0
            if calibrate:
                png(out/(key+'_B.png'),np.rint(im*255).astype('uint8'))
            else:
                write_colors(key,im,w,h)
            continue
        exr=next(out.glob(key+'_z*.exr'))
        d=60-read(exr,w,h)[:,:,0]
        ok=(d>=lo[2]-.01)&(d<=hi[2]+.01)&(im[:,:,3]>.12)
        assert ok.sum()>5000 and not any(q.any() for q in (ok[0],ok[-1],ok[:,0],ok[:,-1]))
        meta.update(width=w/ppm,span=h/ppm,cx=cx,cy=cy,range=[float(d[ok].min()),float(d[ok].max())])
        raw=np.rint((d-meta['range'][0])/np.ptp(meta['range'])*65534+1)
        raw=np.where(ok,raw,0).astype('uint16')
        im[~ok]=0
        write_colors(key,im,w,h)
        data=np.stack([raw>>8,raw&255,raw*0],axis=2).astype('uint8')
        for density,W,H,ij in variants(w,h):
            stem=key+'_'+str(density)
            png(out/(stem+'_depth.png'),data[ij])
            meta['variants'][density]=[W,H]
        exr.unlink()
        (out/(key+'.json')).write_text(json.dumps(meta,indent=2,default=float))
        print('DONE',key,meta['range'],flush=True)
