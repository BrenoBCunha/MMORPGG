"""Blender 5.3 background, run from checkout root. Preserve source files."""
import bpy,bmesh,json,os
from pathlib import Path
root=Path('local-assets').resolve()
out=root/'m258r'
out.mkdir(exist_ok=True)
os.chdir(out)
def inspect(o):
    m=o.data
    bm=bmesh.new()
    bm.from_mesh(m)
    info=dict(name=o.name,dimensions=o.dimensions[:],pivot=o.matrix_world.translation[:],verts=len(m.vertices),tri=len(m.loop_triangles),uv=list(m.uv_layers.keys()),customNormals=m.has_custom_normals,nonManifold=sum(not e.is_manifold for e in bm.edges),degenerate=sum(f.calc_area()<1e-12 for f in bm.faces),materials=[(a.name,[(n.image.name,n.image.size[:],n.image.colorspace_settings.name) for n in a.node_tree.nodes if n.type=='TEX_IMAGE' and n.image],any(l.to_socket.name=='Alpha' for l in a.node_tree.links)) for a in m.materials])
    bm.free()
    return info
from mathutils import Matrix,Vector
import numpy as np
catalog={}
for key,door in [('Medieval',61),('Rustic',59),('Market',91),('Cottage',0),('Manor',59)]:
    choices=sorted(root.glob('*'+key+'*20261228*.blend'))
    path=next(p for p in choices if key!='Cottage' or 'Timberstone' in p.name)
    bpy.ops.wm.open_mainfile(filepath=str(path),use_scripts=False)
    s=bpy.context.scene
    o,=[o for o in s.objects if o.type=='MESH']
    m=o.data
    catalog[key]=dict(source=path.name,**inspect(o))
    if key=='Cottage':continue
    # Orthographic front at 150 px per source unit, door clearance in pixels.
    scale=150*2.2/door
    catalog[key]['meters']=[float(x*scale) for x in np.ptp([list(o.matrix_world@Vector(v)) for v in o.bound_box],axis=0)]
    print(key,catalog[key],flush=True)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
    s.unit_settings.system='METRIC'
    s.unit_settings.scale_length=1
    m.transform(o.matrix_world)
    lo,hi=map(Vector,(np.min(o.bound_box,0),np.max(o.bound_box,0)))
    base=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    m.transform(Matrix.Scale(scale,4) @ Matrix.Translation(-base))
    o.matrix_world=Matrix.Identity(4)
    bpy.context.view_layer.update()
    print('size',o.dimensions[:],flush=True)
    s.tool_settings.use_uv_select_sync=True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.uv.select_overlap(extend=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('overlap',sum(f.select for f in m.polygons),flush=True)
    uv=m.uv_layers.new(name='Light')
    m.uv_layers.active_index=1
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=.72,island_margin=.0025,margin_method='ADD')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.uv.select_overlap(extend=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('uv2 overlap',sum(f.select for f in m.polygons),flush=True)
    # Reserve separate cells for any self-overlapping faces.
    bad=[f for f in m.polygons if f.select]
    rows=max(1,(len(bad)+63)//64)
    strip=max(.04,rows/64)
    for item in m.uv_layers.active.data:
        item.uv.y*=1-strip
    for k,f in enumerate(bad):
        for idx,x,y in zip(f.loop_indices,([0,1,0] if len(f.vertices)==3 else [0,1,1,0]),[0,0,1,1]):
            m.uv_layers.active.data[idx].uv=((k%64+.16+.68*x)/64,1-strip+(k//64+.16+.68*y)*strip/rows)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.uv.select_overlap(extend=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    assert not any(f.select for f in m.polygons)
    m.uv_layers.active_index=0
    m.uv_layers[0].active_render=True
    bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),use_selection=True,export_yup=True,export_format='GLB')
    s.render.engine='CYCLES'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for dev in prefs.devices:
        dev.use=dev.type=='OPTIX'
        print(dev.name,dev.use,flush=True)
    s.cycles.device='GPU'
    s.cycles.samples=32
    s.cycles.max_bounces=2
    s.render.bake.use_clear=True
    s.render.bake.margin_type='EXTEND'
    s.world=bpy.data.worlds.new('Bosque')
    s.world.use_nodes=True
    def link(tree,a,b):
        tree.links.new(a,b)
    tree=o.active_material.node_tree
    coord=tree.nodes.new('ShaderNodeUVMap')
    coord.uv_map=m.uv_layers[0].name
    for node in tree.nodes:
        if node.type=='TEX_IMAGE': link(tree,coord.outputs[0],node.inputs[0])
        if node.type=='NORMAL_MAP': node.uv_map=m.uv_layers[0].name
    m.uv_layers.active_index=1
    target=tree.nodes.new('ShaderNodeTexImage')
    tree.nodes.active=target
    im=bpy.data.images.new('AO',2048,2048,alpha=False)
    im.colorspace_settings.name='Non-Color'
    target.image=im
    bpy.ops.object.bake(type='AO',uv_layer='Light',pass_filter={'DIRECT','INDIRECT','COLOR'},margin=4)
    im.filepath_raw=str(out/(key+'.png'))
    im.file_format='PNG'
    im.save()
    bpy.data.images.remove(im)

(out/'inventory.json').write_text(json.dumps(catalog,indent=2))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(next(root.glob('realistic_fir*.glb'))))
trees=[inspect(o) for o in bpy.context.scene.objects if o.type=='MESH']
(out/'trees.json').write_text(json.dumps(trees))
print(trees[:2])

