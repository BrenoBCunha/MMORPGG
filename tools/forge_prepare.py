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
import glob
import hashlib
import json
import math
import os
import re
import shutil
import string
import struct
import subprocess
import sys
import tempfile
import threading
import time
import unicodedata
from collections.abc import Callable, Sequence
from pathlib import Path

FORMAT_ID = 'world-forge-glb-v1'
LICENSE_POLICY_VERSION = 2
LICENSE_SCOPES = ('cc0', 'project', 'private', 'pending')
SCOPE_RANK = {'cc0': 0, 'project': 1, 'private': 2, 'pending': 3}
ANIMPIC_MEDIEVAL_CAMP_URL = 'https://animpicstudio.itch.io/poly-medieval-camp-unity-unreal-godot-blender'
ANIMPIC_LICENSE_URL = 'https://animpic.store/license/'
ANIMPIC_MEDIEVAL_CAMP_COPYRIGHT = (
    'Animpic Studio - POLY Medieval Camp (MMORPG project only; no standalone redistribution; '
    'excluded from repo license; https://animpicstudio.itch.io/poly-medieval-camp-unity-unreal-godot-blender)'
)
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
PRIVATE_ONLY_PATTERN = re.compile(r'private only|apenas desenvolvimento privado|uso privado|paid pack', re.IGNORECASE)
PENDING_PATTERN = re.compile(r'\bpendente\b|\bpending\b', re.IGNORECASE)
ANIMPIC_PATTERN = re.compile(r'\banimpic\b', re.IGNORECASE)
MEDIEVAL_CAMP_PATTERN = re.compile(r'medieval[\s_-]*camp', re.IGNORECASE)
PROJECT_ONLY_PATTERN = re.compile(
    r'mmorpg project only|no standalone redistribution|integra[cç][aã]o ao mmorpg|autoriza[cç][aã]o.*mmorpg',
    re.IGNORECASE,
)
PRIVATE_PATTERN = re.compile(r'animpic|private only|pendente|pending|uso privado|paid pack', re.IGNORECASE)
GLB_ID_PATTERN = re.compile(r'^glb-[a-f0-9]{64}$')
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


def strictest_scope(*scopes: str) -> str:
    valid = [s for s in scopes if s in SCOPE_RANK]
    if not valid:
        return 'pending'
    return max(valid, key=lambda s: SCOPE_RANK[s])


def classify_license_policy(
    author: str,
    origin: str,
    license_str: str,
    copyright_str: str = '',
    source_hint: str = '',
    requested_scope: str | None = None,
    private_flag: bool = False,
) -> dict:
    """Classify resource into 4 license scopes:
      A. 'cc0'     — CC0 / standalone redistribution authorized
      B. 'project' — Licensed for MMORPG integration/repo, NO standalone redistribution (e.g. Animpic Medieval Camp free pack)
      C. 'private' — Private development only (e.g. Animpic paid packs, legacy 'private only')
      D. 'pending' — Pending license confirmation (e.g. Cosmo, ShareTextures)
    """
    if private_flag:
        return {
            'scope': 'private',
            'maxAllowedScope': 'private',
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': False,
            'animpicMedievalCamp': False,
            'reason': 'Marcado explicitamente como uso privado.',
        }

    meta_text = f'{author} {origin} {license_str}'
    all_text = f'{meta_text} {copyright_str} {source_hint}'

    if PRIVATE_ONLY_PATTERN.search(meta_text) or PRIVATE_ONLY_PATTERN.search(copyright_str):
        return {
            'scope': 'private',
            'maxAllowedScope': 'private',
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': False,
            'animpicMedievalCamp': False,
            'reason': 'Recurso restrito ao desenvolvimento privado.',
        }

    if PENDING_PATTERN.search(meta_text) or PENDING_PATTERN.search(copyright_str):
        return {
            'scope': 'pending',
            'maxAllowedScope': 'pending',
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': False,
            'animpicMedievalCamp': False,
            'reason': 'Licença pendente de confirmação.',
        }

    is_animpic = bool(ANIMPIC_PATTERN.search(all_text))
    is_medieval_camp = is_animpic and bool(MEDIEVAL_CAMP_PATTERN.search(all_text))
    if is_animpic and not is_medieval_camp:
        return {
            'scope': 'private',
            'maxAllowedScope': 'private',
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': False,
            'animpicMedievalCamp': False,
            'reason': 'Outros pacotes Animpic (incluindo pacotes pagos) permanecem restritos ao desenvolvimento privado.',
        }

    if is_medieval_camp or PROJECT_ONLY_PATTERN.search(meta_text) or PROJECT_ONLY_PATTERN.search(copyright_str):
        max_scope = 'project'
        eff_scope = requested_scope if requested_scope in ('project', 'private', 'pending') else 'project'
        return {
            'scope': eff_scope,
            'maxAllowedScope': max_scope,
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': eff_scope == 'project',
            'animpicMedievalCamp': is_medieval_camp,
            'reason': (
                'Animpic Studio (POLY Medieval Camp gratuito): autorizado para integração ao MMORPG e repositório '
                'do projeto; redistribuição independente bloqueada (não CC0).'
                if is_medieval_camp
                else 'Licenciado apenas para integração ao MMORPG; redistribuição independente bloqueada.'
            ),
        }

    # Unrecognized pending vendor folders when no confirmed license is provided
    if re.search(r'\b(cosmo|sharetextures)\b', source_hint, re.IGNORECASE) and not re.search(r'\bcc0\b|\bcc[\s-]*by\b', license_str, re.IGNORECASE):
        return {
            'scope': 'pending',
            'maxAllowedScope': 'pending',
            'allowStandaloneLibrary': False,
            'allowProjectLibrary': False,
            'animpicMedievalCamp': False,
            'reason': 'Pacote sem licença confirmada (pendente).',
        }

    eff_scope = requested_scope if requested_scope in LICENSE_SCOPES else 'cc0'
    return {
        'scope': eff_scope,
        'maxAllowedScope': 'cc0',
        'allowStandaloneLibrary': eff_scope == 'cc0',
        'allowProjectLibrary': eff_scope in ('cc0', 'project'),
        'animpicMedievalCamp': False,
        'reason': (
            'CC0 / redistribuição pública autorizada.'
            if eff_scope == 'cc0'
            else 'Permissão restringida manualmente pelo desenvolvedor.'
        ),
    }


def is_restricted_entry(author: str, origin: str, license_str: str, copyright_str: str, private_flag: bool) -> bool:
    """Return True whenever standalone public CC0 redistribution is blocked."""
    policy = classify_license_policy(author, origin, license_str, copyright_str, private_flag=private_flag)
    return not policy['allowStandaloneLibrary']


def make_library_identity(library_name: str, fallback_stem: str = 'biblioteca') -> tuple[str, str]:
    """Return a stable ASCII library ID and human display name (<= 160 chars)."""
    display = (library_name or fallback_stem or 'biblioteca').strip()[:160]
    normalized = unicodedata.normalize('NFKD', display).encode('ascii', 'ignore').decode('ascii')
    slug = re.sub(r'[^a-z0-9]+', '-', normalized.lower()).strip('-')[:80]
    if not slug:
        slug = 'lib-' + hashlib.sha256(display.encode('utf-8')).hexdigest()[:12]
    return slug, display


def pack_world_forge_library(
    entries: list[dict],
    out_path: Path,
    allow_sharding: bool = True,
    library_name: str = '',
    max_models: int = MAX_LIBRARY_MODELS,
    max_bytes: int = MAX_LIBRARY_BYTES,
    allow_project: bool = False,
) -> list[dict]:
    """Pack validated GLBs into one or more `world-forge-glb-v1` JSON archives.

    Preserves exact R3.1 limits (<= 128 models / <= 96 MiB raw GLBs per archive),
    records backward-compatible library identity metadata for future R3.1e, and enforces
    4-tier licensing:
      - 'cc0': always packable into shareable libraries (share=True)
      - 'project': packable ONLY when allow_project=True (MMORPG local/project library; share=False)
      - 'private' / 'pending': ALWAYS blocked from library packing
    """
    eff_max_models = max(1, min(int(max_models), MAX_LIBRARY_MODELS))
    eff_max_bytes = max(1, min(int(max_bytes), MAX_LIBRARY_BYTES))

    packable = []
    skipped_private = []
    included_scopes: set[str] = set()
    for item in entries:
        if not item.get('valid'):
            continue
        meta = dict(item['meta'])
        item_copy = str(item.get('copyright', ''))
        policy = classify_license_policy(
            str(meta.get('author', '')),
            str(meta.get('origin', '')),
            str(meta.get('license', '')),
            item_copy,
            requested_scope=meta.get('scope') or item.get('licenseScope'),
            private_flag=bool(item.get('restricted') and meta.get('scope') != 'project' and item.get('licenseScope') != 'project'),
        )
        scope = policy['scope']
        has_credits = bool(str(meta.get('author', '')).strip() and str(meta.get('origin', '')).strip() and str(meta.get('license', '')).strip())
        if scope == 'cc0' and meta.get('share') and has_credits:
            meta['scope'] = 'cc0'
            included_scopes.add('cc0')
            packable.append({**item, 'meta': meta, '_scope': 'cc0'})
        elif allow_project and scope == 'project' and has_credits:
            meta['share'] = False
            meta['scope'] = 'project'
            included_scopes.add('project')
            packable.append({**item, 'meta': meta, '_scope': 'project'})
        else:
            skipped_private.append(item['name'])

    if not packable:
        return []

    archive_scope = 'project' if 'project' in included_scopes else 'cc0'
    lib_id, lib_display_name = make_library_identity(library_name, out_path.stem)

    # Deduplicate by GLB ID before sharding so shards accurately respect model/byte caps
    unique_packable: list[dict] = []
    seen_before_shard: set[str] = set()
    for item in packable:
        item_id = item.get('id')
        if item_id and item_id in seen_before_shard:
            continue
        if item_id:
            seen_before_shard.add(item_id)
        unique_packable.append(item)

    # Partition into shards that strictly obey <= eff_max_models and <= eff_max_bytes
    shards: list[list[dict]] = []
    cur: list[dict] = []
    cur_bytes = 0
    for item in unique_packable:
        sz = item['bytes']
        if cur and (len(cur) >= eff_max_models or cur_bytes + sz > eff_max_bytes):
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
    total_parts = len(shards)
    for shard_idx, shard_items in enumerate(shards, start=1):
        archive = {
            'format': FORMAT_ID,
            'scope': archive_scope,
            'library': {
                'id': lib_id,
                'name': lib_display_name,
                'part': shard_idx,
                'parts': total_parts,
            },
            'entries': [],
            'blocks': {},
        }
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

        target = out_path if total_parts == 1 else out_path.with_name(f'{out_path.stem}-part{shard_idx}{out_path.suffix}')
        target.parent.mkdir(parents=True, exist_ok=True)
        encoded = json.dumps(archive, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        target.write_bytes(encoded)
        dedup_bin = sum(len(base64.b64decode(b)) for b in archive['blocks'].values())
        written.append({
            'file': str(target),
            'libraryId': lib_id,
            'libraryName': lib_display_name,
            'scope': archive_scope,
            'part': shard_idx,
            'parts': total_parts,
            'models': len(archive['entries']),
            'rawGlbBytes': raw_total,
            'dedupBinaryBytes': dedup_bin,
            'archiveJsonBytes': len(encoded),
            'uniqueBlocks': len(archive['blocks']),
            'skippedPrivate': len(skipped_private),
        })
    return written


def build_id_migration_map(old_models: list[dict], new_models: list[dict]) -> dict:
    """Safely map old GLB SHA-256 IDs to new IDs when license reprocessing changes hashes.

    Only maps entries whose name and triangle count match unambiguously, preventing wrong substitutions.
    """
    old_by_name: dict[str, dict[str, dict]] = {}
    for m in old_models:
        name = str(m.get('name', '')).strip()
        oid = str(m.get('id', '')).strip()
        if name and GLB_ID_PATTERN.match(oid):
            old_by_name.setdefault(name, {})[oid] = m

    mappings: list[dict] = []
    skipped_ambiguous: list[dict] = []
    for nm in new_models:
        name = str(nm.get('name', '')).strip()
        nid = str(nm.get('id', '')).strip()
        if not name or not GLB_ID_PATTERN.match(nid):
            continue
        candidates = list(old_by_name.get(name, {}).values())
        if not candidates:
            continue
        # Match by triangle count when available
        n_tris = nm.get('triangles')
        exact = [c for c in candidates if c.get('triangles') == n_tris] if n_tris is not None else candidates
        if len(exact) != 1:
            skipped_ambiguous.append({'name': name, 'newId': nid, 'candidateCount': len(exact)})
            continue
        oid = str(exact[0]['id'])
        if oid != nid:
            mappings.append({
                'name': name,
                'oldId': oid,
                'newId': nid,
                'triangles': n_tris,
                'oldCopyright': exact[0].get('copyright', ''),
                'newCopyright': nm.get('copyright', ''),
            })

    return {
        'format': 'world-forge-id-migration-v1',
        'licensePolicyVersion': LICENSE_POLICY_VERSION,
        'count': len(mappings),
        'mappings': mappings,
        'idMap': {m['oldId']: m['newId'] for m in mappings},
        'skippedAmbiguous': skipped_ambiguous,
    }


def migrate_map_references(
    map_path: Path,
    migration_data: dict,
    out_path: Path | None = None,
    dry_run: bool = True,
) -> dict:
    """Explicitly and safely migrate old glb-<sha256> references in a WorldForge JSON map."""
    id_map_raw = migration_data.get('idMap') if isinstance(migration_data, dict) else None
    if not isinstance(id_map_raw, dict):
        raise ValueError('Arquivo de migração inválido: campo idMap ausente.')
    id_map: dict[str, str] = {}
    for k, v in id_map_raw.items():
        if not (isinstance(k, str) and isinstance(v, str) and GLB_ID_PATTERN.match(k) and GLB_ID_PATTERN.match(v)):
            raise ValueError(f'Mapeamento de ID inválido: {k} -> {v}')
        if k != v:
            id_map[k] = v

    raw_text = map_path.read_text(encoding='utf-8')
    doc = json.loads(raw_text)
    is_portable = isinstance(doc, dict) and doc.get('format') == FORMAT_ID and isinstance(doc.get('map'), dict)
    target_map = doc['map'] if is_portable else doc
    if not isinstance(target_map, dict) or not isinstance(target_map.get('objects'), list):
        raise ValueError('Arquivo de mapa WorldForge inválido (lista objects ausente).')

    replaced = []
    for idx, obj in enumerate(target_map['objects']):
        if not isinstance(obj, dict):
            continue
        asset_id = obj.get('asset')
        if isinstance(asset_id, str) and asset_id in id_map:
            new_id = id_map[asset_id]
            replaced.append({'index': idx, 'objectId': obj.get('id', ''), 'oldId': asset_id, 'newId': new_id})
            if not dry_run:
                obj['asset'] = new_id

    # Portable maps embed GLB entries; migrating references requires re-exporting from WorldForge or replacing entries safely
    if is_portable and replaced and not dry_run:
        raise ValueError(
            'Mapa portátil contém blocos GLB embutidos. Importe a nova biblioteca no WorldForge ou aplique a migração no JSON de referências.'
        )

    backup_file = ''
    written_file = ''
    if not dry_run and replaced:
        dest = out_path or map_path
        if dest.resolve() == map_path.resolve():
            stamp = time.strftime('%Y%m%d-%H%M%S')
            bak = map_path.with_name(f'{map_path.stem}.bak-{stamp}{map_path.suffix}')
            shutil.copy2(map_path, bak)
            backup_file = str(bak)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(json.dumps(doc, indent=2, ensure_ascii=False), encoding='utf-8')
        written_file = str(dest)

    return {
        'mapFile': str(map_path),
        'isPortable': is_portable,
        'dryRun': dry_run,
        'replacedCount': len(replaced),
        'replaced': replaced,
        'backupFile': backup_file,
        'writtenFile': written_file,
    }


def find_blender(explicit: str | None = None) -> str:
    if explicit and Path(explicit).exists():
        return str(Path(explicit).resolve())
    env = os.environ.get('BLENDER_PATH')
    if env and Path(env).exists():
        return str(Path(env).resolve())
    found = shutil.which('blender') or shutil.which('blender.exe')
    if found and Path(found).exists():
        return str(Path(found).resolve())

    patterns: list[str] = []
    if os.name == 'nt':
        pf = os.environ.get('ProgramFiles', r'C:\Program Files')
        local_app = os.environ.get('LOCALAPPDATA', '')
        patterns.append(os.path.join(pf, 'Blender Foundation', 'Blender *', 'blender.exe'))
        if local_app:
            patterns.append(os.path.join(local_app, 'Programs', 'Blender Foundation', 'Blender *', 'blender.exe'))
        for letter in string.ascii_uppercase:
            drive = f'{letter}:\\'
            if os.path.exists(drive):
                patterns.append(os.path.join(drive, 'Blender *', 'blender.exe'))
    else:
        patterns.extend(['/usr/bin/blender', '/usr/local/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender'])

    matches: list[Path] = []
    for pat in patterns:
        for hit in glob.glob(pat):
            p = Path(hit)
            if p.is_file():
                matches.append(p.resolve())
    if matches:
        # Prefer higher Blender version number if multiple installations exist
        def _ver_key(p: Path) -> tuple[int, int, str]:
            m = re.search(r'(\d+)\.(\d+)', str(p))
            return (int(m.group(1)), int(m.group(2)), str(p)) if m else (0, 0, str(p))

        matches.sort(key=_ver_key, reverse=True)
        return str(matches[0])

    raise FileNotFoundError('Blender não encontrado. Informe --blender <caminho-para-blender.exe>.')


def detect_blender_version(blender_exe: str) -> str:
    try:
        kwargs: dict = {'capture_output': True, 'text': True, 'encoding': 'utf-8', 'errors': 'replace', 'timeout': 10}
        if os.name == 'nt':
            kwargs['creationflags'] = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
        proc = subprocess.run([blender_exe, '--version'], **kwargs)
        if proc.returncode == 0:
            first = (proc.stdout or '').splitlines()
            if first:
                return first[0].strip()
    except Exception:
        pass
    return Path(blender_exe).parent.name


def discover_inputs(input_path: Path | Sequence[Path]) -> list[Path]:
    files, _ = collect_inputs([input_path] if isinstance(input_path, (str, Path)) else input_path)
    return files


def collect_inputs(input_paths: Sequence[str | Path]) -> tuple[list[Path], list[dict]]:
    files: list[Path] = []
    rejected: list[dict] = []
    seen: set[str] = set()
    for raw_in in input_paths:
        p = Path(raw_in).resolve()
        if not p.exists():
            rejected.append({'source': str(raw_in), 'error': f'Entrada não encontrada: {raw_in}'})
            continue
        if p.is_file():
            if p.suffix.lower() not in SUPPORTED_INPUT_EXTS:
                rejected.append({'source': str(p), 'error': f'Formato não suportado: {p.suffix or "(sem extensão)"}'})
                continue
            key = str(p).lower() if os.name == 'nt' else str(p)
            if key not in seen:
                seen.add(key)
                files.append(p)
        elif p.is_dir():
            found_any = False
            for child in sorted(p.rglob('*')):
                if child.is_file() and child.suffix.lower() in SUPPORTED_INPUT_EXTS:
                    key = str(child.resolve()).lower() if os.name == 'nt' else str(child.resolve())
                    if key not in seen:
                        seen.add(key)
                        files.append(child.resolve())
                    found_any = True
            if not found_any:
                rejected.append({'source': str(p), 'error': 'Nenhum arquivo 3D suportado encontrado na pasta.'})
    return files, rejected


def source_fingerprint(p: Path, options_key: dict) -> str:
    st = p.stat()
    payload = json.dumps({
        'path': str(p.resolve()),
        'size': st.st_size,
        'mtime_ns': st.st_mtime_ns,
        'options': options_key,
    }, sort_keys=True).encode('utf-8')
    return hashlib.sha256(payload).hexdigest()


def _emit(on_progress: Callable[[dict], None] | None, event: dict):
    if on_progress is not None:
        try:
            on_progress(event)
        except Exception:
            pass


def _allocate_glb_target(glb_dir: Path, staged_name: str, src_stem: str, glb_id: str, claimed: set[str]) -> Path:
    stem = Path(staged_name).stem
    cand = glb_dir / f'{stem}.glb'
    key = cand.name.lower()
    if key not in claimed:
        claimed.add(key)
        return cand
    pref = re.sub(r'[^A-Za-z0-9._-]+', '_', src_stem.strip()).strip('._-') or 'src'
    cand2 = glb_dir / f'{pref}_{stem}.glb'
    key2 = cand2.name.lower()
    if key2 not in claimed:
        claimed.add(key2)
        return cand2
    short_hash = glb_id.replace('glb-', '')[:8]
    cand3 = glb_dir / f'{stem}_{short_hash}.glb'
    claimed.add(cand3.name.lower())
    return cand3


def _run_blender_job(
    cmd: list[str],
    cancel_event: threading.Event | None,
    on_model_progress: Callable[[dict], None] | None,
) -> tuple[int, str, bool]:
    kwargs: dict = {
        'stdout': subprocess.PIPE,
        'stderr': subprocess.STDOUT,
        'text': True,
        'encoding': 'utf-8',
        'errors': 'replace',
        'bufsize': 1,
    }
    if os.name == 'nt':
        kwargs['creationflags'] = getattr(subprocess, 'CREATE_NO_WINDOW', 0)

    proc = subprocess.Popen(cmd, **kwargs)
    output_tail: list[str] = []

    def _reader():
        assert proc.stdout is not None
        for line in proc.stdout:
            text = line.rstrip('\r\n')
            if text.startswith('WF_PROGRESS '):
                try:
                    payload = json.loads(text[len('WF_PROGRESS '):])
                    if on_model_progress is not None:
                        on_model_progress(payload)
                except Exception:
                    pass
                continue
            output_tail.append(text)
            if len(output_tail) > 40:
                del output_tail[:-40]

    reader_thread = threading.Thread(target=_reader, daemon=True)
    reader_thread.start()

    cancelled = False
    while True:
        if cancel_event is not None and cancel_event.is_set():
            cancelled = True
            try:
                proc.terminate()
                proc.wait(timeout=3)
            except Exception:
                try:
                    proc.kill()
                    proc.wait(timeout=2)
                except Exception:
                    pass
            break
        ret = proc.poll()
        if ret is not None:
            break
        if cancel_event is not None:
            cancel_event.wait(0.1)
        else:
            try:
                proc.wait(timeout=0.1)
            except subprocess.TimeoutExpired:
                pass

    reader_thread.join(timeout=2)
    return (proc.returncode if proc.returncode is not None else -1), '\n'.join(output_tail), cancelled


def run_pipeline(
    args: argparse.Namespace,
    on_progress: Callable[[dict], None] | None = None,
    cancel_event: threading.Event | None = None,
) -> dict:
    raw_inputs = args.input if isinstance(args.input, (list, tuple)) else [args.input]
    inputs, rejected = collect_inputs(raw_inputs)
    if not inputs and not rejected:
        raise FileNotFoundError('Nenhuma entrada válida informada.')
    if not inputs and len(raw_inputs) == 1 and not Path(raw_inputs[0]).exists():
        raise FileNotFoundError(f'Entrada não encontrada: {raw_inputs[0]}')

    prof = PROFILES[args.profile]
    section = prof['section']
    max_tex = args.max_texture if args.max_texture is not None else prof['maxTexture']
    image_format = args.image_format or prof['imageFormat']
    dense_threshold = args.dense_threshold if args.dense_threshold is not None else prof['denseThreshold']
    target_tris = args.target_tris if args.target_tris is not None else prof['targetTris']
    library_name = str(getattr(args, 'library_name', '') or '').strip()
    quiet = bool(getattr(args, 'quiet', False))

    warnings_list: list[str] = []
    requested_scope = getattr(args, 'license_scope', None)
    if not requested_scope:
        if args.private:
            requested_scope = 'private'
        elif args.share:
            requested_scope = 'cc0'

    source_hint = ' '.join(str(p) for p in inputs)
    policy = classify_license_policy(
        args.author,
        args.origin,
        args.license,
        '',
        source_hint=source_hint,
        requested_scope=requested_scope,
        private_flag=bool(args.private),
    )
    license_scope = policy['scope']
    has_credits = bool(args.author.strip() and args.origin.strip() and args.license.strip())
    restricted = not policy['allowStandaloneLibrary']
    share = bool(license_scope == 'cc0' and (args.share or requested_scope == 'cc0') and has_credits)
    allow_project_library = bool(license_scope == 'project' and policy['allowProjectLibrary'] and has_credits)

    if args.share and not share:
        if allow_project_library:
            msg = 'AVISO: redistribuição independente (CC0) não aplicável; biblioteca gerada com escopo de integração ao MMORPG.'
        else:
            msg = 'AVISO: --share ignorado porque o pacote é privado/pendente ou faltam autoria/origem/licença.'
        warnings_list.append(msg)
        _emit(on_progress, {'type': 'warning', 'message': msg})
        if not quiet:
            print(msg, file=sys.stderr)

    if license_scope == 'private':
        copyright_str = f'{args.author or "Private"} - private only'
    elif license_scope == 'pending':
        copyright_str = f'{args.author or "Pending"} - {args.origin or "Unknown"} - pendente'.strip(' -')
    elif license_scope == 'project':
        if policy.get('animpicMedievalCamp'):
            copyright_str = ANIMPIC_MEDIEVAL_CAMP_COPYRIGHT
        else:
            copyright_str = f'{args.author} - {args.origin} (MMORPG project only; no standalone redistribution)'.strip(' -')
    else:
        copyright_str = f'{args.author} - {args.origin} - {args.license}'.strip(' -')

    out_root = Path(args.output).resolve()
    glb_dir = out_root / 'glb'
    glb_dir.mkdir(parents=True, exist_ok=True)
    cache_path = out_root / '.prepare-cache.json'
    previous_models: list[dict] = []
    prev_inv_arg = getattr(args, 'previous_inventory', '') or ''
    for prev_path in [Path(prev_inv_arg) if prev_inv_arg else None, out_root / 'inventory.json']:
        if prev_path and prev_path.exists():
            try:
                prev_doc = json.loads(prev_path.read_text(encoding='utf-8'))
                if isinstance(prev_doc.get('models'), list):
                    previous_models.extend(prev_doc['models'])
            except Exception:
                pass

    cache = {}
    invalidated_cache_count = 0
    if cache_path.exists() and not args.force:
        try:
            raw_cache = json.loads(cache_path.read_text(encoding='utf-8'))
            if isinstance(raw_cache, dict):
                for ck, cv in raw_cache.items():
                    if not isinstance(cv, dict):
                        invalidated_cache_count += 1
                        continue
                    has_legacy_policy = cv.get('licensePolicyVersion') != LICENSE_POLICY_VERSION
                    has_legacy_private = any(
                        'private only' in str(it.get('copyright', '')).lower()
                        for it in cv.get('items', [])
                    )
                    if has_legacy_policy or (has_legacy_private and license_scope == 'project'):
                        invalidated_cache_count += 1
                        previous_models.extend(cv.get('items', []))
                        continue
                    cache[ck] = cv
        except Exception as exc:
            msg = f'AVISO: cache incremental inválido ignorado ({exc}).'
            warnings_list.append(msg)
            _emit(on_progress, {'type': 'warning', 'message': msg})
            cache = {}

    if invalidated_cache_count:
        msg = (
            f'AVISO: {invalidated_cache_count} entrada(s) obsoleta(s) do cache foram invalidadas '
            f'pela atualização da política de licença (v{LICENSE_POLICY_VERSION}).'
        )
        warnings_list.append(msg)
        _emit(on_progress, {'type': 'warning', 'message': msg})
        if not quiet:
            print(msg, file=sys.stderr)

    options_key = {
        'licensePolicyVersion': LICENSE_POLICY_VERSION,
        'licenseScope': license_scope,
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

    if args.max_files:
        inputs = inputs[:args.max_files]

    blender = find_blender(args.blender) if inputs else ''
    worker = Path(__file__).resolve().parent / 'forge_blender.py'

    _emit(on_progress, {
        'type': 'start',
        'totalFiles': len(inputs),
        'blender': blender,
        'output': str(out_root),
        'licenseScope': license_scope,
        'restricted': restricted,
        'share': share,
        'allowProjectLibrary': allow_project_library,
        'invalidatedCacheCount': invalidated_cache_count,
        'initialRejected': list(rejected),
    })

    inventory: list[dict] = []
    reused_count = 0
    processed_count = 0
    claimed_filenames: set[str] = set()
    cancelled = False

    for file_idx, src_file in enumerate(inputs, start=1):
        if cancel_event is not None and cancel_event.is_set():
            cancelled = True
            break

        _emit(on_progress, {
            'type': 'file_start',
            'index': file_idx,
            'total': len(inputs),
            'file': str(src_file),
            'name': src_file.name,
        })

        fp = source_fingerprint(src_file, options_key)
        cached = cache.get(str(src_file.resolve()))
        if (
            cached
            and cached.get('fingerprint') == fp
            and all(Path(it['glb']).exists() for it in cached.get('items', []))
        ):
            cached_items = []
            for it in cached['items']:
                item_copy = dict(it)
                item_copy['meta'] = {
                    **it['meta'],
                    'section': section,
                    'author': args.author[:160],
                    'origin': args.origin[:160],
                    'license': args.license[:160],
                    'share': share,
                    'scope': license_scope,
                }
                item_copy['restricted'] = restricted
                item_copy['licenseScope'] = license_scope
                claimed_filenames.add(Path(item_copy['glb']).name.lower())
                cached_items.append(item_copy)
            cached_rejected = list(cached.get('rejected', []))
            inventory.extend(cached_items)
            rejected.extend(cached_rejected)
            reused_count += len(cached_items)
            _emit(on_progress, {
                'type': 'file_cached',
                'index': file_idx,
                'total': len(inputs),
                'file': str(src_file),
                'name': src_file.name,
                'items': cached_items,
                'rejected': cached_rejected,
            })
            continue

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            staged_glb_dir = tmp_path / 'staged_glb'
            staged_glb_dir.mkdir(parents=True, exist_ok=True)
            job_file = tmp_path / 'job.json'
            res_file = tmp_path / 'result.json'
            job = {
                'source': str(src_file),
                'outDir': str(staged_glb_dir),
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

            def _forward_model(mp: dict):
                _emit(on_progress, {
                    'type': 'model_progress',
                    'index': file_idx,
                    'total': len(inputs),
                    'file': str(src_file),
                    'name': src_file.name,
                    'fileIndex': mp.get('fileIndex', 1),
                    'fileTotal': mp.get('fileTotal', 1),
                    'groupIndex': mp.get('groupIndex', 1),
                    'groupTotal': mp.get('groupTotal', 1),
                    'model': mp.get('model', ''),
                })

            retcode, tail_out, was_cancelled = _run_blender_job(cmd, cancel_event, _forward_model)
            if was_cancelled:
                cancelled = True
                break
            if retcode != 0 or not res_file.exists():
                err = {
                    'source': str(src_file),
                    'error': f'Blender falhou (exit {retcode}): {tail_out[-400:]}',
                }
                rejected.append(err)
                _emit(on_progress, {
                    'type': 'file_done',
                    'index': file_idx,
                    'total': len(inputs),
                    'file': str(src_file),
                    'name': src_file.name,
                    'items': [],
                    'rejected': [err],
                })
                continue
            payload = json.loads(res_file.read_text(encoding='utf-8'))

            file_items = []
            file_rejected = list(payload.get('errors', []))
            for row in payload.get('results', []):
                staged_path = Path(row['file'])
                raw = staged_path.read_bytes()
                try:
                    info = inspect_glb_r31(raw)
                except GlbValidationError as exc:
                    file_rejected.append({
                        'source': str(src_file),
                        'model': row['name'],
                        'glb': staged_path.name,
                        'error': str(exc),
                    })
                    continue

                final_glb = _allocate_glb_target(glb_dir, staged_path.name, src_file.stem, info['id'], claimed_filenames)
                shutil.copy2(staged_path, final_glb)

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
                    'scope': license_scope,
                }
                entry = {
                    'id': info['id'],
                    'name': row['name'],
                    'glb': str(final_glb),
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
                    'licenseScope': license_scope,
                    'restricted': restricted,
                    'valid': True,
                    'meta': item_meta,
                }
                file_items.append(entry)
                processed_count += 1

        inventory.extend(file_items)
        rejected.extend(file_rejected)
        cache[str(src_file.resolve())] = {
            'licensePolicyVersion': LICENSE_POLICY_VERSION,
            'licenseScope': license_scope,
            'fingerprint': fp,
            'items': file_items,
            'rejected': file_rejected,
        }
        _emit(on_progress, {
            'type': 'file_done',
            'index': file_idx,
            'total': len(inputs),
            'file': str(src_file),
            'name': src_file.name,
            'items': file_items,
            'rejected': file_rejected,
        })

    cache_path.write_text(json.dumps(cache, indent=2, ensure_ascii=False), encoding='utf-8')

    lib_id, lib_display = make_library_identity(
        library_name,
        Path(args.library).stem if args.library else out_root.name,
    )

    # Build explicit ID migration file if reprocessing changed any existing hashes
    migration_file = ''
    migration_count = 0
    if previous_models and inventory:
        mig = build_id_migration_map(previous_models, inventory)
        if mig['count'] > 0:
            mig_path = out_root / 'id-migration.json'
            mig_path.write_text(json.dumps(mig, indent=2, ensure_ascii=False), encoding='utf-8')
            migration_file = str(mig_path)
            migration_count = mig['count']
            msg = (
                f'MIGRAÇÃO: {migration_count} hash(es) de modelo mudaram no reprocessamento. '
                f'Mapa de migração salvo em {mig_path.name} (use --migrate-map para atualizar mapas existentes com segurança).'
            )
            warnings_list.append(msg)
            _emit(on_progress, {'type': 'warning', 'message': msg})

    # Write inventory JSON & CSV
    inv_json = out_root / 'inventory.json'
    inv_json.write_text(json.dumps({
        'libraryId': lib_id,
        'libraryName': lib_display,
        'licensePolicyVersion': LICENSE_POLICY_VERSION,
        'licenseScope': license_scope,
        'profile': args.profile,
        'author': args.author,
        'origin': args.origin,
        'license': args.license,
        'restricted': restricted,
        'shareable': share,
        'allowProjectLibrary': allow_project_library,
        'invalidatedCacheCount': invalidated_cache_count,
        'migrationFile': migration_file,
        'migrationCount': migration_count,
        'cancelled': cancelled,
        'processed': processed_count,
        'reusedFromCache': reused_count,
        'totalValid': len(inventory),
        'totalRejected': len(rejected),
        'warnings': warnings_list,
        'models': inventory,
        'rejected': rejected,
    }, indent=2, ensure_ascii=False), encoding='utf-8')

    inv_csv = out_root / 'inventory.csv'
    with inv_csv.open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['id', 'name', 'section', 'dims_m', 'src_tris', 'tris', 'materials', 'max_tex_px', 'bytes', 'needs_opt', 'optimized', 'author', 'origin', 'license', 'scope', 'share'])
        for m in inventory:
            writer.writerow([
                m['id'], m['name'], m['section'],
                'x'.join(f'{d:.2f}' for d in m['dimensions']),
                m['sourceTriangles'], m['triangles'], m['materials'],
                m['maxTextureDim'], m['bytes'], m['needsOptimization'], m['optimized'],
                m['meta']['author'], m['meta']['origin'], m['meta']['license'],
                m['meta'].get('scope', license_scope), m['meta']['share'],
            ])

    libraries = []
    if args.library and not cancelled:
        lib_path = Path(args.library).resolve()
        if not share and not allow_project_library:
            msg = 'BLOQUEIO: biblioteca não gerada (recursos privados ou licença pendente de confirmação).'
            warnings_list.append(msg)
            _emit(on_progress, {'type': 'warning', 'message': msg})
            if not quiet:
                print(msg, file=sys.stderr)
        else:
            scope_note = 'projeto MMORPG (sem redistribuição independente)' if allow_project_library and not share else 'CC0'
            _emit(on_progress, {'type': 'packing', 'message': f'Empacotando biblioteca "{lib_display}" ({scope_note})...'})
            libraries = pack_world_forge_library(
                inventory,
                lib_path,
                library_name=lib_display,
                allow_project=allow_project_library,
            )

    summary = {
        'output': str(out_root),
        'libraryId': lib_id,
        'libraryName': lib_display,
        'licenseScope': license_scope,
        'invalidatedCacheCount': invalidated_cache_count,
        'migrationFile': migration_file,
        'migrationCount': migration_count,
        'cancelled': cancelled,
        'processed': processed_count,
        'reused': reused_count,
        'valid': len(inventory),
        'rejected': len(rejected),
        'totalGlbBytes': sum(m['bytes'] for m in inventory),
        'warnings': warnings_list,
        'libraries': libraries,
        'models': inventory,
        'rejectedItems': rejected,
    }
    _emit(on_progress, {'type': 'cancelled' if cancelled else 'done', 'summary': summary})
    if not quiet:
        cli_summary = {k: v for k, v in summary.items() if k not in ('models', 'rejectedItems')}
        print(json.dumps(cli_summary, indent=2, ensure_ascii=False))
    return summary


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description='Prepara modelos 3D (.blend, .glb, .gltf, .fbx, .obj, .zip) e gera bibliotecas world-forge-glb-v1.',
    )
    p.add_argument('input', nargs='*', help='Um ou mais arquivos 3D, ZIPs ou pastas de origem (somente leitura).')
    p.add_argument('-o', '--output', default='', help='Diretório de saída para GLBs, inventário e cache.')
    p.add_argument('-p', '--profile', choices=sorted(PROFILES.keys()), default='objects',
                   help='Perfil de processamento: objects (<=256 px) ou rocks (<=2048 px).')
    p.add_argument('--author', default='', help='Autoria do pacote.')
    p.add_argument('--origin', default='', help='Origem/nome do pacote.')
    p.add_argument('--license', default='', help='Licença confirmada (ex.: CC0 1.0, Animpic EULA + autorização MMORPG).')
    p.add_argument('--license-scope', choices=list(LICENSE_SCOPES), default=None,
                   help='Escopo de permissão: cc0 (A), project (B), private (C) ou pending (D).')
    p.add_argument('--share', action='store_true', help='Autoriza biblioteca pública CC0 (bloqueado se não-CC0).')
    p.add_argument('--private', action='store_true', help='Marca explicitamente como uso privado e bloqueia bibliotecas.')
    p.add_argument('--library', default='', help='Caminho de saída para arquivo de biblioteca world-forge-glb-v1 (.json).')
    p.add_argument('--library-name', default='', help='Nome amigável da biblioteca registrado no pacote world-forge-glb-v1.')
    p.add_argument('--previous-inventory', default='', help='Inventário anterior (inventory.json) para gerar id-migration.json caso hashes mudem.')
    p.add_argument('--migrate-map', default='', help='Caminho de um mapa JSON v1 para migração explícita de IDs glb-<sha256>.')
    p.add_argument('--mapping', default='', help='Arquivo id-migration.json usado com --migrate-map.')
    p.add_argument('--apply', action='store_true', help='Aplica a migração em --migrate-map (sem --apply executa dry-run).')
    p.add_argument('--out', default='', help='Caminho opcional de saída para --migrate-map --apply.')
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
    if args.migrate_map:
        if not args.mapping:
            parser.error('--migrate-map exige --mapping <id-migration.json>.')
        mig_data = json.loads(Path(args.mapping).read_text(encoding='utf-8'))
        report = migrate_map_references(
            Path(args.migrate_map).resolve(),
            mig_data,
            out_path=Path(args.out).resolve() if args.out else None,
            dry_run=not args.apply,
        )
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return
    if not args.input or not args.output:
        parser.error('Informe <input> e -o/--output (ou use --migrate-map).')
    run_pipeline(args)


if __name__ == '__main__':
    main()
