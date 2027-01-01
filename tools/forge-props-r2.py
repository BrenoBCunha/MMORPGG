"""Prepare lightweight retro-styled 3D GLBs for World Forge (M2.7.3e-R2).

Reads untouched original sources from local-assets/environment/sources/ and exports
normalized 3D GLBs with <=256x256 textures to public/forge/props/ without altering
public/pinavia/village.json or any existing Depth Impostor asset.

Run:
  & 'D:/Blender 5.3/blender.exe' -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/forge-props-r2.py
Optional: pass --preview <dir> to also render isometric 0 deg and 120 deg comparison PNGs.
"""
from pathlib import Path
import bpy, json, math, sys, tempfile, zipfile, base64, struct
import numpy as np
from mathutils import Matrix, Vector

repo = Path(__file__).resolve().parents[1]
src = repo / 'local-assets' / 'environment' / 'sources'
lib = json.loads((repo / 'local-assets' / 'm2511' / 'library.json').read_text(encoding='utf-8'))
vmeta = json.loads((repo / 'src' / 'data' / 'regions' / 'village.json').read_text(encoding='utf-8'))
out_dir = repo / 'public' / 'forge' / 'props'
out_dir.mkdir(parents=True, exist_ok=True)

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
preview_dir = Path(args[args.index('--preview') + 1]) if '--preview' in args else None
if preview_dir:
    preview_dir.mkdir(parents=True, exist_ok=True)
    vpack = json.loads((repo / 'public' / 'pinavia' / 'village.json').read_text(encoding='utf-8'))

# (id, source_key, mesh_index, target_tris_or_None, tex_size)
# Medieval 50 meshes (5000 tris) use unwelded UV islands where collapse decimation tears faces;
# keeping native 5000 tris matches the 7 existing 3D props while 256x256 textures cut file size ~70%.
TARGETS = [
    ('Well',  'Well',                 0, None, 256),
    ('Stall', 'MarketStall',          0, None, 256),
    ('Wood',  'Firewood',             0, None, 256),
    ('Bale',  'HayBale',              0, None, 256),
    ('Cart',  'modular_wooden_carts', 2, 3600, 256),
    ('Log',   'dead_tree_trunk_2k',   0, 1600, 256),
]

# R3 reuses the same pipeline. Export only the two approved rock variants.
if '--rocks' in args:
    TARGETS = [
        ('Stone', 'rock_moss_set_01_2k', 2, 2400, 256),
        ('Moss', 'rock_moss_set_01_2k', 0, 3200, 256),
    ]

rock_balls = {}

def rock_proxy(obj):
    # Fit overlapping interior spheres offline. Runtime uses only centers/radii.
    lo, hi = Vector(obj.bound_box[0]), Vector(obj.bound_box[6])
    center = (lo + hi) * .5
    samples = []
    for i in range(1, 16):
        for j in range(1, 16):
            for k in range(1, 16):
                p = lo + Vector(((hi.x-lo.x)*i, (hi.y-lo.y)*j, (hi.z-lo.z)*k))/16
                ok, hit, normal, _ = obj.closest_point_on_mesh(p)
                if ok and (p-hit).dot(normal)<0 and (p-hit).length > .04:
                    rays = [Vector(axis)*sign for axis in ((1,0,0),(0,1,0),(0,0,1)) for sign in (-1,1)]
                    if all(obj.ray_cast(p, ray)[2].dot(ray)>0 for ray in rays):
                        samples.append((p-center, (p-hit).length*.995))
    balls = []
    for _ in range(12):
        def gain(v):
            p, radius = v
            return min([radius]+[(p-q).length+radius-r for q,r in balls])
        best = max(samples, key=gain)
        if gain(best) < .04:
            break
        balls.append(best)
    return [[round(c,5) for c in (p.x,p.z,-p.y,r)] for p,r in balls]

def load_source(data, tmp):
    p = src / data['path']
    if 'license' in data:
        p = Path(tmp) / 'object.glb'
        with zipfile.ZipFile(src / 'props' / 'Medieval_50_GLB.zip') as z:
            p.write_bytes(z.read(data['path']))
    if p.suffix == '.zip':
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                assert Path(tmp).resolve() in (Path(tmp) / n).resolve().parents
                z.extract(n, tmp)
                if n.endswith('.blend'):
                    blend = Path(tmp) / n
        bpy.ops.wm.open_mainfile(filepath=str(blend), load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(p))
    bpy.context.view_layer.update()
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']

def resize_image_fresh(src_img, name, tex_size, is_data, tmp):
    """Create a brand-new 8-bit image resized to <= tex_size so glTF never reuses original packed blobs."""
    w, h = src_img.size[0], src_img.size[1]
    if w == 0 or h == 0:
        return src_img
    scale_copy = src_img.copy()
    tw, th = min(w, tex_size), min(h, tex_size)
    if w != tw or h != th:
        scale_copy.scale(tw, th)
    pixels = np.empty(tw * th * 4, dtype=np.float32)
    scale_copy.pixels.foreach_get(pixels)
    pixels = np.clip(pixels, 0.0, 1.0)
    # Keep alpha=1.0 for opaque maps
    pixels[3::4] = 1.0
    fresh = bpy.data.images.new(name, width=tw, height=th, alpha=False, float_buffer=False)
    fresh.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
    fresh.pixels.foreach_set(pixels)
    out_file = Path(tmp) / f'{name}.png'
    fresh.filepath_raw = str(out_file)
    fresh.file_format = 'PNG'
    fresh.save()
    bpy.data.images.remove(scale_copy)
    return fresh

def rebuild_gltf_pbr_textures(obj, key, tex_size, tmp):
    """Replace every TEX_IMAGE in object's active material(s) with a fresh 256x256 image."""
    for m_idx, mat in enumerate(obj.data.materials):
        if not mat or not mat.node_tree:
            continue
        tree = mat.node_tree
        replaced = {}
        for node in tree.nodes:
            if node.type != 'TEX_IMAGE' or not node.image:
                continue
            orig = node.image
            if orig.name not in replaced:
                is_data = orig.colorspace_settings.name != 'sRGB'
                safe = f'{key}_{m_idx}_{len(replaced)}'
                replaced[orig.name] = resize_image_fresh(orig, safe, tex_size, is_data, tmp)
            node.image = replaced[orig.name]

def build_polyhaven_pbr(obj, key, tex_size, tmp):
    """Build clean Principled BSDF for Poly Haven asset with 256x256 Base Color, Roughness, Normal."""
    imgs = {i.name.lower(): i for i in bpy.data.images if i.source == 'FILE' and i.size[0] > 0}
    diff = next((v for k, v in imgs.items() if 'diff' in k), None)
    rough = next((v for k, v in imgs.items() if 'rough' in k), None)
    nor = next((v for k, v in imgs.items() if 'nor' in k), None)
    mat = bpy.data.materials.new(f'{key}_PBR')
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    bsdf = tree.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Roughness'].default_value = 0.9
    tree.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    if diff:
        t = tree.nodes.new('ShaderNodeTexImage')
        t.image = resize_image_fresh(diff, f'{key}_diff', tex_size, False, tmp)
        tree.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    if rough:
        t = tree.nodes.new('ShaderNodeTexImage')
        t.image = resize_image_fresh(rough, f'{key}_rough', tex_size, True, tmp)
        tree.links.new(t.outputs['Color'], bsdf.inputs['Roughness'])
    if nor:
        t = tree.nodes.new('ShaderNodeTexImage')
        t.image = resize_image_fresh(nor, f'{key}_nor', tex_size, True, tmp)
        nmap = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(t.outputs['Color'], nmap.inputs['Color'])
        tree.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    obj.data.materials.clear()
    obj.data.materials.append(mat)

def normalize_mesh(obj, height):
    """Center XZ on 0, rest base on Z=0, and scale uniformly to exact target height."""
    bpy.context.view_layer.update()
    a = np.empty(3 * len(obj.data.vertices), 'f')
    obj.data.vertices.foreach_get('co', a)
    m = np.array(obj.matrix_world)
    pts = a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    size = np.ptp(pts, axis=0)
    k = height / size[2]
    pivot = pts.min(0) + size * [0.5, 0.5, 0.0]
    obj.matrix_world = Matrix.Scale(k, 4) @ Matrix.Translation(-Vector(pivot)) @ obj.matrix_world
    bpy.context.view_layer.update()
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def render_iso(obj, out_path, yaw_deg=0):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.render.film_transparent = True
    scene.render.resolution_x = 320
    scene.render.resolution_y = 320
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = -0.13

    world = bpy.data.worlds.new('IsoWorld')
    scene.world = world
    bg = world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.89, 0.93, 0.99, 1.0)
    bg.inputs[1].default_value = 0.29

    sun_data = bpy.data.lights.new('Sun', type='SUN')
    sun_data.energy = 3.12
    sun_data.color = (1.0, 0.902, 0.769)
    sun_obj = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (-Vector((-24, -18, 31))).to_track_quat('-Z', 'Y').to_euler()

    orig_mode = obj.rotation_mode
    orig_rot = obj.rotation_euler.copy()
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler.z = math.radians(yaw_deg)
    bpy.context.view_layer.update()

    a = np.empty(3 * len(obj.data.vertices), 'f')
    obj.data.vertices.foreach_get('co', a)
    m = np.array(obj.matrix_world)
    pts = a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]

    cam_data = bpy.data.cameras.new('IsoCam')
    cam_data.type = 'ORTHO'
    cam_obj = bpy.data.objects.new('IsoCam', cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    rot = (-Vector((1, -1, 1))).to_track_quat('-Z', 'Y')
    cam_obj.rotation_euler = rot.to_euler()
    proj = pts @ np.array(rot.to_matrix())
    lo, hi = proj.min(0), proj.max(0)
    cx, cy, _ = (hi + lo) / 2
    cam_obj.location = rot @ Vector((cx, cy, 40))
    cam_data.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.18

    scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)

    obj.rotation_mode = orig_mode
    obj.rotation_euler = orig_rot
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.objects.remove(sun_obj, do_unlink=True)
    bpy.data.worlds.remove(world, do_unlink=True)

def inspect_exported_glb(path):
    raw = path.read_bytes()
    c0_len, _ = struct.unpack_from('<II', raw, 12)
    j = json.loads(raw[20:20 + c0_len].decode('utf-8'))
    bin_data = raw[20 + c0_len + 8:]
    tris = 0
    for mesh in j.get('meshes', []):
        for p in mesh.get('primitives', []):
            acc = j['accessors'][p['indices']] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]
            tris += acc['count'] // 3
    imgs = []
    for img in j.get('images', []):
        bv = j['bufferViews'][img['bufferView']]
        blob = bin_data[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        mime = img.get('mimeType', '')
        dims = None
        if mime == 'image/png' and blob[:8] == b'\x89PNG\r\n\x1a\n':
            dims = list(struct.unpack_from('>II', blob, 16))
        elif mime == 'image/jpeg':
            i = 2
            while i < len(blob):
                if blob[i] != 0xFF:
                    break
                mk = blob[i + 1]
                if mk in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack_from('>HH', blob, i + 5)
                    dims = [w, h]
                    break
                i += 2 + struct.unpack_from('>H', blob, i + 2)[0]
        imgs.append({'mime': mime, 'dims': dims, 'bytes': bv['byteLength']})
    return {'bytes': len(raw), 'tris': tris, 'materials': len(j.get('materials', [])), 'images': imgs}

report = []
for key, src_key, idx, target_tris, tex_size in TARGETS:
    meta = vmeta['outdoors'][key]
    height = meta['height']
    data = lib[src_key]
    with tempfile.TemporaryDirectory() as tmp:
        objs = load_source(data, tmp)
        orig = objs[idx]
        mat_world = orig.matrix_world.copy()
        for o in list(bpy.data.objects):
            if o != orig:
                bpy.data.objects.remove(o, do_unlink=True)
        orig.parent = None
        orig.matrix_world = mat_world

        normalize_mesh(orig, height)
        orig_tris = len(orig.data.loop_triangles)

        if target_tris and orig_tris > target_tris:
            mod = orig.modifiers.new('Decimate', type='DECIMATE')
            mod.decimate_type = 'COLLAPSE'
            mod.ratio = target_tris / orig_tris
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
            # Re-normalize after decimation to guarantee exact target height and ground pivot
            normalize_mesh(orig, height)

        if '--rocks' in args:
            rock_balls[key] = rock_proxy(orig)
        if data['path'].endswith('.zip'):
            build_polyhaven_pbr(orig, key, tex_size, tmp)
        else:
            rebuild_gltf_pbr_textures(orig, key, tex_size, tmp)

        # Purge all unused meshes, materials, and original high-res images
        for _ in range(3):
            bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

        glb_path = out_dir / f'{key}.glb'
        bpy.ops.export_scene.gltf(
            filepath=str(glb_path),
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_image_format='JPEG',
            export_jpeg_quality=85,
            export_normals=True,
            export_texcoords=True,
            export_materials='EXPORT',
        )

        # Final physical dimensions
        a = np.empty(3 * len(orig.data.vertices), 'f')
        orig.data.vertices.foreach_get('co', a)
        final_xyz = np.ptp(a.reshape(-1, 3), axis=0)[[0, 2, 1]].tolist()
        glb_info = inspect_exported_glb(glb_path)

        if preview_dir:
            render_iso(orig, preview_dir / f'{key}_final_0.png', 0)
            render_iso(orig, preview_dir / f'{key}_final_120.png', 120)

        entry = {
            'id': key,
            'orig_tris': orig_tris,
            'final_tris': glb_info['tris'],
            'glb_bytes': glb_info['bytes'],
            'materials': glb_info['materials'],
            'images': glb_info['images'],
            'target_xyz': [round(x, 3) for x in meta['xyz']],
            'final_xyz': [round(x, 3) for x in final_xyz],
        }
        report.append(entry)
        print('EXPORTED', entry, flush=True)

if preview_dir:
    (preview_dir / 'final_report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
if rock_balls:
    (repo/'src/data/regions/rock-bounds.json').write_text(json.dumps(rock_balls)+'\n',encoding='utf8')
print('ALL DONE')
