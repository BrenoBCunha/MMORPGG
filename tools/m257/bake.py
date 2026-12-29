import bpy, bmesh, os, json
from mathutils import Vector
s=bpy.context.scene
out=os.path.abspath('local-assets/m257')+'/'
os.makedirs(out,exist_ok=True)
os.chdir(out)
objects=[o for o in s.objects if o.type=='MESH']
for o in objects:
    m=o.data
    print(o.name,len(m.vertices),len(m.polygons),len(m.loop_triangles),o.dimensions[:],o.rotation_euler[:],o.scale[:],list(m.uv_layers.keys()),m.has_custom_normals,len(o.modifiers))
    bm=bmesh.new()
    bm.from_mesh(m)
    print('issues',sum(not e.is_manifold for e in bm.edges),sum(f.calc_area()<1e-12 for f in bm.faces))
    bm.free()
for mat in bpy.data.materials:
    if mat.node_tree: print(mat.name,[(n.type,n.image.name if n.type=='TEX_IMAGE' and n.image else '') for n in mat.node_tree.nodes],[(l.from_node.name,l.to_socket.name) for l in mat.node_tree.links])
for i in bpy.data.images: print(i.name,i.size[:],i.colorspace_settings.name,bool(i.packed_file))
import numpy as np
from mathutils import Matrix
assert len(objects)==1 and len(m.loop_triangles)==10688
bpy.ops.object.select_all(action='DESELECT')
o.select_set(True)
bpy.context.view_layer.objects.active=o
s.unit_settings.system='METRIC'
s.unit_settings.scale_length=1
lo,hi=map(Vector,(np.min(o.bound_box,0),np.max(o.bound_box,0)))
base=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
m.transform(Matrix.Scale(9/o.dimensions.z,4) @ Matrix.Translation(-base))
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
bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.0025,margin_method='ADD')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.uv.select_overlap(extend=False)
bpy.ops.object.mode_set(mode='OBJECT')
print('uv2 overlap',sum(f.select for f in m.polygons),flush=True)
# Reserve separate cells for any self-overlapping faces.
bad=[f for f in m.polygons if f.select]
assert len(bad)<=64
for item in m.uv_layers.active.data:
    item.uv.y*=.93
for k,f in enumerate(bad):
    for idx,x,y in zip(f.loop_indices,[0,1,0],[0,0,1]):
        m.uv_layers.active.data[idx].uv=((k%32+.16+.68*x)/32,.93+(k//32+.16+.68*y)*.035)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.uv.select_overlap(extend=False)
bpy.ops.object.mode_set(mode='OBJECT')
assert not any(f.select for f in m.polygons)
m.uv_layers.active_index=0
m.uv_layers[0].active_render=True
bpy.ops.export_scene.gltf(filepath=out+'house.glb',use_selection=True,export_yup=True,export_format='GLB')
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
world=s.world.node_tree

from math import pi
def rgb(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def link(tree,a,b):
    tree.links.new(a,b)
# Hemisphere irradiance, calibrated to Three Lambert / pi.
bg=world.nodes.get('Background')
mix=world.nodes.new('ShaderNodeMixRGB')
mix.inputs[1].default_value=rgb('%06x'%8877398)
mix.inputs[2].default_value=rgb('e4eefc')
sep=world.nodes.new('ShaderNodeSeparateXYZ')
link(world,world.nodes.new('ShaderNodeTexCoord').outputs['Generated'],sep.inputs[0])
remap=world.nodes.new('ShaderNodeMapRange')
remap.inputs['From Min'].default_value=-1
link(world,sep.outputs['Z'],remap.inputs[0])
link(world,remap.outputs[0],mix.inputs[0])
link(world,mix.outputs[0],bg.inputs[0])
bg.inputs[1].default_value=1.06/pi
sun=bpy.data.lights.new('Bosque','SUN')
sun.energy=2.94
sun.color=rgb('ffe9c7')[:3]
sun.angle=.035
light=bpy.data.objects.new('Sun',sun)
s.collection.objects.link(light)
light.rotation_euler=Vector((-24,-18,31)).to_track_quat('Z','Y').to_euler()
tree=o.active_material.node_tree
coord=tree.nodes.new('ShaderNodeUVMap')
coord.uv_map='UVMap'
for node in tree.nodes:
    if node.type=='TEX_IMAGE': link(tree,coord.outputs[0],node.inputs[0])
    if node.type=='NORMAL_MAP': node.uv_map='UVMap'
m.uv_layers.active_index=1
target=tree.nodes.new('ShaderNodeTexImage')
tree.nodes.active=target
for res in (2048,4096):
    s.render.bake.margin=res//512
    for mode in ('AO','DIFFUSE'):
        im=bpy.data.images.new(mode,res,res,alpha=False,float_buffer=mode=="DIFFUSE")
        im.colorspace_settings.name='sRGB' if mode=='DIFFUSE' else 'Non-Color'
        target.image=im
        print(mode,res,flush=True)
        bpy.ops.object.bake(type=mode,uv_layer='Light',pass_filter={'DIRECT','INDIRECT','COLOR'},margin=res//512)
        print('sample',np.percentile(im.pixels[::71],[10,50,85,95]),flush=True)
        im.filepath_raw=out+mode+str(res)+'.png'
        im.file_format='PNG'
        im.save()
        bpy.data.images.remove(im)


