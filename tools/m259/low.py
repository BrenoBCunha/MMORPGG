import bpy,json,os
from pathlib import Path
root=Path('local-assets/m259').resolve()
src=root/'src'
os.chdir(root)
log={}
def write(o,name):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
    for m in o.data.materials:
        if not m or not m.node_tree:continue
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image:
                im=n.image
                if max(im.size)>256:im.scale(256,256);im.pack()
                if 'Leaf' in m.name:
                    bs=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
                    m.node_tree.links.new(n.outputs['Alpha'],bs.inputs['Alpha'])
    saved=bpy.context.scene
    isolated=bpy.data.scenes.new('Isolated')
    isolated.collection.objects.link(o)
    bpy.context.window.scene=isolated
    bpy.ops.export_scene.gltf(use_active_scene=True,filepath=str(root/(name+'.glb')),export_yup=True,export_format='GLB',export_animations=False)
    bpy.context.window.scene=saved
    bpy.data.scenes.remove(isolated)
    log[name]=[o.name,len(o.data.loop_triangles),list(o.dimensions),len(o.data.uv_layers),[m.name for m in o.data.materials if m]]
bpy.ops.wm.open_mainfile(filepath=str(next(src.glob('PSX_Trees*/**/*.blend'))),use_scripts=False)
for i,tree in enumerate(['pine','spruce','pine_crooked','spruce_old','pine_small','spruce_young']):
    o=bpy.data.objects['psx_'+tree]
    if o.name not in bpy.context.view_layer.objects:bpy.context.scene.collection.objects.link(o)
    o.hide_set(False)
    write(o,'gravy'+str(i))
bpy.ops.wm.read_factory_settings(use_empty=True)
for i,p in enumerate(sorted(src.glob('tree_pack*/**/tree*.fbx'))):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.fbx_import(filepath=str(p))
    objects=[o for o in bpy.context.selected_objects if o.type=='MESH']
    log[p.stem]=[sum(len(o.data.loop_triangles) for o in objects),[list(o.dimensions) for o in objects]]
    if i+1 not in [5,7,9,10,12]:continue
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    o=objects[0]
    m=bpy.data.materials.new(p.stem)
    m.use_nodes=True
    t=m.node_tree
    n=t.nodes.new('ShaderNodeTexImage')
    n.image=bpy.data.images.load(str(next(src.glob('tree_pack*/**/'+p.stem+'.png'))))
    bs=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
    t.links.new(n.outputs['Color'],bs.inputs['Base Color'])
    t.links.new(n.outputs['Alpha'],bs.inputs['Alpha'])
    o.data.materials.clear()
    o.data.materials.append(m)
    write(o,'crow'+str(i+1))
(root/'low.json').write_text(json.dumps(log,indent=1))
