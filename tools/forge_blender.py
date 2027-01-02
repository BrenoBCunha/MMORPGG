"""Blender background worker for World Forge 3D library preparation (M2.7.3e-R3.1c).

Always invoke with:
  blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/forge_blender.py -- <job.json>

Never modifies source files. Supports .blend, .glb, .gltf, .fbx, .obj (and .zip archives
extracted read-only into a temporary directory).
"""
from pathlib import Path
import bpy, json, math, os, re, shutil, sys, tempfile, zipfile
import numpy as np
from mathutils import Matrix, Vector

HELPER_PATTERN = re.compile(
    r'(^|_)(ucx|ubx|usp|ucp|col|collision|collider|proxy|lod[1-9]|cage|helper|light|camera|backdrop|floor|ground_plane)($|_|\.)',
    re.IGNORECASE,
)


def parse_args():
    if '--' not in sys.argv:
        raise SystemExit('Missing -- <job.json> argument.')
    idx = sys.argv.index('--') + 1
    return json.loads(Path(sys.argv[idx]).read_text(encoding='utf-8'))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def extract_zip_if_needed(src_path: Path, tmp_dir: Path) -> list[Path]:
    if src_path.suffix.lower() != '.zip':
        return [src_path]
    extracted = []
    with zipfile.ZipFile(src_path) as z:
        for member in z.namelist():
            if member.endswith('/'):
                continue
            target = (tmp_dir / member).resolve()
            if tmp_dir.resolve() not in target.parents and target != tmp_dir.resolve():
                raise ValueError(f'Unsafe zip member path: {member}')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(member))
            extracted.append(target)
    # Prefer .blend if present, otherwise return supported 3D model files
    blends = [p for p in extracted if p.suffix.lower() == '.blend']
    if blends:
        return blends
    return [p for p in extracted if p.suffix.lower() in ('.glb', '.gltf', '.fbx', '.obj')]


def import_source_file(file_path: Path):
    ext = file_path.suffix.lower()
    if ext == '.blend':
        bpy.ops.wm.open_mainfile(filepath=str(file_path), load_ui=False)
    elif ext in ('.glb', '.gltf'):
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=str(file_path))
    elif ext == '.fbx':
        clear_scene()
        bpy.ops.import_scene.fbx(filepath=str(file_path))
    elif ext == '.obj':
        clear_scene()
        bpy.ops.wm.obj_import(filepath=str(file_path))
    else:
        raise ValueError(f'Unsupported format: {ext}')
    bpy.context.view_layer.update()


def is_exportable_mesh(obj) -> bool:
    if obj.type != 'MESH' or not obj.data or len(obj.data.polygons) == 0:
        return False
    if obj.hide_render:
        return False
    if HELPER_PATTERN.search(obj.name):
        return False
    return True


def root_group_key(obj, group_mode: str, single_file_stem: str) -> str:
    if group_mode == 'file':
        return single_file_stem
    if group_mode == 'collection':
        cols = [c.name for c in obj.users_collection if c.name != 'Scene Collection']
        if cols:
            return cols[0]
    # Default 'auto': group meshes that share a non-armature parent hierarchy, else individual mesh
    cur = obj
    while cur.parent is not None:
        if cur.parent.type in ('CAMERA', 'LIGHT', 'ARMATURE'):
            break
        cur = cur.parent
    return cur.name


def sanitize_name(name: str) -> str:
    clean = re.sub(r'[^A-Za-z0-9._-]+', '_', name.strip()).strip('._-')
    return clean or 'model'


def resize_image_deterministic(src_img, max_dim: int, is_data: bool, tmp_dir: Path, cache: dict):
    """Downscale image to <= max_dim preserving aspect ratio and deterministic bytes for atlas deduplication."""
    w, h = src_img.size[0], src_img.size[1]
    if w <= 0 or h <= 0:
        return None
    cache_key = (src_img.name, src_img.filepath, w, h, max_dim, is_data)
    if cache_key in cache:
        return cache[cache_key]

    if max(w, h) > max_dim:
        scale = max_dim / max(w, h)
        tw = max(1, int(round(w * scale)))
        th = max(1, int(round(h * scale)))
    else:
        tw, th = w, h

    work = src_img.copy()
    if work.size[0] != tw or work.size[1] != th:
        work.scale(tw, th)

    pixels = np.empty(tw * th * 4, dtype=np.float32)
    work.pixels.foreach_get(pixels)
    pixels = np.clip(pixels, 0.0, 1.0)
    has_alpha = bool(np.any(pixels[3::4] < 0.995))
    if not has_alpha:
        pixels[3::4] = 1.0

    # Quantize to 8-bit deterministically so identical atlases hash identically
    fresh_name = f'wf_tex_{len(cache)}_{tw}x{th}'
    fresh = bpy.data.images.new(fresh_name, width=tw, height=th, alpha=has_alpha, float_buffer=False)
    fresh.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
    fresh.pixels.foreach_set(pixels)
    out_png = tmp_dir / f'{fresh_name}.png'
    fresh.filepath_raw = str(out_png)
    fresh.file_format = 'PNG'
    fresh.save()
    bpy.data.images.remove(work)
    cache[cache_key] = fresh
    return fresh


def prepare_materials_for_objects(objs, max_tex_dim: int, tmp_dir: Path, tex_cache: dict):
    """Ensure every material uses clean glTF-compatible PBR textures <= max_tex_dim."""
    processed_mats = set()
    for obj in objs:
        for mat in obj.data.materials:
            if not mat or mat.name in processed_mats or not mat.node_tree:
                continue
            processed_mats.add(mat.name)
            tree = mat.node_tree
            # Replace EXR/oversized/packed TEX_IMAGEs with deterministic 8-bit <= max_tex_dim images
            for node in tree.nodes:
                if node.type != 'TEX_IMAGE' or not node.image:
                    continue
                img = node.image
                if img.size[0] <= 0 or img.size[1] <= 0:
                    continue
                is_data = img.colorspace_settings.name != 'sRGB'
                needs_rebuild = (
                    max(img.size[0], img.size[1]) > max_tex_dim
                    or img.is_float
                    or str(img.filepath).lower().endswith('.exr')
                    or img.file_format not in ('PNG', 'JPEG')
                )
                if needs_rebuild:
                    fresh = resize_image_deterministic(img, max_tex_dim, is_data, tmp_dir, tex_cache)
                    if fresh is not None:
                        node.image = fresh


def world_bounds(objs):
    all_pts = []
    for obj in objs:
        n = len(obj.data.vertices)
        if n == 0:
            continue
        arr = np.empty(3 * n, dtype=np.float32)
        obj.data.vertices.foreach_get('co', arr)
        m = np.array(obj.matrix_world, dtype=np.float64)
        pts = arr.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        all_pts.append(pts)
    if not all_pts:
        return None
    pts = np.concatenate(all_pts, axis=0)
    lo = pts.min(axis=0)
    hi = pts.max(axis=0)
    return lo, hi


def count_tris(objs) -> int:
    total = 0
    for obj in objs:
        obj.data.calc_loop_triangles()
        total += len(obj.data.loop_triangles)
    return total


def process_job(job: dict):
    source_path = Path(job['source']).resolve()
    out_dir = Path(job['outDir']).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    profile = job['profile']
    max_tex = int(job.get('maxTexture', 256 if profile == 'objects' else 2048))
    user_scale = float(job.get('scale', 1.0))
    group_mode = job.get('groupMode', 'auto')
    include_names = set(job.get('include') or [])
    max_models = int(job.get('limit', 0))
    dense_threshold = int(job.get('denseThreshold', 50000))
    optimize_dense = bool(job.get('optimizeDense', False))
    target_tris = int(job.get('targetTris', 12000))
    copyright_str = str(job.get('copyright', ''))
    image_format = str(job.get('imageFormat', 'AUTO'))
    jpeg_quality = int(job.get('jpegQuality', 85))

    results = []
    errors = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        try:
            files_to_import = extract_zip_if_needed(source_path, tmp_dir)
        except Exception as e:
            errors.append({'source': str(source_path), 'error': f'Failed to read archive: {e}'})
            Path(job['resultFile']).write_text(json.dumps({'results': results, 'errors': errors}, indent=2), encoding='utf-8')
            return

        if not files_to_import:
            errors.append({'source': str(source_path), 'error': 'No supported 3D files found.'})
            Path(job['resultFile']).write_text(json.dumps({'results': results, 'errors': errors}, indent=2), encoding='utf-8')
            return

        exported_count = 0
        used_filenames: set[str] = set()
        total_files = len(files_to_import)
        for file_idx, file_path in enumerate(files_to_import, start=1):
            if max_models and exported_count >= max_models:
                break
            try:
                import_source_file(file_path)
            except Exception as e:
                errors.append({'source': str(file_path), 'error': f'Import failed: {e}'})
                continue

            unit_scale = float(bpy.context.scene.unit_settings.scale_length or 1.0)
            total_scale = unit_scale * user_scale
            meshes = [o for o in bpy.context.scene.objects if is_exportable_mesh(o)]
            if not meshes:
                errors.append({'source': str(file_path), 'error': 'No exportable mesh objects found.'})
                continue

            # For single-model files (.glb/.gltf/.fbx/.obj with <=1 root or user forced 'file'), keep as 1 model
            groups: dict[str, list] = {}
            eff_mode = group_mode
            if eff_mode == 'auto' and file_path.suffix.lower() in ('.glb', '.gltf', '.fbx', '.obj'):
                # If all meshes belong to one root or it's a single-asset file, group by file
                roots = {root_group_key(o, 'auto', file_path.stem) for o in meshes}
                if len(roots) <= 1 or len(meshes) <= 6:
                    eff_mode = 'file'

            for obj in meshes:
                gkey = root_group_key(obj, eff_mode, file_path.stem)
                groups.setdefault(gkey, []).append(obj)

            tex_cache = {}
            sorted_groups = sorted(groups.items())
            if include_names:
                sorted_groups = [
                    (gkey, gobjs) for gkey, gobjs in sorted_groups
                    if gkey in include_names or sanitize_name(gkey) in include_names
                ]
            total_groups = len(sorted_groups)
            for group_idx, (gkey, group_objs) in enumerate(sorted_groups, start=1):
                if max_models and exported_count >= max_models:
                    break
                print(
                    'WF_PROGRESS ' + json.dumps({
                        'fileIndex': file_idx,
                        'fileTotal': total_files,
                        'groupIndex': group_idx,
                        'groupTotal': total_groups,
                        'model': gkey,
                    }, ensure_ascii=False),
                    flush=True,
                )

                # Duplicate objects into a clean export collection without touching originals
                clones = []
                for orig in group_objs:
                    c = orig.copy()
                    c.data = orig.data.copy()
                    # Strip armatures/modifiers that reference external rigs
                    for mod in list(c.modifiers):
                        if mod.type in ('ARMATURE', 'SUBSURF'):
                            c.modifiers.remove(mod)
                    c.vertex_groups.clear()
                    c.animation_data_clear()
                    # R3.1 inspectGlb allows at most TEXCOORD_0/1 and COLOR_0
                    while len(c.data.uv_layers) > 2:
                        c.data.uv_layers.remove(c.data.uv_layers[-1])
                    while len(c.data.color_attributes) > 1:
                        c.data.color_attributes.remove(c.data.color_attributes[-1])
                    bpy.context.scene.collection.objects.link(c)
                    mat_w = orig.matrix_world.copy()
                    c.parent = None
                    c.matrix_world = mat_w
                    clones.append(c)

                bpy.context.view_layer.update()
                bounds = world_bounds(clones)
                if bounds is None:
                    for c in clones:
                        bpy.data.objects.remove(c, do_unlink=True)
                    continue
                lo, hi = bounds
                size = hi - lo
                if float(np.max(size)) <= 1e-6:
                    for c in clones:
                        bpy.data.objects.remove(c, do_unlink=True)
                    continue

                # Center horizontally (X, Y in Blender -> X, Z in glTF) and place pivot at base (min Z = 0)
                pivot = Vector((float((lo[0] + hi[0]) * 0.5), float((lo[1] + hi[1]) * 0.5), float(lo[2])))
                norm_mat = Matrix.Scale(total_scale, 4) @ Matrix.Translation(-pivot)
                for c in clones:
                    c.matrix_world = norm_mat @ c.matrix_world
                bpy.context.view_layer.update()

                bpy.ops.object.select_all(action='DESELECT')
                for c in clones:
                    c.select_set(True)
                bpy.context.view_layer.objects.active = clones[0]
                bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

                src_tris = count_tris(clones)
                needs_opt = src_tris > dense_threshold
                optimized = False
                if optimize_dense and src_tris > target_tris:
                    ratio = max(0.01, min(0.99, target_tris / src_tris))
                    for c in clones:
                        c.data.calc_loop_triangles()
                        if len(c.data.loop_triangles) < 200:
                            continue
                        bpy.ops.object.select_all(action='DESELECT')
                        c.select_set(True)
                        bpy.context.view_layer.objects.active = c
                        mod = c.modifiers.new('Decimate', type='DECIMATE')
                        mod.decimate_type = 'COLLAPSE'
                        mod.ratio = ratio
                        mod.use_collapse_triangulate = True
                        bpy.ops.object.modifier_apply(modifier=mod.name)
                    optimized = True
                    # Re-ground pivot after decimation
                    bpy.context.view_layer.update()
                    b2 = world_bounds(clones)
                    if b2 is not None:
                        lo2, hi2 = b2
                        p2 = Vector((float((lo2[0] + hi2[0]) * 0.5), float((lo2[1] + hi2[1]) * 0.5), float(lo2[2])))
                        for c in clones:
                            c.matrix_world = Matrix.Translation(-p2) @ c.matrix_world
                        bpy.ops.object.select_all(action='DESELECT')
                        for c in clones:
                            c.select_set(True)
                        bpy.context.view_layer.objects.active = clones[0]
                        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

                prepare_materials_for_objects(clones, max_tex, tmp_dir, tex_cache)
                final_tris = count_tris(clones)
                b_final = world_bounds(clones)
                lo_f, hi_f = b_final
                dims_blender = hi_f - lo_f
                # Convert Blender (X, Y, Z) -> Three/glTF (X, Y=height, Z=depth)
                dims_gltf = [round(float(dims_blender[0]), 4), round(float(dims_blender[2]), 4), round(float(dims_blender[1]), 4)]

                safe_name = sanitize_name(gkey)
                if len(files_to_import) > 1 and eff_mode != 'file':
                    safe_name = sanitize_name(f'{file_path.stem}_{gkey}')
                base_safe = safe_name
                suffix_n = 2
                while safe_name.lower() in used_filenames:
                    safe_name = f'{base_safe}_{suffix_n}'
                    suffix_n += 1
                used_filenames.add(safe_name.lower())
                glb_path = out_dir / f'{safe_name}.glb'

                bpy.ops.object.select_all(action='DESELECT')
                for c in clones:
                    c.select_set(True)
                bpy.context.view_layer.objects.active = clones[0]

                export_kwargs = dict(
                    filepath=str(glb_path),
                    export_format='GLB',
                    use_selection=True,
                    export_yup=True,
                    export_apply=True,
                    export_animations=False,
                    export_skins=False,
                    export_morph=False,
                    export_cameras=False,
                    export_lights=False,
                    export_normals=True,
                    export_texcoords=True,
                    export_materials='EXPORT',
                    export_vertex_color='ACTIVE',
                    export_all_vertex_colors=False,
                    export_image_format=image_format,
                    export_jpeg_quality=jpeg_quality,
                    export_copyright=copyright_str,
                )
                try:
                    bpy.ops.export_scene.gltf(**export_kwargs)
                except Exception as e:
                    errors.append({'source': str(file_path), 'model': gkey, 'error': f'Export failed: {e}'})
                else:
                    results.append({
                        'name': gkey,
                        'file': str(glb_path),
                        'sourceFile': str(file_path.name),
                        'meshCount': len(clones),
                        'sourceTriangles': src_tris,
                        'triangles': final_tris,
                        'needsOptimization': needs_opt,
                        'optimized': optimized,
                        'dimensions': dims_gltf,
                    })
                    exported_count += 1

                # Clean up temporary clones
                for c in clones:
                    mesh_data = c.data
                    bpy.data.objects.remove(c, do_unlink=True)
                    if mesh_data.users == 0:
                        bpy.data.meshes.remove(mesh_data)

    Path(job['resultFile']).write_text(json.dumps({'results': results, 'errors': errors}, indent=2), encoding='utf-8')


if __name__ == '__main__':
    process_job(parse_args())
