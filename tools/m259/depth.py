"""Orthographic Cycles colour and first surface Z. Run from the repository root."""
import bpy,math,json,os,numpy as np
from pathlib import Path
from mathutils import Vector
root=Path('local-assets').resolve()
out=root/'m259'
os.chdir(out)
src=out/'src'
meta={}
eye=Vector((1,-1,1)).normalized()
rot=(-eye).to_track_quat('-Z','Y')
def setup(objects,key,yaw):
    s=bpy.context.scene
    # Only render the isolated source, including meshes from excluded gallery collections.
    work=bpy.data.scenes.new('Pinavia')
    bpy.context.window.scene=work
    corners=[]
    for orig in objects:
        o=orig.copy()
        o.parent=None
        work.collection.objects.link(o)
        mat=orig.matrix_world.copy()
        mat.translation=Vector()
        from mathutils import Matrix
        o.matrix_world=Matrix.Rotation(yaw,4,'Z')@mat
        o.hide_render=False
        o.hide_viewport=False
        corners.extend([o.matrix_world@Vector(c) for c in orig.bound_box])
    scene=work
    scene.render.engine='CYCLES'
    scene.cycles.samples=8
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=2
    scene.cycles.transparent_max_bounces=32
    scene.cycles.device='GPU'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for d in prefs.devices:d.use=d.type=='OPTIX'
    scene.world=bpy.data.worlds.new('Sky')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.74,.81,.9,1)
    bg.inputs[1].default_value=.38
    sun=bpy.data.lights.new('Light','SUN')
    sun.energy=2.94
    sun.color=(1,.814,.57)
    sun.angle=.035
    l=bpy.data.objects.new('Light',sun)
    scene.collection.objects.link(l)
    l.rotation_euler=Vector((-24,-18,31)).to_track_quat('Z','Y').to_euler()
    scene.render.film_transparent=True
    scene.view_settings.view_transform='Standard'
    cam=bpy.data.cameras.new('Iso')
    cam.type='ORTHO'
    camera=bpy.data.objects.new('Iso',cam)
    scene.collection.objects.link(camera)
    scene.camera=camera
    camera.rotation_euler=rot.to_euler()
    height=max(v.z for v in corners)
    points=np.array([list(rot.inverted()@p) for p in corners])
    lo,hi=points.min(0),points.max(0)
    mid=(lo+hi)/2
    camera.location=rot@Vector((mid[0],mid[1],60))
    print('TREE',key,height,lo,hi,flush=True)
    layer=scene.view_layers[0]
    layer.use_pass_z=True
    layer.pass_alpha_threshold=.38
    tree=scene.compositing_node_group=bpy.data.node_groups.new('Depth','CompositorNodeTree')
    rl=tree.nodes.new('CompositorNodeRLayers')
    rl.scene=scene
    file=tree.nodes.new('CompositorNodeOutputFile')
    file.directory=str(out)
    file.format.media_type='IMAGE'
    file.format.file_format='OPEN_EXR'
    file.format.color_depth='32'
    file.file_output_items.new('FLOAT','Z')
    tree.links.new(rl.outputs['Depth'],file.inputs[0])
    tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    tree.links.new(rl.outputs['Image'],tree.nodes.new('NodeGroupOutput').inputs[0])
    for ppm in [80,64]:
        name=key+'_'+str(ppm)
        w,h=[2*math.ceil((b-a)*ppm/2+4) for a,b in zip(lo[:2],hi[:2])]
        scene.render.resolution_percentage=100
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        cam.ortho_scale=max(w,h)/ppm
        scene.render.image_settings.file_format='PNG'
        scene.render.image_settings.color_mode='RGBA'
        scene.render.filepath=str(out/(name+'.png'))
        file.file_name=name+'_z'
        bpy.ops.render.render(write_still=True,scene=scene.name)
        exr=next(out.glob(name+'_z*.exr'))
        def read(path):
            im=bpy.data.images.load(str(path))
            a=np.empty(len(im.pixels),dtype='f')
            im.pixels.foreach_get(a)
            bpy.data.images.remove(im)
            return a.reshape(h,w,4)
        z=60-read(exr)[:,:,0]
        im=read(out/(name+'.png'))
        ok=(z>=lo[2]-.01)&(z<=hi[2]+.01)&(im[:,:,3]>.12)
        print('valid',ok.sum(),(im[:,:,3]>.38).sum(),flush=True)
        assert ok.sum()>500
        # Store linear metres as an unsigned 16-bit offset around the foot.
        raw=np.clip(np.rint((z/height+.5)*32767)+16384,1,65535).astype('uint16')
        raw[~ok]=0
        rgba=np.zeros((h,w,4),dtype='f')
        rgba[:,:,0]=(raw>>8)/255
        rgba[:,:,1]=(raw&255)/255
        rgba[:,:,3]=1
        tex=bpy.data.images.new('z',w,h,alpha=False)
        tex.colorspace_settings.name='Non-Color'
        tex.pixels.foreach_set(rgba.ravel())
        tex.filepath_raw=str(out/(name+'_depth.png'))
        tex.file_format='PNG'
        tex.save()
        bpy.data.images.remove(tex)
        exr.unlink()
        meta[name]=dict(height=height,width=w/ppm,span=h/ppm,cx=mid[0],cy=mid[1],ppm=ppm,yaw=yaw)
        (out/'depth.json').write_text(json.dumps(meta,indent=2))
    bpy.context.window.scene=s
    bpy.data.scenes.remove(work)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'realistic_fir_trees_pack_lods_gameready.glb'))
for i,parent in enumerate(['Large tree_1','Large tree_3','Medium tree_2','Small tree_1']):
    objects=[o for o in bpy.data.objects[parent].children_recursive if o.type=='MESH' and 'LOD0' in o.name]
    setup(objects,'lol'+str(i),i*1.51)
for i,k in enumerate(['fir','pine']):
    bpy.ops.wm.open_mainfile(filepath=str(next(src.glob(k+'*/**/*.blend'))),use_scripts=False)
    for j,letter in enumerate('ab'):
        setup([bpy.data.objects[k+'_tree_01_'+letter+'_LOD1']],'ph'+str(i*2+j),j*1.87+i*.6)
