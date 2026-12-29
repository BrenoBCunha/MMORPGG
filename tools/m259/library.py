"""Prepare a Blender review file, using the same six 128px materials as the lab."""
import bpy
from pathlib import Path
out=Path('local-assets/m259').resolve()
bpy.ops.wm.open_mainfile(filepath=str(out/'Modulos.blend'),use_scripts=False)
for mat in bpy.data.materials:
    if not mat.users:continue
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(out/(mat.name+'128.png')))
    tex.image.pack()
    tex.interpolation='Closest'
    tex.location=(-660,220)
    color=tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name='Color'
    color.location=(-660,-120)
    mix=tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=1
    mix.location=(-320,240)
    tree.links.new(tex.outputs[0],mix.inputs[1])
    tree.links.new(color.outputs[0],mix.inputs[2])
    tree.links.new(mix.outputs[0],bs.inputs[0])
bpy.context.scene.unit_settings.system='METRIC'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.region_3d.view_location=(25,0,3)
            v.region_3d.view_distance=49
            v.shading.color_type='TEXTURE'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Pinavia-M259-Modulos.blend'))
bpy.ops.wm.open_mainfile(filepath=str(out/'Pinavia-M259-Modulos.blend'),use_scripts=False)
assert len(bpy.context.scene.objects)==5 and sum(bool(im.packed_file) for im in bpy.data.images)==6
print('5 structures, 6 packed maps')
