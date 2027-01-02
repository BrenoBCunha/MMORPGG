#!/usr/bin/env python3
"""World Forge 3D Library Preparation Pipeline (M2.7.3e-R3.1c).

External CLI tool (Python 3.12+ stdlib + Blender in background) that converts
.blend, .glb/.gltf, .fbx, .obj (and .zip archives containing them) into
World Forge R3.1-compatible static GLBs, inventories, and deduplicated
`world-forge-glb-v1` library archives.

Zero external Python dependencies. Never modifies or duplicates source files.
"""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

FORMAT_ID = 'world-forge-glb-v1'
MAX_GLB_BYTES = 16 * 1024 * 1024
MAX_LIBRARY_MODELS = 128
MAX_LIBRARY_BYTES = 96 * 1024 * 1024
MAX_BATCH_BYTES = 64 * 1024 * 1024
MAX_TRIANGLES = 200_000
MAX_VERTICES = 600_000
MAX_PRIMITIVES = 128
MAX_NODES = 256
MAX_MESHES = 128
MAX_IMAGES = 16
MAX_TEXTURES = 32
MAX_MATERIALS = 64
MAX_IMAGE_DIM = 2048
MAX_TOTAL_PIXELS = 16_777_216
ALLOWED_EXTENSIONS = {
    'KHR_materials_specular',
    'KHR_materials_unlit',
    'KHR_texture_transform',
    'KHR_materials_ior',
}
FORBIDDEN_KEYS = {'__proto__', 'prototype', 'constructor', 'uri', 'sparse', 'skin', 'weights', 'targets', 'camera'}
PRIVATE_PATTERN = re.compile(r'animpic|private only|pendente', re.IGNORECASE)
SUPPORTED_INPUT_EXTS = {'.blend', '.glb', '.gltf', '.fbx', '.obj', '.zip'}

PROFILES = {
    'objects': {
        'section': 'prop',
        'maxTexture': 256,
        'imageFormat': 'AUTO',
        'jpegQuality': 85,
        'denseThreshold': 50000,
        'targetTris': 12000,
    },
    'rocks': {
        'section': 'rock',
        'maxTexture': 2048,
        'imageFormat': 'JPEG',
        'jpegQuality': 85,
        'denseThreshold': 50000,
        'targetTris': 16000,
    },
}


class GlbValidationError(ValueError):
    """Raised when a GLB violates the World Forge R3.1 static subset."""


def _require(ok: bool, message: str = 'GLB inválido ou incompatível.'):
    if not ok:
        raise GlbValidationError(message)


def _check_json_tree(value, depth: int = 0):
    _require(depth < 32, 'Profundidade JSON excedida.')
    if isinstance(value, float):
        _require(math.isfinite(value), 'Número não finito no GLB.')
    if isinstance(value, list):
        for item in value:
            _check_json_tree(item, depth + 1)
    elif isinstance(value, dict):
        for k, v in value.items():
            _require(k not in FORBIDDEN_KEYS, f'Atributo incompatível com GLB estático: {k}.')
            if k == 'extensions':
                _require(isinstance(v, dict) and all(ext in ALLOWED_EXTENSIONS for ext in v.keys()),
                         'Extensão GLB não suportada.')
            _check_json_tree(v, depth + 1)


def _image_dimensions(blob: bytes, mime: str) -> tuple[int, int]:
    if mime == 'image/png':
        _require(len(blob) >= 24 and blob[:8] == b'\x89PNG\r\n\x1a\n' and blob[12:16] == b'IHDR',
                 'PNG inválido.')
        w, h = struct.unpack_from('>II', blob, 16)
        return w, h
    _require(mime == 'image/jpeg' and len(blob) >= 4 and blob[:2] == b'\xff\xd8',
             'Use PNG ou JPEG incorporado.')
    i = 2
    while i + 9 < len(blob):
        _require(blob[i] == 0xFF, 'Marcador JPEG inválido.')
        i += 1
        marker = blob[i]
        i += 1
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack_from('>HH', blob, i + 3)
            return w, h
        size = struct.unpack_from('>H', blob, i)[0]
        _require(size >= 2, 'Segmento JPEG inválido.')
        i += size
    raise GlbValidationError('JPEG inválido.')


def inspect_glb_r31(raw: bytes) -> dict:
    """Strict Python mirror of src/forge/glb.ts `inspectGlb`."""
    n = len(raw)
    _require(n >= 32 and n <= MAX_GLB_BYTES, 'Use GLB 2.0 de até 16 MiB.')
    magic, version, total_len, json_len, json_type = struct.unpack_from('<5I', raw, 0)
    _require(magic == 0x46546C67 and version == 2 and total_len == n and json_type == 0x4E4F534A,
             'Cabeçalho GLB 2.0 inválido.')
    start = 28 + json_len
    _require(json_len <= (1 << 20) and json_len % 4 == 0 and start < n, 'Chunk JSON inválido.')
    bin_len, bin_type = struct.unpack_from('<II', raw, 20 + json_len)
    _require(bin_type == 0x004E4942 and bin_len % 4 == 0 and start + bin_len == n, 'Chunk BIN inválido.')

    try:
        doc = json.loads(raw[20:20 + json_len].decode('utf-8'))
    except Exception as exc:
        raise GlbValidationError(f'JSON inválido no GLB: {exc}') from exc
    _check_json_tree(doc)

    asset = doc.get('asset') or {}
    buffers = doc.get('buffers')
    buffer_views = doc.get('bufferViews')
    accessors = doc.get('accessors')
    nodes = doc.get('nodes')
    meshes = doc.get('meshes')
    scenes = doc.get('scenes')
    images = doc.get('images', [])
    textures = doc.get('textures', [])
    materials = doc.get('materials', [])
    samplers = doc.get('samplers', [])

    for lst in (buffers, buffer_views, accessors, nodes, meshes, scenes, images, textures, materials, samplers):
        _require(isinstance(lst, list), 'Estrutura GLB incompleta.')

    exts_used = list(doc.get('extensionsUsed') or []) + list(doc.get('extensionsRequired') or [])
    _require(
        asset.get('version') == '2.0'
        and not doc.get('animations')
        and not doc.get('skins')
        and not doc.get('cameras')
        and all(e in ALLOWED_EXTENSIONS for e in exts_used)
        and len(buffers) == 1
        and len(scenes) == 1
        and doc.get('scene', 0) == 0
        and len(nodes) <= MAX_NODES
        and len(meshes) <= MAX_MESHES
        and len(images) <= MAX_IMAGES
        and len(textures) <= MAX_TEXTURES
        and len(materials) <= MAX_MATERIALS,
        'Use uma cena estática sem rig, câmeras ou animações.',
    )

    buf_len = buffers[0].get('byteLength')
    _require(isinstance(buf_len, int) and bin_len - 4 < buf_len <= bin_len, 'Tamanho de buffer inválido.')

    for bv in buffer_views:
        off = bv.get('byteOffset', 0)
        blen = bv.get('byteLength')
        _require(bv.get('buffer') == 0 and isinstance(off, int) and off >= 0 and isinstance(blen, int) and blen > 0
                 and off + blen <= buf_len, 'BufferView fora dos limites.')
        if 'byteStride' in bv:
            bs = bv['byteStride']
            _require(isinstance(bs, int) and 4 <= bs <= 252 and bs % 4 == 0, 'byteStride inválido.')

    unit_map = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    width_map = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    budget = 0
    rows = []
    for a in accessors:
        bv_idx = a.get('bufferView')
        unit = unit_map.get(a.get('componentType'))
        width = width_map.get(a.get('type'))
        count = a.get('count')
        off = a.get('byteOffset', 0)
        _require(unit is not None and width is not None and isinstance(bv_idx, int) and 0 <= bv_idx < len(buffer_views)
                 and isinstance(count, int) and count > 0 and isinstance(off, int) and off >= 0, 'Accessor inválido.')
        bv = buffer_views[bv_idx]
        stride = bv.get('byteStride', width * unit)
        base = start + bv.get('byteOffset', 0) + off
        budget += count * width
        _require(budget <= 6_000_000 and base % unit == 0 and stride >= width * unit
                 and off + (count - 1) * stride + width * unit <= bv['byteLength'], 'Accessor fora do bufferView.')
        rows.append((base, stride, unit))

    triangles = 0
    parts = 0
    vertices = 0
    visited = set()

    def visit(node_idx: int):
        nonlocal triangles, parts, vertices
        _require(isinstance(node_idx, int) and 0 <= node_idx < len(nodes) and node_idx not in visited, 'Grafo de nós inválido.')
        visited.add(node_idx)
        node = nodes[node_idx]
        for k, cnt in (('matrix', 16), ('rotation', 4), ('scale', 3), ('translation', 3)):
            if k in node:
                arr = node[k]
                _require(isinstance(arr, list) and len(arr) == cnt and all(isinstance(x, (int, float)) and math.isfinite(x) for x in arr),
                         f'Transformação {k} inválida.')
        if 'mesh' in node:
            m_idx = node['mesh']
            _require(isinstance(m_idx, int) and 0 <= m_idx < len(meshes), 'Índice de malha inválido.')
            for prim in meshes[m_idx].get('primitives', []):
                parts += 1
                pos_idx = prim.get('attributes', {}).get('POSITION')
                _require(parts <= MAX_PRIMITIVES and prim.get('mode', 4) == 4 and isinstance(pos_idx, int)
                         and 0 <= pos_idx < len(accessors), 'Primitiva inválida.')
                pos = accessors[pos_idx]
                _require(pos['type'] == 'VEC3' and pos['componentType'] == 5126, 'POSITION inválido.')
                if 'material' in prim:
                    _require(isinstance(prim['material'], int) and 0 <= prim['material'] < len(materials), 'Material inválido.')
                vertices += pos['count']
                _require(vertices <= MAX_VERTICES, 'Limite de vértices excedido.')
                for attr_k, attr_a in prim['attributes'].items():
                    _require(re.match(r'^(POSITION|NORMAL|TANGENT|TEXCOORD_[01]|COLOR_0)$', attr_k) is not None
                             and isinstance(attr_a, int) and 0 <= attr_a < len(accessors)
                             and accessors[attr_a]['count'] == pos['count'], f'Atributo inválido: {attr_k}.')
                if 'indices' in prim:
                    idx_a = prim['indices']
                    _require(isinstance(idx_a, int) and 0 <= idx_a < len(accessors), 'Accessor de índices inválido.')
                    cnt = accessors[idx_a]['count']
                else:
                    cnt = pos['count']
                _require(cnt % 3 == 0, 'Primitiva não triangular.')
                triangles += cnt // 3
                _require(triangles <= MAX_TRIANGLES, 'Limite de 200 mil triângulos por modelo.')
        for child in node.get('children', []):
            visit(child)

    for n_idx in scenes[0].get('nodes', []):
        visit(n_idx)
    _require(triangles > 0 and len(visited) == len(nodes), 'Cena sem triângulos ou nós órfãos.')

    pixels = 0
    ranges = []
    image_resolutions = []
    for im in images:
        bv_idx = im.get('bufferView')
        _require(isinstance(bv_idx, int) and 0 <= bv_idx < len(buffer_views), 'Imagem sem bufferView.')
        bv = buffer_views[bv_idx]
        offset = start + bv.get('byteOffset', 0)
        length = bv['byteLength']
        w, h = _image_dimensions(raw[offset:offset + length], im.get('mimeType', ''))
        pixels += w * h
        _require(w > 0 and h > 0 and max(w, h) <= MAX_IMAGE_DIM and pixels <= MAX_TOTAL_PIXELS,
                 f'Textura inválida ou acima de 2048 px ({w}x{h}).')
        image_resolutions.append([w, h])
        entry = {'offset': offset, 'length': length, 'mime': im['mimeType']}
        if entry not in ranges:
            ranges.append(entry)

    ranges.sort(key=lambda r: r['offset'])
    for i in range(1, len(ranges)):
        _require(ranges[i]['offset'] >= ranges[i - 1]['offset'] + ranges[i - 1]['length'], 'Imagens sobrepostas no buffer.')

    return {
        'id': 'glb-' + hashlib.sha256(raw).hexdigest(),
        'bytes': n,
        'triangles': triangles,
        'vertices': vertices,
        'primitives': parts,
        'materials': len(materials),
        'images': len(images),
        'maxTextureDim': max((max(wh) for wh in image_resolutions), default=0),
        'resolutions': image_resolutions,
        'copyright': str(asset.get('copyright', '')),
        'ranges': ranges,
    }


def is_restricted_entry(author: str, origin: str, license_str: str, copyright_str: str, private_flag: bool) -> bool:
    if private_flag:
        return True
    combined = f'{author} {origin} {license_str} {copyright_str}'
    return bool(PRIVATE_PATTERN.search(combined))


def pack_world_forge_library(entries: list[dict], out_path: Path, allow_sharding: bool = True) -> list[dict]:
    """Pack validated shareable GLBs into one or more `world-forge-glb-v1` JSON archives.

    Preserves exact R3.1 limits (128 models / 96 MiB raw GLBs per archive) and blocks
    any private or unconfirmed-license model from being exported.
    """
    shareable = []
    skipped_private = []
    for item in entries:
        if not item.get('valid'):
            continue
        meta = item['meta']
        restricted = item.get('restricted', False)
        if not meta.get('share') or restricted or PRIVATE_PATTERN.search(item.get('copyright', '')):
            skipped_private.append(item['name'])
            continue
        shareable.append(item)

    if not shareable:
        return []

    # Partition into shards that strictly obey <= 128 models and <= 96 MiB raw GLBs
    shards: list[list[dict]] = []
    cur: list[dict] = []
    cur_bytes = 0
    for item in shareable:
        sz = item['bytes']
        if cur and (len(cur) >= MAX_LIBRARY_MODELS or cur_bytes + sz > MAX_LIBRARY_BYTES):
            if not allow_sharding:
                raise ValueError('Biblioteca excede 128 modelos ou 96 MiB.')
            shards.append(cur)
            cur = []
            cur_bytes = 0
        cur.append(item)
        cur_bytes += sz
    if cur:
        shards.append(cur)

    written = []
    for shard_idx, shard_items in enumerate(shards, start=1):
        archive = {'format': FORMAT_ID, 'entries': [], 'blocks': {}}
        seen_ids = set()
        raw_total = 0
        for item in shard_items:
            raw = Path(item['glb']).read_bytes()
            info = inspect_glb_r31(raw)
            gid = info['id']
            if gid in seen_ids:
                continue
            seen_ids.add(gid)
            raw_total += len(raw)
            parts = []
            pos = 0
            for r in [*info['ranges'], {'offset': len(raw), 'length': 0}]:
                for end in (r['offset'], r['offset'] + r['length']):
                    if end == pos:
                        continue
                    chunk = raw[pos:end]
                    h = hashlib.sha256(chunk).hexdigest()
                    if h not in archive['blocks']:
                        archive['blocks'][h] = base64.b64encode(chunk).decode('ascii')
                    parts.append(h)
                    pos = end
            archive['entries'].append({'id': gid, 'meta': item['meta'], 'parts': parts})

        target = out_path if len(shards) == 1 else out_path.with_name(f'{out_path.stem}-part{shard_idx}{out_path.suffix}')
        target.parent.mkdir(parents=True, exist_ok=True)
        encoded = json.dumps(archive, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        target.write_bytes(encoded)
        dedup_bin = sum(len(base64.b64decode(b)) for b in archive['blocks'].values())
        written.append({
            'file': str(target),
            'models': len(archive['entries']),
            'rawGlbBytes': raw_total,
            'dedupBinaryBytes': dedup_bin,
            'archiveJsonBytes': len(encoded),
            'uniqueBlocks': len(archive['blocks']),
            'skippedPrivate': len(skipped_private),
        })
    return written


def find_blender(explicit: str | None = None) -> str:
    if explicit and Path(explicit).exists():
        return str(Path(explicit).resolve())
    env = os.environ.get('BLENDER_PATH')
    if env and Path(env).exists():
        return str(Path(env).resolve())
    candidates = [
        r'D:\Blender 5.3\blender.exe',
        r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe',
        r'C:\Program Files\Blender Foundation\Blender 4.3\blender.exe',
        r'C:\Program Files\Blender Foundation\Blender 4.2\blender.exe',
    ]
    for c in candidates:
        if Path(c).exists():
            return c
    found = shutil.which('blender')
    if found:
        return found
    raise FileNotFoundError('Blender não encontrado. Informe --blender <caminho-para-blender.exe>.')


def discover_inputs(input_path: Path) -> list[Path]:
    if input_path.is_file():
        return [input_path]
    files = []
    for p in sorted(input_path.rglob('*')):
        if p.is_file() and p.suffix.lower() in SUPPORTED_INPUT_EXTS:
            files.append(p)
    return files


def source_fingerprint(p: Path, options_key: dict) -> str:
    st = p.stat()
    payload = json.dumps({
        'path': str(p.resolve()),
        'size': st.st_size,
        'mtime_ns': st.st_mtime_ns,
        'options': options_key,
    }, sort_keys=True).encode('utf-8')
    return hashlib.sha256(payload).hexdigest()


def run_pipeline(args: argparse.Namespace) -> dict:
    input_path = Path(args.input).resolve()
    if not input_path.exists():
        raise FileNotFoundError(f'Entrada não encontrada: {input_path}')

    prof = PROFILES[args.profile]
    section = prof['section']
    max_tex = args.max_texture if args.max_texture is not None else prof['maxTexture']
    image_format = args.image_format or prof['imageFormat']
    dense_threshold = args.dense_threshold if args.dense_threshold is not None else prof['denseThreshold']
    target_tris = args.target_tris if args.target_tris is not None else prof['targetTris']

    restricted = is_restricted_entry(args.author, args.origin, args.license, '', args.private)
    share = bool(args.share and not restricted and args.author.strip() and args.origin.strip() and args.license.strip())
    if args.share and not share:
        print('AVISO: --share ignorado porque o pacote é privado ou faltam autoria/origem/licença.', file=sys.stderr)

    copyright_str = (
        f'{args.author or "Private"} - private only'
        if restricted
        else f'{args.author} - {args.origin} - {args.license}'.strip(' -')
    )

    out_root = Path(args.output).resolve()
    glb_dir = out_root / 'glb'
    glb_dir.mkdir(parents=True, exist_ok=True)
    cache_path = out_root / '.prepare-cache.json'
    cache = json.loads(cache_path.read_text(encoding='utf-8')) if (cache_path.exists() and not args.force) else {}

    options_key = {
        'profile': args.profile,
        'maxTexture': max_tex,
        'scale': args.scale,
        'groupMode': args.group_mode,
        'include': sorted(args.include or []),
        'limit': args.limit,
        'denseThreshold': dense_threshold,
        'optimizeDense': args.optimize_dense,
        'targetTris': target_tris,
        'imageFormat': image_format,
        'copyright': copyright_str,
    }

    inputs = discover_inputs(input_path)
    if args.max_files:
        inputs = inputs[:args.max_files]

    blender = find_blender(args.blender)
    worker = Path(__file__).resolve().parent / 'forge_blender.py'

    inventory: list[dict] = []
    rejected: list[dict] = []
    reused_count = 0
    processed_count = 0

    for src_file in inputs:
        fp = source_fingerprint(src_file, options_key)
        cached = cache.get(str(src_file.resolve()))
        if cached and cached.get('fingerprint') == fp and all(Path(it['glb']).exists() for it in cached.get('items', [])):
            inventory.extend(cached['items'])
            rejected.extend(cached.get('rejected', []))
            reused_count += len(cached['items'])
            continue

        with tempfile.TemporaryDirectory() as tmp:
            job_file = Path(tmp) / 'job.json'
            res_file = Path(tmp) / 'result.json'
            job = {
                'source': str(src_file),
                'outDir': str(glb_dir),
                'resultFile': str(res_file),
                'profile': args.profile,
                'maxTexture': max_tex,
                'scale': args.scale,
                'groupMode': args.group_mode,
                'include': args.include or [],
                'limit': args.limit,
                'denseThreshold': dense_threshold,
                'optimizeDense': args.optimize_dense,
                'targetTris': target_tris,
                'copyright': copyright_str,
                'imageFormat': image_format,
                'jpegQuality': args.jpeg_quality,
            }
            job_file.write_text(json.dumps(job, indent=2), encoding='utf-8')
            cmd = [
                blender, '-b', '--factory-startup', '--disable-autoexec',
                '--python-exit-code', '1', '-P', str(worker), '--', str(job_file),
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
            if proc.returncode != 0 or not res_file.exists():
                rejected.append({
                    'source': str(src_file),
                    'error': f'Blender falhou (exit {proc.returncode}): {(proc.stderr or proc.stdout)[-400:]}',
                })
                continue
            payload = json.loads(res_file.read_text(encoding='utf-8'))

        file_items = []
        file_rejected = list(payload.get('errors', []))
        for row in payload.get('results', []):
            glb_path = Path(row['file'])
            raw = glb_path.read_bytes()
            try:
                info = inspect_glb_r31(raw)
            except GlbValidationError as exc:
                file_rejected.append({
                    'source': str(src_file),
                    'model': row['name'],
                    'glb': str(glb_path),
                    'error': str(exc),
                })
                glb_path.unlink(missing_ok=True)
                continue

            item_meta = {
                'name': row['name'][:160],
                'section': section,
                'author': args.author[:160],
                'origin': args.origin[:160],
                'license': args.license[:160],
                'factor': 1,
                'yaw': 0,
                'pitch': 0,
                'roll': 0,
                'decorative': False,
                'share': share,
            }
            entry = {
                'id': info['id'],
                'name': row['name'],
                'glb': str(glb_path),
                'source': str(src_file.name),
                'profile': args.profile,
                'section': section,
                'dimensions': row['dimensions'],
                'sourceTriangles': row['sourceTriangles'],
                'triangles': info['triangles'],
                'needsOptimization': row['needsOptimization'],
                'optimized': row['optimized'],
                'materials': info['materials'],
                'images': info['images'],
                'maxTextureDim': info['maxTextureDim'],
                'resolutions': info['resolutions'],
                'bytes': info['bytes'],
                'copyright': info['copyright'],
                'restricted': restricted,
                'valid': True,
                'meta': item_meta,
            }
            file_items.append(entry)
            processed_count += 1

        inventory.extend(file_items)
        rejected.extend(file_rejected)
        cache[str(src_file.resolve())] = {
            'fingerprint': fp,
            'items': file_items,
            'rejected': file_rejected,
        }

    cache_path.write_text(json.dumps(cache, indent=2, ensure_ascii=False), encoding='utf-8')

    # Write inventory JSON & CSV
    inv_json = out_root / 'inventory.json'
    inv_json.write_text(json.dumps({
        'profile': args.profile,
        'author': args.author,
        'origin': args.origin,
        'license': args.license,
        'restricted': restricted,
        'shareable': share,
        'processed': processed_count,
        'reusedFromCache': reused_count,
        'totalValid': len(inventory),
        'totalRejected': len(rejected),
        'models': inventory,
        'rejected': rejected,
    }, indent=2, ensure_ascii=False), encoding='utf-8')

    inv_csv = out_root / 'inventory.csv'
    with inv_csv.open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['id', 'name', 'section', 'dims_m', 'src_tris', 'tris', 'materials', 'max_tex_px', 'bytes', 'needs_opt', 'optimized', 'author', 'origin', 'license', 'share'])
        for m in inventory:
            writer.writerow([
                m['id'], m['name'], m['section'],
                'x'.join(f'{d:.2f}' for d in m['dimensions']),
                m['sourceTriangles'], m['triangles'], m['materials'],
                m['maxTextureDim'], m['bytes'], m['needsOptimization'], m['optimized'],
                m['meta']['author'], m['meta']['origin'], m['meta']['license'], m['meta']['share'],
            ])

    libraries = []
    if args.library:
        lib_path = Path(args.library).resolve()
        if restricted or not share:
            print('BLOQUEIO: biblioteca pública não gerada (recursos privados ou licença sem redistribuição confirmada).', file=sys.stderr)
        else:
            libraries = pack_world_forge_library(inventory, lib_path)

    summary = {
        'output': str(out_root),
        'processed': processed_count,
        'reused': reused_count,
        'valid': len(inventory),
        'rejected': len(rejected),
        'totalGlbBytes': sum(m['bytes'] for m in inventory),
        'libraries': libraries,
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return summary


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description='Prepara modelos 3D (.blend, .glb, .gltf, .fbx, .obj, .zip) e gera bibliotecas world-forge-glb-v1.',
    )
    p.add_argument('input', help='Arquivo 3D, ZIP ou pasta de origem (somente leitura).')
    p.add_argument('-o', '--output', required=True, help='Diretório de saída para GLBs, inventário e cache.')
    p.add_argument('-p', '--profile', choices=sorted(PROFILES.keys()), default='objects',
                   help='Perfil de processamento: objects (<=256 px) ou rocks (<=2048 px).')
    p.add_argument('--author', default='', help='Autoria do pacote (obrigatória para --share).')
    p.add_argument('--origin', default='', help='Origem/nome do pacote (obrigatória para --share).')
    p.add_argument('--license', default='', help='Licença confirmada (ex.: CC0 1.0, CC BY 4.0).')
    p.add_argument('--share', action='store_true', help='Autoriza exportação de biblioteca pública (bloqueado se privado).')
    p.add_argument('--private', action='store_true', help='Marca explicitamente como uso privado e bloqueia exportação.')
    p.add_argument('--library', default='', help='Caminho de saída para arquivo de biblioteca world-forge-glb-v1 (.json).')
    p.add_argument('--scale', type=float, default=1.0, help='Fator adicional de escala métrica (padrão: 1.0).')
    p.add_argument('--max-texture', type=int, default=None, help='Sobrescreve limite máximo de textura em pixels.')
    p.add_argument('--image-format', choices=['AUTO', 'PNG', 'JPEG'], default=None, help='Formato das imagens no GLB.')
    p.add_argument('--jpeg-quality', type=int, default=85, help='Qualidade JPEG (padrão: 85).')
    p.add_argument('--group-mode', choices=['auto', 'file', 'collection'], default='auto',
                   help='Agrupamento de malhas: auto (hierarquia), file (1 modelo/arquivo) ou collection.')
    p.add_argument('--include', nargs='*', help='Nomes específicos de modelos a processar (opcional).')
    p.add_argument('--limit', type=int, default=0, help='Limite máximo de modelos exportados por arquivo (0 = sem limite).')
    p.add_argument('--max-files', type=int, default=0, help='Limite máximo de arquivos de entrada a processar (0 = todos).')
    p.add_argument('--dense-threshold', type=int, default=None, help='Limiar de triângulos para sinalizar malha densa.')
    p.add_argument('--optimize-dense', action='store_true', help='Habilita decimação controlada apenas acima de --target-tris.')
    p.add_argument('--target-tris', type=int, default=None, help='Alvo de triângulos quando --optimize-dense está ativo.')
    p.add_argument('--blender', default=None, help='Caminho explícito para blender.exe.')
    p.add_argument('--force', action='store_true', help='Ignora cache incremental e reprocessa tudo.')
    return p


def main(argv: list[str] | None = None):
    parser = build_parser()
    args = parser.parse_args(argv)
    run_pipeline(args)


if __name__ == '__main__':
    main()
