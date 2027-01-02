#!/usr/bin/env python3
"""Forge Asset Converter (M2.7.3e-R3.1d).

Desktop Tkinter application (Python stdlib only) that wraps tools/forge_prepare.py
and tools/forge_blender.py to convert .blend, .glb/.gltf, .fbx, .obj, and .zip
sources into WorldForge-compatible static GLBs or `world-forge-glb-v1` libraries.

No absolute machine-specific paths; resolves repo root, Python, and Blender dynamically.
"""
from __future__ import annotations

import argparse
import ctypes
import os
import queue
import re
import subprocess
import sys
import threading
from dataclasses import dataclass
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import forge_prepare as fp  # noqa: E402

APP_TITLE = 'Forge Asset Converter'
APP_SUBTITLE = 'WorldForge · Conversor de Modelos 3D (R3.1d.1)'

# Palette aligned with src/forge/ui.css
COLORS = {
    'canvas': '#0f1317',
    'panel': '#191e24',
    'panel_alt': '#151a20',
    'input': '#10151b',
    'line': '#323a43',
    'line_strong': '#414a55',
    'ink': '#edf1f6',
    'muted': '#a3aeb9',
    'gold': '#f4c579',
    'gold_title': '#f7e7c8',
    'gold_ink': '#251d13',
    'gold_bg': '#3f3629',
    'gold_border': '#7b6038',
    'ok': '#83dbc1',
    'warn': '#f4c579',
    'error': '#ff8e8e',
    'hover': '#2a323c',
}

CATEGORY_TO_PROFILE = {
    'Objetos': 'objects',
    'Rochas': 'rocks',
}
PROFILE_TO_CATEGORY = {v: k for k, v in CATEGORY_TO_PROFILE.items()}
PROFILE_LABELS = {
    'objects': 'Objetos (até 256 px · atlas compartilhado)',
    'rocks': 'Rochas (até 2048 px · rotação 3D)',
}
TEXTURE_CHOICES = [64, 128, 256, 512, 1024, 2048]

PERMISSION_LABELS = {
    'cc0': 'A — CC0 (redistribuição pública autorizada)',
    'project': 'B — Integração ao MMORPG (sem redistribuição independente)',
    'private': 'C — Somente desenvolvimento privado',
    'pending': 'D — Licença pendente de confirmação',
}
LABEL_TO_PERMISSION = {v: k for k, v in PERMISSION_LABELS.items()}
PERMISSION_ORDER = ['cc0', 'project', 'private', 'pending']

KNOWN_SOURCE_HINTS = [
    (
        re.compile(r'animpic.*medieval[\s_-]*camp|medieval[\s_-]*camp.*animpic|poly[\s_-]*medieval[\s_-]*camp', re.IGNORECASE),
        {
            'packageKey': 'animpic-medieval-camp',
            'label': 'Animpic Studio — POLY Medieval Camp (gratuito)',
            'author': 'Animpic Studio',
            'origin': 'POLY Medieval Camp',
            'license': 'Animpic EULA + autorização MMORPG/repo (não CC0; fora da licença do repo)',
            'category': 'Objetos',
            'scope': 'project',
        },
    ),
    (
        re.compile(r'animpic', re.IGNORECASE),
        {
            'packageKey': 'animpic-other',
            'label': 'Animpic Studio — pacote pago ou não confirmado',
            'author': 'Animpic Studio',
            'origin': 'Pacote Animpic (uso privado)',
            'license': 'Animpic EULA — apenas desenvolvimento privado',
            'category': 'Objetos',
            'scope': 'private',
        },
    ),
    (
        re.compile(r're-poly|rg[\s_-]*poly|small[\s_-]*props[\s_-]*pack', re.IGNORECASE),
        {
            'packageKey': 'rg-poly',
            'label': 'RG Poly — Small Props Pack (CC0)',
            'author': 'RG Poly',
            'origin': 'Small Props Pack',
            'license': 'CC0 1.0',
            'category': 'Objetos',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'agentonair|rocks_100|100[\s_-]*stylized', re.IGNORECASE),
        {
            'packageKey': 'agentonair-rocks',
            'label': 'Agent On Air — 100 Stylized Low-Poly Rocks (CC0)',
            'author': 'Agent On Air',
            'origin': '100 Stylized Low-Poly Rocks',
            'license': 'CC0 1.0',
            'category': 'Rochas',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'medieval_50_glb|50[\s_-]*medieval', re.IGNORECASE),
        {
            'packageKey': 'agentonair-medieval',
            'label': 'Agent On Air — 50 Medieval Props (CC0)',
            'author': 'Agent On Air',
            'origin': '50 Medieval Props',
            'license': 'CC0 1.0',
            'category': 'Objetos',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'kyle[\s_-]*fuji|kyle', re.IGNORECASE),
        {
            'packageKey': 'kyle-fuji',
            'label': "Kyle Fuji — Kyle's Rock Pack (CC0)",
            'author': 'Kyle Fuji',
            'origin': "Kyle's Rock Pack",
            'license': 'CC0 1.0',
            'category': 'Rochas',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'mistystormrain|rock_sampler', re.IGNORECASE),
        {
            'packageKey': 'mistystormrain',
            'label': 'MistyStormRain — Low Poly Rock Sampler (CC0)',
            'author': 'MistyStormRain',
            'origin': 'Low Poly Rock Sampler',
            'license': 'CC0 1.0',
            'category': 'Rochas',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'polyhaven|boulder_01|rock_09|coastal_cliff|rock_moss_set', re.IGNORECASE),
        {
            'packageKey': 'polyhaven',
            'label': 'Poly Haven (CC0)',
            'author': 'Poly Haven',
            'origin': 'Poly Haven Rocks',
            'license': 'CC0 1.0',
            'category': 'Rochas',
            'scope': 'cc0',
        },
    ),
    (
        re.compile(r'cosmo', re.IGNORECASE),
        {
            'packageKey': 'cosmo',
            'label': 'Cosmo — Low Poly Rocks (Pendente)',
            'author': 'Cosmo',
            'origin': 'Low Poly Rocks',
            'license': 'Pendente de confirmação',
            'category': 'Rochas',
            'scope': 'pending',
        },
    ),
    (
        re.compile(r'sharetextures', re.IGNORECASE),
        {
            'packageKey': 'sharetextures',
            'label': 'ShareTextures — 3D Rocks (Pendente)',
            'author': 'ShareTextures',
            'origin': '3D Rocks',
            'license': 'Pendente de confirmação',
            'category': 'Rochas',
            'scope': 'pending',
        },
    ),
]


@dataclass
class ConverterConfig:
    inputs: list[str]
    output_mode: str  # 'glb' | 'library'
    library_name: str
    category: str  # 'Objetos' | 'Rochas'
    profile: str  # 'objects' | 'rocks'
    output_dir: str
    max_texture: int
    author: str
    origin: str
    license: str
    license_scope: str = 'pending'  # 'cc0' | 'project' | 'private' | 'pending'
    allow_share: bool | None = None
    optimize_dense: bool = False
    target_tris: int = 12000
    use_cache: bool = True
    blender_path: str = ''
    previous_inventory: str = ''

    def __post_init__(self):
        if self.allow_share is not None:
            if self.allow_share and self.license_scope == 'pending':
                self.license_scope = 'cc0'
        elif self.license_scope == 'cc0':
            self.allow_share = True
        else:
            self.allow_share = False


def default_output_root(library_name: str = '') -> Path:
    base = REPO_ROOT / 'local-assets' / 'converter'
    if library_name.strip():
        slug, _ = fp.make_library_identity(library_name, 'biblioteca')
        return base / slug
    return base / 'saida'


def clean_display_name(raw_name: str) -> str:
    stem = raw_name
    for ext in ('.blend.zip', '.zip', '.blend', '.glb', '.gltf', '.fbx', '.obj'):
        if stem.lower().endswith(ext):
            stem = stem[:-len(ext)]
            break
    cleaned = re.sub(r'[_\-.]+', ' ', stem).strip()
    cleaned = re.sub(r'\s+', ' ', cleaned)
    return cleaned[:160] or 'Biblioteca WorldForge'


def detect_package_for_path(raw_path: str) -> dict:
    """Identify package metadata and permission scope for a single input path."""
    text = str(raw_path)
    for pat, info in KNOWN_SOURCE_HINTS:
        if pat.search(text):
            return dict(info)

    p = Path(raw_path)
    category = 'Rochas' if re.search(r'(^|[\\/_ -])(rock|rocha|boulder|cliff|stone|pedra)', text, re.IGNORECASE) else 'Objetos'
    pkg_key = f'custom:{p.parent.name.lower() if p.suffix else p.name.lower()}'
    return {
        'packageKey': pkg_key,
        'label': f'Pacote não identificado ({clean_display_name(p.name)})',
        'author': '',
        'origin': '',
        'license': '',
        'category': category,
        'scope': 'pending',
    }


def analyze_inputs(input_paths: list[str]) -> dict:
    """Analyze selected inputs to detect homogeneous vs mixed packages and strictest permission."""
    if not input_paths:
        return {
            'packages': [],
            'packageKeys': [],
            'isMixed': False,
            'primary': None,
            'strictestScope': 'pending',
        }
    detected = [detect_package_for_path(p) for p in input_paths]
    unique_pkgs: dict[str, dict] = {}
    for item in detected:
        unique_pkgs.setdefault(item['packageKey'], item)
    pkg_list = list(unique_pkgs.values())
    scopes = [pkg['scope'] for pkg in pkg_list]
    return {
        'packages': pkg_list,
        'packageKeys': list(unique_pkgs.keys()),
        'isMixed': len(pkg_list) > 1,
        'primary': pkg_list[0],
        'strictestScope': fp.strictest_scope(*scopes),
    }


def infer_defaults_from_inputs(input_paths: list[str]) -> dict:
    """Infer sensible library name, category, license metadata, and permission scope."""
    if not input_paths:
        return {
            'library_name': '',
            'category': 'Objetos',
            'profile': 'objects',
            'max_texture': fp.PROFILES['objects']['maxTexture'],
            'target_tris': fp.PROFILES['objects']['targetTris'],
            'output_dir': str(default_output_root('')),
            'author': '',
            'origin': '',
            'license': '',
            'license_scope': 'pending',
            'restricted': False,
            'is_mixed': False,
            'packages': [],
        }

    analysis = analyze_inputs(input_paths)
    primary = analysis['primary']
    is_mixed = analysis['isMixed']
    scope = analysis['strictestScope']

    first = Path(input_paths[0])
    if is_mixed:
        lib_name = 'Pacote Misto'
        author = 'Múltiplos autores (revisar)'
        origin = ' + '.join(pkg['origin'] or pkg['label'] for pkg in analysis['packages'])[:160]
        license_str = (
            'Recursos misturados — revisar licenças'
            if scope in ('private', 'pending')
            else 'Recursos misturados (escopo mais restritivo aplicado)'
        )
        category = primary['category']
    else:
        if len(input_paths) == 1:
            raw_title = first.name
        else:
            parents = {Path(p).resolve().parent for p in input_paths}
            raw_title = next(iter(parents)).name if len(parents) == 1 else (primary['origin'] or first.stem)
        lib_name = clean_display_name(raw_title)
        category = primary['category']
        author = primary['author']
        origin = primary['origin']
        license_str = primary['license']

    profile = CATEGORY_TO_PROFILE[category]
    prof_cfg = fp.PROFILES[profile]
    return {
        'library_name': lib_name,
        'category': category,
        'profile': profile,
        'max_texture': prof_cfg['maxTexture'],
        'target_tris': prof_cfg['targetTris'],
        'output_dir': str(default_output_root(lib_name)),
        'author': author,
        'origin': origin,
        'license': license_str,
        'license_scope': scope,
        'restricted': scope != 'cc0',
        'is_mixed': is_mixed,
        'packages': analysis['packages'],
    }


def evaluate_license_state(cfg: ConverterConfig) -> dict:
    """Evaluate effective 4-tier permission policy and guardrails for the current form config."""
    analysis = analyze_inputs(cfg.inputs)
    joined_inputs = ' '.join(cfg.inputs)
    policy = fp.classify_license_policy(
        cfg.author,
        cfg.origin,
        cfg.license,
        '',
        source_hint=joined_inputs,
        requested_scope=cfg.license_scope,
        private_flag=(cfg.license_scope == 'private'),
    )
    max_allowed = policy['maxAllowedScope']
    if analysis['isMixed']:
        # Mixed batch cannot exceed the strictest recognized package scope
        known_scopes = [p['scope'] for p in analysis['packages'] if not p['packageKey'].startswith('custom:')]
        if known_scopes:
            max_allowed = fp.strictest_scope(max_allowed, *known_scopes)
    effective = fp.strictest_scope(cfg.license_scope, max_allowed)
    exceeds_limit = fp.SCOPE_RANK.get(cfg.license_scope, 3) < fp.SCOPE_RANK.get(max_allowed, 3)

    if effective == 'cc0':
        summary = 'A — CC0: redistribuição pública e biblioteca independente WorldForge autorizadas.'
        tone = 'ok'
    elif effective == 'project':
        summary = (
            'B — Integração ao MMORPG: biblioteca local/projeto e integração ao jogo/repositório autorizadas; '
            'exportação independente para terceiros bloqueada (não CC0).'
        )
        tone = 'gold'
    elif effective == 'private':
        summary = (
            'C — Somente desenvolvimento privado: biblioteca bloqueada; conversão local em GLB individual '
            '(Modo A) permanece permitida.'
        )
        tone = 'warn'
    else:
        summary = (
            'D — Licença pendente: biblioteca bloqueada até confirmação da licença; conversão local em GLB '
            'individual (Modo A) permanece permitida.'
        )
        tone = 'warn'

    if analysis['isMixed']:
        summary = f'Recursos misturados ({len(analysis["packages"])} pacotes). {summary}'

    return {
        'effectiveScope': effective,
        'maxAllowedScope': max_allowed,
        'exceedsLimit': exceeds_limit,
        'isMixed': analysis['isMixed'],
        'packages': analysis['packages'],
        'policy': policy,
        'summary': summary,
        'tone': tone,
    }


def detect_restriction(cfg: ConverterConfig) -> tuple[bool, str]:
    state = evaluate_license_state(cfg)
    eff = state['effectiveScope']
    return (eff != 'cc0'), state['summary']


def validate_config(cfg: ConverterConfig) -> tuple[list[str], list[str]]:
    """Return (errors, warnings) before starting conversion."""
    errors: list[str] = []
    warnings: list[str] = []

    if not cfg.inputs:
        errors.append('Selecione ao menos um arquivo, pasta ou ZIP de entrada.')
    if not cfg.output_dir.strip():
        errors.append('Informe uma pasta de destino.')
    if cfg.profile not in fp.PROFILES:
        errors.append(f'Perfil inválido: {cfg.profile}.')
    if not (16 <= int(cfg.max_texture) <= fp.MAX_IMAGE_DIM):
        errors.append(f'Resolução máxima deve ficar entre 16 e {fp.MAX_IMAGE_DIM} px.')
    if cfg.optimize_dense and not (100 <= int(cfg.target_tris) <= fp.MAX_TRIANGLES):
        errors.append(f'Triângulos alvo deve ficar entre 100 e {fp.MAX_TRIANGLES}.')

    state = evaluate_license_state(cfg)
    eff = state['effectiveScope']
    if state['exceedsLimit']:
        errors.append(
            f'A permissão selecionada ({PERMISSION_LABELS.get(cfg.license_scope, cfg.license_scope)}) '
            f'excede o limite permitido para este recurso ({PERMISSION_LABELS.get(state["maxAllowedScope"], state["maxAllowedScope"])}).'
        )
    if state['isMixed']:
        warnings.append(
            f'Lote com recursos misturados ({len(state["packages"])} pacotes). Escopo efetivo limitado a {PERMISSION_LABELS[eff]}.'
        )

    if cfg.output_mode == 'library':
        if not cfg.library_name.strip():
            errors.append('Informe o nome da biblioteca para o Modo B (Biblioteca).')
        if eff in ('private', 'pending'):
            errors.append(
                'Geração de biblioteca bloqueada para recursos privados ou com licença pendente. '
                'Use o Modo A — GLB individual para conversão local.'
            )
        elif not (cfg.author.strip() and cfg.origin.strip() and cfg.license.strip()):
            errors.append('Preencha Autor, Origem e Licença confirmada para gerar biblioteca.')
        elif eff == 'project':
            warnings.append(state['summary'])
    else:
        if eff in ('private', 'pending', 'project'):
            warnings.append(state['summary'])

    return errors, warnings


def build_pipeline_namespace(cfg: ConverterConfig) -> argparse.Namespace:
    state = evaluate_license_state(cfg)
    eff = state['effectiveScope']
    lib_slug, lib_display = fp.make_library_identity(cfg.library_name, Path(cfg.output_dir).name or 'biblioteca')
    out_dir = Path(cfg.output_dir).resolve()
    can_pack_library = eff in ('cc0', 'project') and bool(cfg.author.strip() and cfg.origin.strip() and cfg.license.strip())
    library_path = str(out_dir / f'{lib_slug}.json') if (cfg.output_mode == 'library' and can_pack_library) else ''

    return argparse.Namespace(
        input=list(cfg.inputs),
        output=str(out_dir),
        profile=cfg.profile,
        author=cfg.author.strip(),
        origin=cfg.origin.strip(),
        license=cfg.license.strip(),
        license_scope=eff,
        share=(eff == 'cc0'),
        private=(eff == 'private'),
        library=library_path,
        library_name=lib_display,
        previous_inventory=cfg.previous_inventory.strip(),
        scale=1.0,
        max_texture=int(cfg.max_texture),
        image_format=None,
        jpeg_quality=85,
        group_mode='auto',
        include=None,
        limit=0,
        max_files=0,
        dense_threshold=None,
        optimize_dense=bool(cfg.optimize_dense),
        target_tris=int(cfg.target_tris),
        blender=cfg.blender_path.strip() or None,
        force=not bool(cfg.use_cache),
        quiet=True,
    )


def format_bytes(size: int) -> str:
    if size < 1024:
        return f'{size} B'
    if size < 1024 * 1024:
        return f'{size / 1024:.1f} KB'
    return f'{size / (1024 * 1024):.2f} MB'


def open_folder_in_os(path: Path) -> bool:
    target = path.resolve()
    target.mkdir(parents=True, exist_ok=True)
    try:
        if os.name == 'nt':
            os.startfile(str(target))  # type: ignore[attr-defined]
            return True
        if sys.platform == 'darwin':
            subprocess.Popen(['open', str(target)])
            return True
        subprocess.Popen(['xdg-open', str(target)])
        return True
    except Exception:
        return False


def enable_windows_dpi_awareness() -> str:
    """Enable Per-Monitor DPI awareness on Windows before creating the Tk root."""
    if os.name != 'nt':
        return 'non-windows'
    try:
        user32 = ctypes.windll.user32
        # DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
        if hasattr(user32, 'SetProcessDpiAwarenessContext'):
            if user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4)):
                return 'per-monitor-v2'
    except Exception:
        pass
    try:
        shcore = ctypes.windll.shcore
        if hasattr(shcore, 'SetProcessDpiAwareness'):
            # 2 = PROCESS_PER_MONITOR_DPI_AWARE, 1 = PROCESS_SYSTEM_DPI_AWARE
            for mode, label in ((2, 'per-monitor'), (1, 'system')):
                rc = shcore.SetProcessDpiAwareness(mode)
                if rc in (0, -2147024891):  # S_OK or E_ACCESSDENIED (already set)
                    return label
    except Exception:
        pass
    try:
        if ctypes.windll.user32.SetProcessDPIAware():
            return 'legacy-system'
    except Exception:
        pass
    return 'unaware'


def get_monitor_work_area(root) -> dict:
    """Return active monitor work area (excluding taskbar) and DPI scale, multi-monitor aware."""
    work_x = 0
    work_y = 0
    work_w = max(800, int(root.winfo_screenwidth()))
    work_h = max(600, int(root.winfo_screenheight()))
    dpi = 96.0
    monitor_source = 'tk-screen'

    if os.name == 'nt':
        try:
            class POINT(ctypes.Structure):
                _fields_ = [('x', ctypes.c_long), ('y', ctypes.c_long)]

            class RECT(ctypes.Structure):
                _fields_ = [('left', ctypes.c_long), ('top', ctypes.c_long),
                            ('right', ctypes.c_long), ('bottom', ctypes.c_long)]

            class MONITORINFO(ctypes.Structure):
                _fields_ = [('cbSize', ctypes.c_ulong), ('rcMonitor', RECT),
                            ('rcWork', RECT), ('dwFlags', ctypes.c_ulong)]

            user32 = ctypes.windll.user32
            pt = POINT()
            hmon = None
            if user32.GetCursorPos(ctypes.byref(pt)):
                # MONITOR_DEFAULTTONEAREST = 2
                hmon = user32.MonitorFromPoint(pt, 2)
            if not hmon:
                hmon = user32.MonitorFromPoint(POINT(0, 0), 1)
            if hmon:
                mi = MONITORINFO()
                mi.cbSize = ctypes.sizeof(MONITORINFO)
                if user32.GetMonitorInfoW(hmon, ctypes.byref(mi)):
                    rc = mi.rcWork
                    w = int(rc.right - rc.left)
                    h = int(rc.bottom - rc.top)
                    if w >= 640 and h >= 420:
                        work_x, work_y, work_w, work_h = int(rc.left), int(rc.top), w, h
                        monitor_source = 'win32-monitor'
                try:
                    dpi_x = ctypes.c_uint(96)
                    dpi_y = ctypes.c_uint(96)
                    # MDT_EFFECTIVE_DPI = 0
                    if ctypes.windll.shcore.GetDpiForMonitor(hmon, 0, ctypes.byref(dpi_x), ctypes.byref(dpi_y)) == 0:
                        if 72 <= dpi_x.value <= 384:
                            dpi = float(dpi_x.value)
                except Exception:
                    pass
            if monitor_source == 'tk-screen':
                rc = RECT()
                # SPI_GETWORKAREA = 0x0030
                if user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(rc), 0):
                    w = int(rc.right - rc.left)
                    h = int(rc.bottom - rc.top)
                    if w >= 640 and h >= 420:
                        work_x, work_y, work_w, work_h = int(rc.left), int(rc.top), w, h
                        monitor_source = 'win32-workarea'
        except Exception:
            pass

    if dpi == 96.0:
        try:
            fpix = float(root.winfo_fpixels('1i'))
            if 72.0 <= fpix <= 384.0:
                dpi = fpix
        except Exception:
            pass

    dpi_scale = max(1.0, round(dpi / 96.0, 3))
    return {
        'workX': work_x,
        'workY': work_y,
        'workW': work_w,
        'workH': work_h,
        'dpi': round(dpi, 1),
        'dpiScale': dpi_scale,
        'source': monitor_source,
    }


def compute_window_layout(
    work_w: int,
    work_h: int,
    dpi_scale: float = 1.0,
    work_x: int = 0,
    work_y: int = 0,
    is_windows: bool | None = None,
) -> dict:
    """Compute DPI- and work-area-aware window geometry, minsize, and responsive split metrics."""
    win_platform = (os.name == 'nt') if is_windows is None else bool(is_windows)
    scale = max(1.0, min(2.5, float(dpi_scale)))
    safe_w = max(640, int(work_w))
    safe_h = max(480, int(work_h))

    margin_x = max(16, int(round(24 * scale)))
    margin_y = max(16, int(round(24 * scale)))
    normal_w = max(640, min(int(round(safe_w * 0.90)), safe_w - margin_x))
    normal_h = max(480, min(int(round(safe_h * 0.90)), safe_h - margin_y))
    pos_x = int(work_x) + max(0, (safe_w - normal_w) // 2)
    pos_y = int(work_y) + max(0, (safe_h - normal_h) // 2)

    target_min_w = int(round(780 * min(scale, 1.4)))
    target_min_h = int(round(560 * min(scale, 1.4)))
    min_w = min(target_min_w, max(560, normal_w - 20))
    min_h = min(target_min_h, max(420, normal_h - 20))

    col_min = max(260, min(int(round(360 * min(scale, 1.35))), int(min_w * 0.46)))
    header_h = max(50, int(round(56 * min(scale, 1.5))))
    footer_h = max(26, int(round(28 * min(scale, 1.5))))
    row_h = max(22, int(round(24 * scale)))

    return {
        'geometry': f'{normal_w}x{normal_h}+{pos_x}+{pos_y}',
        'normalW': normal_w,
        'normalH': normal_h,
        'posX': pos_x,
        'posY': pos_y,
        'minW': min_w,
        'minH': min_h,
        'leftMin': col_min,
        'rightMin': col_min,
        'headerHeight': header_h,
        'footerHeight': footer_h,
        'rowHeight': row_h,
        'dpiScale': scale,
        'startMaximized': win_platform,
    }


def run_environment_check() -> dict:
    info: dict = {
        'python': sys.executable,
        'pythonVersion': sys.version.split()[0],
        'repoRoot': str(REPO_ROOT),
        'prepareScript': (SCRIPT_DIR / 'forge_prepare.py').exists(),
        'blenderWorker': (SCRIPT_DIR / 'forge_blender.py').exists(),
        'tkinter': False,
        'tkVersion': '',
        'blender': '',
        'blenderVersion': '',
    }
    try:
        dpi_mode = enable_windows_dpi_awareness()
        import tkinter as tk
        info['tkinter'] = True
        info['tkVersion'] = str(tk.TkVersion)
        info['dpiAwareness'] = dpi_mode
    except Exception as exc:
        info['tkinterError'] = str(exc)
    try:
        blender = fp.find_blender()
        info['blender'] = blender
        info['blenderVersion'] = fp.detect_blender_version(blender)
    except Exception as exc:
        info['blenderError'] = str(exc)
    return info


class ForgeAssetConverterApp:
    """Tkinter desktop interface for Forge Asset Converter."""

    def __init__(self, root, start_maximized: bool | None = None):
        import tkinter as tk
        from tkinter import ttk

        self.tk = tk
        self.ttk = ttk
        self.root = root
        self.root.title(APP_TITLE)
        self.root.configure(bg=COLORS['canvas'])
        self.root.resizable(True, True)

        self.monitor_info = get_monitor_work_area(self.root)
        try:
            self.root.tk.call('tk', 'scaling', self.monitor_info['dpi'] / 72.0)
        except Exception:
            pass
        self.layout_metrics = compute_window_layout(
            self.monitor_info['workW'],
            self.monitor_info['workH'],
            dpi_scale=self.monitor_info['dpiScale'],
            work_x=self.monitor_info['workX'],
            work_y=self.monitor_info['workY'],
        )
        self.root.geometry(self.layout_metrics['geometry'])
        self.root.minsize(self.layout_metrics['minW'], self.layout_metrics['minH'])
        self._start_maximized = (
            self.layout_metrics['startMaximized'] if start_maximized is None else bool(start_maximized)
        )

        self.inputs: list[str] = []
        self.user_edited_lib_name = False
        self.user_edited_output_dir = False
        self.running = False
        self.cancel_event: threading.Event | None = None
        self.worker_thread: threading.Thread | None = None
        self.event_queue: queue.Queue[dict] = queue.Queue()
        self.last_output_dir: Path = default_output_root('')
        self.warning_count = 0
        self.done_count = 0
        self.cached_count = 0
        self.rejected_count = 0
        self.library_count = 0

        # Tk variables
        self.var_output_mode = tk.StringVar(value='library')
        self.var_library_name = tk.StringVar(value='')
        self.var_category = tk.StringVar(value='Objetos')
        self.var_profile = tk.StringVar(value='objects')
        self.var_max_texture = tk.StringVar(value=str(fp.PROFILES['objects']['maxTexture']))
        self.var_output_dir = tk.StringVar(value=str(default_output_root('')))
        self.var_author = tk.StringVar(value='')
        self.var_origin = tk.StringVar(value='')
        self.var_license = tk.StringVar(value='')
        self.var_license_scope = tk.StringVar(value='pending')
        self.var_permission_label = tk.StringVar(value=PERMISSION_LABELS['pending'])
        self._suppress_license_trace = False
        self.var_optimize_dense = tk.BooleanVar(value=False)
        self.var_target_tris = tk.StringVar(value=str(fp.PROFILES['objects']['targetTris']))
        self.var_use_cache = tk.BooleanVar(value=True)
        self.var_blender_path = tk.StringVar(value='')
        self.var_blender_status = tk.StringVar(value='Detectando Blender...')
        self.var_status = tk.StringVar(value='Pronto. Selecione arquivos, pasta ou ZIP para começar.')
        self.var_progress = tk.DoubleVar(value=0.0)
        self.var_license_banner = tk.StringVar(value='')
        self.var_input_summary = tk.StringVar(value='Nenhuma entrada selecionada.')

        self._setup_styles()
        self._build_layout()
        self._bind_events()
        self._detect_blender_initial()
        self._refresh_license_state()
        self._refresh_mode_ui()
        self._toggle_optimize_entry()
        self._apply_initial_window_state()
        self.root.protocol('WM_DELETE_WINDOW', self._on_close)
        self.root.after(80, self._poll_queue)

    def _apply_initial_window_state(self):
        self.root.update_idletasks()
        if not self._start_maximized:
            return
        try:
            if os.name == 'nt':
                self.root.state('zoomed')
            else:
                self.root.attributes('-zoomed', True)
        except Exception:
            pass

    def _setup_styles(self):
        style = self.ttk.Style(self.root)
        try:
            style.theme_use('clam')
        except Exception:
            pass

        style.configure('.', background=COLORS['panel'], foreground=COLORS['ink'], font=('Segoe UI', 9))
        style.configure('Canvas.TFrame', background=COLORS['canvas'])
        style.configure('Panel.TFrame', background=COLORS['panel'])
        style.configure('Card.TLabelframe', background=COLORS['panel'], foreground=COLORS['gold'],
                        bordercolor=COLORS['line'], relief='solid', borderwidth=1)
        style.configure('Card.TLabelframe.Label', background=COLORS['panel'], foreground=COLORS['gold'],
                        font=('Segoe UI', 9, 'bold'))
        style.configure('TLabel', background=COLORS['panel'], foreground=COLORS['ink'])
        style.configure('Muted.TLabel', background=COLORS['panel'], foreground=COLORS['muted'], font=('Segoe UI', 8))
        style.configure('Gold.TLabel', background=COLORS['panel'], foreground=COLORS['gold'], font=('Segoe UI', 9, 'bold'))
        style.configure('Header.TFrame', background=COLORS['panel'])
        style.configure('TEntry', fieldbackground=COLORS['input'], foreground=COLORS['ink'],
                        insertcolor=COLORS['gold'], bordercolor=COLORS['line'], lightcolor=COLORS['line'],
                        darkcolor=COLORS['line'])
        style.map('TEntry', bordercolor=[('focus', COLORS['gold'])])
        style.configure('TCombobox', fieldbackground=COLORS['input'], background=COLORS['panel_alt'],
                        foreground=COLORS['ink'], arrowcolor=COLORS['gold'], bordercolor=COLORS['line'],
                        selectbackground=COLORS['gold_bg'], selectforeground=COLORS['gold'])
        style.map('TCombobox', fieldbackground=[('readonly', COLORS['input']), ('disabled', COLORS['panel_alt'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('TSpinbox', fieldbackground=COLORS['input'], background=COLORS['panel_alt'],
                        foreground=COLORS['ink'], arrowcolor=COLORS['gold'], bordercolor=COLORS['line'])
        style.map('TSpinbox', fieldbackground=[('disabled', COLORS['panel_alt'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('TCheckbutton', background=COLORS['panel'], foreground=COLORS['ink'])
        style.map('TCheckbutton', background=[('active', COLORS['panel'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('TRadiobutton', background=COLORS['panel'], foreground=COLORS['ink'])
        style.map('TRadiobutton', background=[('active', COLORS['panel'])],
                  foreground=[('selected', COLORS['gold'])])
        style.configure('TButton', background=COLORS['panel_alt'], foreground=COLORS['ink'],
                        bordercolor=COLORS['line_strong'], focusthickness=1, focuscolor=COLORS['gold'],
                        padding=(10, 5))
        style.map('TButton', background=[('active', COLORS['hover']), ('disabled', COLORS['panel'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('Primary.TButton', background=COLORS['gold'], foreground=COLORS['gold_ink'],
                        bordercolor=COLORS['gold_border'], font=('Segoe UI', 9, 'bold'), padding=(14, 7))
        style.map('Primary.TButton', background=[('active', '#f8d493'), ('disabled', COLORS['gold_bg'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('Danger.TButton', background='#3a2024', foreground=COLORS['error'],
                        bordercolor='#6e353d', padding=(12, 7))
        style.map('Danger.TButton', background=[('active', '#4c282d'), ('disabled', COLORS['panel'])],
                  foreground=[('disabled', COLORS['muted'])])
        style.configure('Gold.Horizontal.TProgressbar', troughcolor=COLORS['input'], background=COLORS['gold'],
                        bordercolor=COLORS['line'], lightcolor=COLORS['gold'], darkcolor=COLORS['gold_border'])
        style.configure('TNotebook', background=COLORS['panel'], bordercolor=COLORS['line'], tabmargins=(2, 2, 2, 0))
        style.configure('TNotebook.Tab', background=COLORS['panel_alt'], foreground=COLORS['muted'],
                        padding=(12, 6), bordercolor=COLORS['line'])
        style.map('TNotebook.Tab', background=[('selected', COLORS['gold_bg'])],
                  foreground=[('selected', COLORS['gold'])])
        style.configure('Treeview', background=COLORS['input'], fieldbackground=COLORS['input'],
                        foreground=COLORS['ink'], bordercolor=COLORS['line'],
                        rowheight=self.layout_metrics['rowHeight'])
        style.configure('Treeview.Heading', background=COLORS['panel_alt'], foreground=COLORS['gold'],
                        bordercolor=COLORS['line'], font=('Segoe UI', 8, 'bold'))
        style.map('Treeview', background=[('selected', COLORS['gold_bg'])],
                  foreground=[('selected', COLORS['gold'])])

        self.root.option_add('*TCombobox*Listbox.background', COLORS['input'])
        self.root.option_add('*TCombobox*Listbox.foreground', COLORS['ink'])
        self.root.option_add('*TCombobox*Listbox.selectBackground', COLORS['gold_bg'])
        self.root.option_add('*TCombobox*Listbox.selectForeground', COLORS['gold'])

    def _build_layout(self):
        tk = self.tk
        ttk = self.ttk

        # Header
        header = tk.Frame(self.root, bg=COLORS['panel'], height=self.layout_metrics['headerHeight'],
                          highlightthickness=1, highlightbackground=COLORS['line'])
        header.pack(fill='x', side='top')
        header.pack_propagate(False)

        brand_wrap = tk.Frame(header, bg=COLORS['panel'])
        brand_wrap.pack(side='left', padx=16, pady=8)
        tk.Label(brand_wrap, text='◆', bg=COLORS['panel'], fg=COLORS['gold'],
                 font=('Georgia', 16, 'bold')).pack(side='left', padx=(0, 8))
        tk.Label(brand_wrap, text=APP_TITLE, bg=COLORS['panel'], fg=COLORS['gold_title'],
                 font=('Georgia', 14, 'bold')).pack(side='left')
        tk.Label(brand_wrap, text='  ·  WorldForge R3.1e', bg=COLORS['panel'], fg=COLORS['muted'],
                 font=('Segoe UI', 9)).pack(side='left', pady=(3, 0))

        blender_wrap = tk.Frame(header, bg=COLORS['panel'])
        blender_wrap.pack(side='right', padx=14)
        self.lbl_blender = tk.Label(blender_wrap, textvariable=self.var_blender_status,
                                    bg=COLORS['panel'], fg=COLORS['ok'], font=('Segoe UI', 9))
        self.lbl_blender.pack(side='left', padx=(0, 10))
        self.btn_blender = ttk.Button(blender_wrap, text='Selecionar Blender…', command=self._choose_blender)
        self.btn_blender.pack(side='left')

        # Main split body
        body = ttk.Frame(self.root, style='Canvas.TFrame')
        body.pack(fill='both', expand=True, padx=12, pady=10)
        body.columnconfigure(0, weight=5, minsize=self.layout_metrics['leftMin'])
        body.columnconfigure(1, weight=6, minsize=self.layout_metrics['rightMin'])
        body.rowconfigure(0, weight=1)

        # Left column with vertical scrollbar for smaller displays
        left_host = tk.Frame(body, bg=COLORS['canvas'])
        left_host.grid(row=0, column=0, sticky='nsew', padx=(0, 10))
        left_host.rowconfigure(0, weight=1)
        left_host.columnconfigure(0, weight=1)

        self.left_canvas = tk.Canvas(left_host, bg=COLORS['canvas'], highlightthickness=0)
        left_scroll = ttk.Scrollbar(left_host, orient='vertical', command=self.left_canvas.yview)
        self.left_canvas.configure(yscrollcommand=left_scroll.set)
        self.left_canvas.grid(row=0, column=0, sticky='nsew')
        left_scroll.grid(row=0, column=1, sticky='ns')

        left = ttk.Frame(self.left_canvas, style='Canvas.TFrame')
        self.left_window = self.left_canvas.create_window((0, 0), window=left, anchor='nw')
        left.bind('<Configure>', lambda _e: self.left_canvas.configure(scrollregion=self.left_canvas.bbox('all')))
        self.left_canvas.bind('<Configure>', self._on_left_canvas_resize)
        self.left_canvas.bind('<Enter>', lambda _e: self.root.bind_all('<MouseWheel>', self._on_left_mousewheel))
        self.left_canvas.bind('<Leave>', lambda _e: self.root.unbind_all('<MouseWheel>'))

        # 1. Output mode
        mode_card = ttk.LabelFrame(left, text='1. Modo de saída', style='Card.TLabelframe', padding=10)
        mode_card.pack(fill='x', pady=(0, 8))
        ttk.Radiobutton(
            mode_card,
            text='A — GLB individual (converte para GLB compatível com WorldForge; permite privados locais)',
            variable=self.var_output_mode,
            value='glb',
            command=self._refresh_mode_ui,
        ).pack(anchor='w', pady=(0, 4))
        ttk.Radiobutton(
            mode_card,
            text='B — Biblioteca WorldForge (empacota em JSON world-forge-glb-v1 deduplicado)',
            variable=self.var_output_mode,
            value='library',
            command=self._refresh_mode_ui,
        ).pack(anchor='w')

        # 2. Input selection
        in_card = ttk.LabelFrame(left, text='2. Entrada (BLEND, GLB, glTF, FBX, OBJ, ZIP)', style='Card.TLabelframe', padding=10)
        in_card.pack(fill='x', pady=(0, 8))

        btn_row = ttk.Frame(in_card)
        btn_row.pack(fill='x', pady=(0, 6))
        self.btn_add_one = ttk.Button(btn_row, text='+ Arquivo', command=self._add_single_file)
        self.btn_add_multi = ttk.Button(btn_row, text='+ Múltiplos', command=self._add_multiple_files)
        self.btn_add_folder = ttk.Button(btn_row, text='+ Pasta', command=self._add_folder)
        self.btn_add_zip = ttk.Button(btn_row, text='+ ZIP', command=self._add_zip)
        for b in (self.btn_add_one, self.btn_add_multi, self.btn_add_folder, self.btn_add_zip):
            b.pack(side='left', padx=(0, 5))

        list_wrap = tk.Frame(in_card, bg=COLORS['input'], highlightthickness=1, highlightbackground=COLORS['line'])
        list_wrap.pack(fill='x')
        self.input_listbox = tk.Listbox(
            list_wrap,
            height=5,
            bg=COLORS['input'],
            fg=COLORS['ink'],
            selectbackground=COLORS['gold_bg'],
            selectforeground=COLORS['gold'],
            highlightthickness=0,
            borderwidth=0,
            activestyle='none',
            font=('Segoe UI', 9),
        )
        in_sb = ttk.Scrollbar(list_wrap, orient='vertical', command=self.input_listbox.yview)
        self.input_listbox.configure(yscrollcommand=in_sb.set)
        self.input_listbox.pack(side='left', fill='both', expand=True, padx=4, pady=4)
        in_sb.pack(side='right', fill='y')

        in_footer = ttk.Frame(in_card)
        in_footer.pack(fill='x', pady=(6, 0))
        ttk.Label(in_footer, textvariable=self.var_input_summary, style='Muted.TLabel').pack(side='left')
        self.btn_clear_in = ttk.Button(in_footer, text='Limpar', command=self._clear_inputs)
        self.btn_clear_in.pack(side='right')
        self.btn_remove_in = ttk.Button(in_footer, text='Remover', command=self._remove_selected_input)
        self.btn_remove_in.pack(side='right', padx=(0, 5))

        # 3. Settings
        cfg_card = ttk.LabelFrame(left, text='3. Configurações', style='Card.TLabelframe', padding=10)
        cfg_card.pack(fill='x', pady=(0, 8))
        cfg_card.columnconfigure(1, weight=1)
        cfg_card.columnconfigure(3, weight=1)

        ttk.Label(cfg_card, text='Nome da biblioteca').grid(row=0, column=0, sticky='w', pady=3, padx=(0, 8))
        self.ent_lib_name = ttk.Entry(cfg_card, textvariable=self.var_library_name)
        self.ent_lib_name.grid(row=0, column=1, columnspan=3, sticky='ew', pady=3)

        ttk.Label(cfg_card, text='Categoria').grid(row=1, column=0, sticky='w', pady=3, padx=(0, 8))
        self.cmb_category = ttk.Combobox(cfg_card, textvariable=self.var_category,
                                         values=['Objetos', 'Rochas'], state='readonly', width=14)
        self.cmb_category.grid(row=1, column=1, sticky='ew', pady=3, padx=(0, 10))

        ttk.Label(cfg_card, text='Resolução máx. (px)').grid(row=1, column=2, sticky='w', pady=3, padx=(0, 8))
        self.cmb_max_tex = ttk.Combobox(cfg_card, textvariable=self.var_max_texture,
                                        values=[str(v) for v in TEXTURE_CHOICES], state='readonly', width=10)
        self.cmb_max_tex.grid(row=1, column=3, sticky='ew', pady=3)

        ttk.Label(cfg_card, text='Perfil').grid(row=2, column=0, sticky='w', pady=3, padx=(0, 8))
        self.cmb_profile = ttk.Combobox(
            cfg_card,
            values=[PROFILE_LABELS['objects'], PROFILE_LABELS['rocks']],
            state='readonly',
        )
        self.cmb_profile.current(0)
        self.cmb_profile.grid(row=2, column=1, columnspan=3, sticky='ew', pady=3)

        ttk.Label(cfg_card, text='Pasta de destino').grid(row=3, column=0, sticky='w', pady=3, padx=(0, 8))
        dest_wrap = ttk.Frame(cfg_card)
        dest_wrap.grid(row=3, column=1, columnspan=3, sticky='ew', pady=3)
        dest_wrap.columnconfigure(0, weight=1)
        self.ent_out_dir = ttk.Entry(dest_wrap, textvariable=self.var_output_dir)
        self.ent_out_dir.grid(row=0, column=0, sticky='ew', padx=(0, 6))
        self.btn_choose_out = ttk.Button(dest_wrap, text='Escolher…', command=self._choose_output_dir)
        self.btn_choose_out.grid(row=0, column=1)

        # 4. Licensing & credits
        lic_card = ttk.LabelFrame(left, text='4. Autoria, origem e licença', style='Card.TLabelframe', padding=10)
        lic_card.pack(fill='x', pady=(0, 8))
        lic_card.columnconfigure(1, weight=1)
        lic_card.columnconfigure(3, weight=1)

        ttk.Label(lic_card, text='Autor').grid(row=0, column=0, sticky='w', pady=3, padx=(0, 8))
        self.ent_author = ttk.Entry(lic_card, textvariable=self.var_author)
        self.ent_author.grid(row=0, column=1, sticky='ew', pady=3, padx=(0, 10))

        ttk.Label(lic_card, text='Origem / Pacote').grid(row=0, column=2, sticky='w', pady=3, padx=(0, 8))
        self.ent_origin = ttk.Entry(lic_card, textvariable=self.var_origin)
        self.ent_origin.grid(row=0, column=3, sticky='ew', pady=3)

        ttk.Label(lic_card, text='Licença').grid(row=1, column=0, sticky='w', pady=3, padx=(0, 8))
        self.ent_license = ttk.Entry(lic_card, textvariable=self.var_license)
        self.ent_license.grid(row=1, column=1, columnspan=3, sticky='ew', pady=3)

        ttk.Label(lic_card, text='Permissão').grid(row=2, column=0, sticky='w', pady=(5, 3), padx=(0, 8))
        self.cmb_permission = ttk.Combobox(
            lic_card,
            textvariable=self.var_permission_label,
            values=[PERMISSION_LABELS[k] for k in PERMISSION_ORDER],
            state='readonly',
        )
        self.cmb_permission.grid(row=2, column=1, columnspan=3, sticky='ew', pady=(5, 3))

        self.lbl_lic_banner = tk.Label(
            lic_card,
            textvariable=self.var_license_banner,
            bg=COLORS['panel'],
            fg=COLORS['muted'],
            wraplength=max(240, self.layout_metrics['leftMin'] - 36),
            justify='left',
            font=('Segoe UI', 8),
        )
        self.lbl_lic_banner.grid(row=3, column=0, columnspan=4, sticky='w', pady=(2, 0))

        # 5. Optimization & cache
        opt_card = ttk.LabelFrame(left, text='5. Geometria e cache incremental', style='Card.TLabelframe', padding=10)
        opt_card.pack(fill='x', pady=(0, 4))
        opt_card.columnconfigure(1, weight=1)

        self.chk_optimize = ttk.Checkbutton(
            opt_card,
            text='Otimizar geometria densa (decimação controlada opcional — desativada por padrão)',
            variable=self.var_optimize_dense,
            command=self._toggle_optimize_entry,
        )
        self.chk_optimize.grid(row=0, column=0, columnspan=2, sticky='w', pady=(0, 4))

        ttk.Label(opt_card, text='Triângulos alvo').grid(row=1, column=0, sticky='w', pady=3, padx=(0, 8))
        self.spn_target_tris = ttk.Spinbox(
            opt_card,
            from_=500,
            to=200000,
            increment=1000,
            textvariable=self.var_target_tris,
            width=12,
        )
        self.spn_target_tris.grid(row=1, column=1, sticky='w', pady=3)

        self.chk_cache = ttk.Checkbutton(
            opt_card,
            text='Reutilizar cache incremental (.prepare-cache.json)',
            variable=self.var_use_cache,
        )
        self.chk_cache.grid(row=2, column=0, columnspan=2, sticky='w', pady=(6, 0))

        # Right column: Execution, Progress & Results
        right = ttk.Frame(body, style='Canvas.TFrame')
        right.grid(row=0, column=1, sticky='nsew')
        right.columnconfigure(0, weight=1)
        right.rowconfigure(2, weight=1)

        # Action bar
        act_card = ttk.LabelFrame(right, text='Execução', style='Card.TLabelframe', padding=10)
        act_card.grid(row=0, column=0, sticky='ew', pady=(0, 8))

        act_btns = ttk.Frame(act_card)
        act_btns.pack(fill='x')
        self.btn_run = ttk.Button(act_btns, text='Converter e gerar biblioteca',
                                  style='Primary.TButton', command=self._start_conversion)
        self.btn_run.pack(side='left', padx=(0, 8))
        self.btn_cancel = ttk.Button(act_btns, text='Cancelar', style='Danger.TButton',
                                     command=self._cancel_conversion, state='disabled')
        self.btn_cancel.pack(side='left', padx=(0, 8))
        self.btn_open_out = ttk.Button(act_btns, text='Abrir pasta de resultados', command=self._open_results_folder)
        self.btn_open_out.pack(side='right')

        # Progress card
        prog_card = ttk.LabelFrame(right, text='Progresso', style='Card.TLabelframe', padding=10)
        prog_card.grid(row=1, column=0, sticky='ew', pady=(0, 8))

        self.pbar = ttk.Progressbar(
            prog_card,
            orient='horizontal',
            mode='determinate',
            maximum=100,
            variable=self.var_progress,
            style='Gold.Horizontal.TProgressbar',
        )
        self.pbar.pack(fill='x', pady=(0, 6))

        ttk.Label(prog_card, textvariable=self.var_status).pack(anchor='w', pady=(0, 8))

        counters = ttk.Frame(prog_card)
        counters.pack(fill='x')
        self.lbl_cnt_done = tk.Label(counters, text='Concluídos: 0', bg=COLORS['panel_alt'], fg=COLORS['ok'],
                                     padx=8, pady=4, font=('Segoe UI', 8, 'bold'))
        self.lbl_cnt_cache = tk.Label(counters, text='Cache: 0', bg=COLORS['panel_alt'], fg=COLORS['gold'],
                                      padx=8, pady=4, font=('Segoe UI', 8, 'bold'))
        self.lbl_cnt_rej = tk.Label(counters, text='Rejeitados: 0', bg=COLORS['panel_alt'], fg=COLORS['error'],
                                    padx=8, pady=4, font=('Segoe UI', 8, 'bold'))
        self.lbl_cnt_warn = tk.Label(counters, text='Avisos: 0', bg=COLORS['panel_alt'], fg=COLORS['warn'],
                                     padx=8, pady=4, font=('Segoe UI', 8, 'bold'))
        self.lbl_cnt_lib = tk.Label(counters, text='Bibliotecas: 0', bg=COLORS['panel_alt'], fg=COLORS['ink'],
                                    padx=8, pady=4, font=('Segoe UI', 8, 'bold'))
        for pill in (self.lbl_cnt_done, self.lbl_cnt_cache, self.lbl_cnt_rej, self.lbl_cnt_warn, self.lbl_cnt_lib):
            pill.pack(side='left', padx=(0, 6))

        # Results Notebook
        self.notebook = ttk.Notebook(right)
        self.notebook.grid(row=2, column=0, sticky='nsew')

        # Tab 1: Completed models
        tab_done = ttk.Frame(self.notebook, style='Panel.TFrame', padding=6)
        tab_done.rowconfigure(0, weight=1)
        tab_done.columnconfigure(0, weight=1)
        cols_done = ('model', 'section', 'tris', 'tex', 'bytes', 'status')
        self.tree_done = ttk.Treeview(tab_done, columns=cols_done, show='headings')
        for cid, heading, width, anchor in (
            ('model', 'Modelo', 180, 'w'),
            ('section', 'Categoria', 74, 'center'),
            ('tris', 'Triângulos', 82, 'e'),
            ('tex', 'Textura máx.', 84, 'e'),
            ('bytes', 'Tamanho', 78, 'e'),
            ('status', 'Status', 100, 'center'),
        ):
            self.tree_done.heading(cid, text=heading)
            self.tree_done.column(cid, width=width, anchor=anchor)
        sb_done = ttk.Scrollbar(tab_done, orient='vertical', command=self.tree_done.yview)
        self.tree_done.configure(yscrollcommand=sb_done.set)
        self.tree_done.grid(row=0, column=0, sticky='nsew')
        sb_done.grid(row=0, column=1, sticky='ns')
        self.notebook.add(tab_done, text='Concluídos (0)')

        # Tab 2: Rejected models
        tab_rej = ttk.Frame(self.notebook, style='Panel.TFrame', padding=6)
        tab_rej.rowconfigure(0, weight=1)
        tab_rej.columnconfigure(0, weight=1)
        cols_rej = ('source', 'model', 'error')
        self.tree_rej = ttk.Treeview(tab_rej, columns=cols_rej, show='headings')
        for cid, heading, width in (
            ('source', 'Origem', 150),
            ('model', 'Modelo', 110),
            ('error', 'Motivo', 320),
        ):
            self.tree_rej.heading(cid, text=heading)
            self.tree_rej.column(cid, width=width, anchor='w')
        sb_rej = ttk.Scrollbar(tab_rej, orient='vertical', command=self.tree_rej.yview)
        self.tree_rej.configure(yscrollcommand=sb_rej.set)
        self.tree_rej.grid(row=0, column=0, sticky='nsew')
        sb_rej.grid(row=0, column=1, sticky='ns')
        self.notebook.add(tab_rej, text='Rejeitados (0)')

        # Tab 3: Warnings & Log
        tab_log = ttk.Frame(self.notebook, style='Panel.TFrame', padding=6)
        tab_log.rowconfigure(0, weight=1)
        tab_log.columnconfigure(0, weight=1)
        self.txt_log = tk.Text(
            tab_log,
            bg=COLORS['input'],
            fg=COLORS['ink'],
            insertbackground=COLORS['gold'],
            borderwidth=0,
            highlightthickness=1,
            highlightbackground=COLORS['line'],
            font=('Consolas', 9),
            wrap='word',
            state='disabled',
        )
        self.txt_log.tag_configure('info', foreground=COLORS['ink'])
        self.txt_log.tag_configure('ok', foreground=COLORS['ok'])
        self.txt_log.tag_configure('warn', foreground=COLORS['warn'])
        self.txt_log.tag_configure('error', foreground=COLORS['error'])
        sb_log = ttk.Scrollbar(tab_log, orient='vertical', command=self.txt_log.yview)
        self.txt_log.configure(yscrollcommand=sb_log.set)
        self.txt_log.grid(row=0, column=0, sticky='nsew')
        sb_log.grid(row=0, column=1, sticky='ns')
        self.notebook.add(tab_log, text='Avisos e Log')

        # Footer
        footer = tk.Frame(self.root, bg=COLORS['panel'], height=self.layout_metrics['footerHeight'],
                          highlightthickness=1, highlightbackground=COLORS['line'])
        footer.pack(fill='x', side='bottom')
        footer.pack_propagate(False)
        tk.Label(
            footer,
            text=f'Repositório: {REPO_ROOT}   ·   Formato compatível: {fp.FORMAT_ID}   ·   Originais preservados (somente leitura)',
            bg=COLORS['panel'],
            fg=COLORS['muted'],
            font=('Segoe UI', 8),
        ).pack(side='left', padx=14)

    def _on_left_canvas_resize(self, event):
        self.left_canvas.itemconfigure(self.left_window, width=event.width)
        wrap = max(220, event.width - 36)
        if hasattr(self, 'lbl_lic_banner'):
            self.lbl_lic_banner.configure(wraplength=wrap)

    def _on_left_mousewheel(self, event):
        bbox = self.left_canvas.bbox('all')
        if not bbox:
            return
        content_h = bbox[3] - bbox[1]
        if content_h <= self.left_canvas.winfo_height():
            return
        step = -1 if event.delta > 0 else 1
        self.left_canvas.yview_scroll(step * 2, 'units')

    def _bind_events(self):
        self.cmb_category.bind('<<ComboboxSelected>>', self._on_category_changed)
        self.cmb_profile.bind('<<ComboboxSelected>>', self._on_profile_changed)
        self.cmb_permission.bind('<<ComboboxSelected>>', self._on_permission_changed)
        self.ent_lib_name.bind('<KeyRelease>', self._on_lib_name_edited)
        self.ent_out_dir.bind('<KeyRelease>', self._on_out_dir_edited)
        for var in (self.var_author, self.var_origin, self.var_license):
            var.trace_add('write', lambda *_a: self._on_license_fields_changed())

    def _detect_blender_initial(self):
        try:
            exe = fp.find_blender()
            ver = fp.detect_blender_version(exe)
            self.var_blender_path.set(exe)
            self.var_blender_status.set(f'✓ {ver}')
            self.lbl_blender.configure(fg=COLORS['ok'])
            self._append_log(f'Blender detectado automaticamente: {ver} ({exe})', 'ok')
        except Exception as exc:
            self.var_blender_status.set('⚠ Blender não encontrado')
            self.lbl_blender.configure(fg=COLORS['error'])
            self._append_log(f'AVISO: {exc}', 'warn')

    def _choose_blender(self):
        from tkinter import filedialog
        chosen = filedialog.askopenfilename(
            parent=self.root,
            title='Selecionar executável do Blender',
            filetypes=[('Blender', 'blender.exe' if os.name == 'nt' else 'blender'), ('Todos os arquivos', '*.*')],
        )
        if chosen:
            ver = fp.detect_blender_version(chosen)
            self.var_blender_path.set(chosen)
            self.var_blender_status.set(f'✓ {ver}')
            self.lbl_blender.configure(fg=COLORS['ok'])
            self._append_log(f'Blender selecionado manualmente: {ver} ({chosen})', 'ok')

    def _initial_browse_dir(self) -> str:
        sources = REPO_ROOT / 'local-assets' / 'environment' / 'sources'
        if sources.exists():
            return str(sources)
        local_assets = REPO_ROOT / 'local-assets'
        if local_assets.exists():
            return str(local_assets)
        return str(REPO_ROOT)

    def _add_single_file(self):
        from tkinter import filedialog
        path = filedialog.askopenfilename(
            parent=self.root,
            title='Selecionar arquivo 3D ou ZIP',
            initialdir=self._initial_browse_dir(),
            filetypes=[
                ('Formatos suportados', '*.blend *.glb *.gltf *.fbx *.obj *.zip'),
                ('Blender (.blend)', '*.blend'),
                ('glTF / GLB', '*.glb *.gltf'),
                ('FBX / OBJ', '*.fbx *.obj'),
                ('Arquivos ZIP', '*.zip'),
            ],
        )
        if path:
            self._append_inputs([path])

    def _add_multiple_files(self):
        from tkinter import filedialog
        paths = filedialog.askopenfilenames(
            parent=self.root,
            title='Selecionar múltiplos arquivos 3D ou ZIP',
            initialdir=self._initial_browse_dir(),
            filetypes=[
                ('Formatos suportados', '*.blend *.glb *.gltf *.fbx *.obj *.zip'),
                ('Blender (.blend)', '*.blend'),
                ('glTF / GLB', '*.glb *.gltf'),
                ('FBX / OBJ', '*.fbx *.obj'),
                ('Arquivos ZIP', '*.zip'),
            ],
        )
        if paths:
            self._append_inputs(list(paths))

    def _add_folder(self):
        from tkinter import filedialog
        folder = filedialog.askdirectory(
            parent=self.root,
            title='Selecionar pasta com modelos 3D',
            initialdir=self._initial_browse_dir(),
        )
        if folder:
            self._append_inputs([folder])

    def _add_zip(self):
        from tkinter import filedialog
        paths = filedialog.askopenfilenames(
            parent=self.root,
            title='Selecionar arquivo(s) ZIP',
            initialdir=self._initial_browse_dir(),
            filetypes=[('Arquivos ZIP', '*.zip')],
        )
        if paths:
            self._append_inputs(list(paths))

    def _append_inputs(self, new_paths: list[str], interactive: bool = True):
        from tkinter import messagebox

        normalized = [str(Path(p).resolve()) for p in new_paths]
        if not normalized:
            return

        was_empty = len(self.inputs) == 0
        package_changed = False
        replace_existing = False
        if self.inputs:
            old_analysis = analyze_inputs(self.inputs)
            new_analysis = analyze_inputs(normalized)
            old_keys = set(old_analysis['packageKeys'])
            new_keys = set(new_analysis['packageKeys'])
            if old_keys != new_keys:
                package_changed = True
                if interactive:
                    old_names = ', '.join(p['label'] for p in old_analysis['packages'])
                    new_names = ', '.join(p['label'] for p in new_analysis['packages'])
                    choice = messagebox.askyesnocancel(
                        APP_TITLE,
                        f'Novo pacote detectado:\n'
                        f'• Atual: {old_names}\n'
                        f'• Novo: {new_names}\n\n'
                        f'Sim = Substituir lista atual e atualizar autoria/origem/licença.\n'
                        f'Não = Misturar pacotes no mesmo lote (aplica permissão mais restritiva).\n'
                        f'Cancelar = Manter seleção atual.',
                        parent=self.root,
                    )
                    if choice is None:
                        return
                    replace_existing = bool(choice)
                else:
                    replace_existing = True

        if replace_existing:
            self.inputs = []
            self.user_edited_lib_name = False
            self.user_edited_output_dir = False

        existing = {p.lower() for p in self.inputs}
        added = 0
        for norm in normalized:
            if norm.lower() not in existing:
                self.inputs.append(norm)
                existing.add(norm.lower())
                added += 1
        if added == 0 and not replace_existing:
            return

        self._refresh_input_list()
        if was_empty or replace_existing or package_changed:
            self._apply_inferred_defaults(force_metadata=True)
        self._refresh_license_state()

    def _remove_selected_input(self):
        sel = list(self.input_listbox.curselection())
        if not sel:
            return
        for idx in reversed(sel):
            if 0 <= idx < len(self.inputs):
                self.inputs.pop(idx)
        self._refresh_input_list()
        if not self.inputs:
            self._reset_package_metadata()
        else:
            self._apply_inferred_defaults(force_metadata=True)
        self._refresh_license_state()

    def _clear_inputs(self):
        self.inputs.clear()
        self.user_edited_lib_name = False
        self.user_edited_output_dir = False
        self._reset_package_metadata()
        self._refresh_input_list()
        self._refresh_license_state()

    def _reset_package_metadata(self):
        self._suppress_license_trace = True
        try:
            self.var_library_name.set('')
            self.var_output_dir.set(str(default_output_root('')))
            self.var_author.set('')
            self.var_origin.set('')
            self.var_license.set('')
            self._set_permission_scope('pending')
        finally:
            self._suppress_license_trace = False

    def _set_permission_scope(self, scope: str):
        eff = scope if scope in PERMISSION_LABELS else 'pending'
        self.var_license_scope.set(eff)
        self.var_permission_label.set(PERMISSION_LABELS[eff])

    def _on_permission_changed(self, _event=None):
        chosen = LABEL_TO_PERMISSION.get(self.var_permission_label.get(), 'pending')
        self.var_license_scope.set(chosen)
        self._refresh_license_state()

    def _on_license_fields_changed(self):
        if self._suppress_license_trace:
            return
        self._refresh_license_state()

    def _refresh_input_list(self):
        self.input_listbox.delete(0, 'end')
        for p in self.inputs:
            path_obj = Path(p)
            prefix = '[PASTA]' if path_obj.is_dir() else f'[{path_obj.suffix.upper().lstrip(".") or "ARQ"}]'
            self.input_listbox.insert('end', f'{prefix} {path_obj.name}  —  {path_obj.parent}')
        if not self.inputs:
            self.var_input_summary.set('Nenhuma entrada selecionada.')
            return
        resolved, skipped = fp.collect_inputs(self.inputs)
        msg = f'{len(self.inputs)} entrada(s) · {len(resolved)} arquivo(s) suportado(s)'
        if skipped:
            msg += f' · {len(skipped)} ignorado(s)'
        self.var_input_summary.set(msg)

    def _apply_inferred_defaults(self, force_metadata: bool = False):
        inferred = infer_defaults_from_inputs(self.inputs)
        self._suppress_license_trace = True
        try:
            if force_metadata or not self.user_edited_lib_name:
                self.var_library_name.set(inferred['library_name'])
                self.user_edited_lib_name = False
            if force_metadata or not self.user_edited_output_dir:
                self.var_output_dir.set(inferred['output_dir'])
                self.user_edited_output_dir = False
            self.var_category.set(inferred['category'])
            self._sync_profile_from_category(inferred['category'])
            # Always refresh package metadata on new selection so previous pack never leaks
            self.var_author.set(inferred['author'])
            self.var_origin.set(inferred['origin'])
            self.var_license.set(inferred['license'])
            self._set_permission_scope(inferred['license_scope'])
        finally:
            self._suppress_license_trace = False

        scope = inferred['license_scope']
        if scope in ('private', 'pending'):
            self.var_output_mode.set('glb')
            self._refresh_mode_ui()
            self._append_log(
                f'Permissão reconhecida: {PERMISSION_LABELS[scope]}. Modo A (GLB individual) selecionado; biblioteca bloqueada.',
                'warn',
            )
        elif scope == 'project':
            self._refresh_mode_ui()
            self._append_log(
                f'Permissão reconhecida: {PERMISSION_LABELS[scope]}. Biblioteca local/projeto permitida para desenvolvimento do MMORPG; exportação independente bloqueada.',
                'ok',
            )
        else:
            self._refresh_mode_ui()
            self._append_log(f'Permissão reconhecida: {PERMISSION_LABELS[scope]}.', 'ok')

        if inferred['is_mixed']:
            self._append_log(
                'AVISO: recursos de pacotes diferentes foram misturados. Revise Autor, Origem, Licença e Permissão antes de converter.',
                'warn',
            )

    def _sync_profile_from_category(self, category: str):
        profile = CATEGORY_TO_PROFILE.get(category, 'objects')
        self.var_profile.set(profile)
        self.cmb_profile.current(0 if profile == 'objects' else 1)
        prof_cfg = fp.PROFILES[profile]
        self.var_max_texture.set(str(prof_cfg['maxTexture']))
        self.var_target_tris.set(str(prof_cfg['targetTris']))

    def _on_category_changed(self, _event=None):
        self._sync_profile_from_category(self.var_category.get())

    def _on_profile_changed(self, _event=None):
        idx = self.cmb_profile.current()
        profile = 'objects' if idx == 0 else 'rocks'
        self.var_category.set(PROFILE_TO_CATEGORY[profile])
        self._sync_profile_from_category(self.var_category.get())

    def _on_lib_name_edited(self, _event=None):
        self.user_edited_lib_name = True
        if not self.user_edited_output_dir:
            self.var_output_dir.set(str(default_output_root(self.var_library_name.get())))

    def _on_out_dir_edited(self, _event=None):
        self.user_edited_output_dir = True

    def _choose_output_dir(self):
        from tkinter import filedialog
        initial = self.var_output_dir.get().strip() or str(default_output_root(''))
        folder = filedialog.askdirectory(parent=self.root, title='Escolher pasta de destino', initialdir=initial)
        if folder:
            self.var_output_dir.set(folder)
            self.user_edited_output_dir = True

    def _toggle_optimize_entry(self):
        state = 'normal' if (self.var_optimize_dense.get() and not self.running) else 'disabled'
        self.spn_target_tris.configure(state=state)

    def _refresh_mode_ui(self):
        mode = self.var_output_mode.get()
        if mode == 'library':
            self.btn_run.configure(text='Converter e gerar biblioteca')
        else:
            self.btn_run.configure(text='Converter para GLB individual')
        self._refresh_license_state()

    def _current_config(self) -> ConverterConfig:
        try:
            max_tex = int(self.var_max_texture.get())
        except ValueError:
            max_tex = fp.PROFILES[self.var_profile.get()]['maxTexture']
        try:
            target_tris = int(self.var_target_tris.get())
        except ValueError:
            target_tris = fp.PROFILES[self.var_profile.get()]['targetTris']
        return ConverterConfig(
            inputs=list(self.inputs),
            output_mode=self.var_output_mode.get(),
            library_name=self.var_library_name.get().strip(),
            category=self.var_category.get(),
            profile=self.var_profile.get(),
            output_dir=self.var_output_dir.get().strip(),
            max_texture=max_tex,
            author=self.var_author.get().strip(),
            origin=self.var_origin.get().strip(),
            license=self.var_license.get().strip(),
            license_scope=self.var_license_scope.get(),
            optimize_dense=bool(self.var_optimize_dense.get()),
            target_tris=target_tris,
            use_cache=bool(self.var_use_cache.get()),
            blender_path=self.var_blender_path.get().strip(),
        )

    def _refresh_license_state(self):
        cfg = self._current_config()
        state = evaluate_license_state(cfg)
        if state['exceedsLimit']:
            self._set_permission_scope(state['maxAllowedScope'])
            cfg = self._current_config()
            state = evaluate_license_state(cfg)

        tone_color = {
            'ok': COLORS['ok'],
            'gold': COLORS['gold'],
            'warn': COLORS['warn'],
        }.get(state['tone'], COLORS['muted'])
        self.var_license_banner.set(state['summary'])
        self.lbl_lic_banner.configure(fg=tone_color)

    def _set_running_state(self, running: bool):
        self.running = running
        state = 'disabled' if running else 'normal'
        readonly_state = 'disabled' if running else 'readonly'
        for w in (
            self.btn_add_one, self.btn_add_multi, self.btn_add_folder, self.btn_add_zip,
            self.btn_remove_in, self.btn_clear_in, self.btn_choose_out, self.btn_blender,
            self.ent_lib_name, self.ent_out_dir, self.ent_author, self.ent_origin, self.ent_license,
            self.chk_optimize, self.chk_cache, self.btn_run,
        ):
            w.configure(state=state)
        for w in (self.cmb_category, self.cmb_profile, self.cmb_max_tex, self.cmb_permission):
            w.configure(state=readonly_state)
        self.btn_cancel.configure(state='normal' if running else 'disabled')
        if not running:
            self._refresh_license_state()
        self._toggle_optimize_entry()

    def _reset_results(self):
        for tree in (self.tree_done, self.tree_rej):
            for iid in tree.get_children():
                tree.delete(iid)
        self.done_count = 0
        self.cached_count = 0
        self.rejected_count = 0
        self.warning_count = 0
        self.library_count = 0
        self.var_progress.set(0.0)
        self._update_counters()

    def _update_counters(self):
        self.lbl_cnt_done.configure(text=f'Concluídos: {self.done_count}')
        self.lbl_cnt_cache.configure(text=f'Cache: {self.cached_count}')
        self.lbl_cnt_rej.configure(text=f'Rejeitados: {self.rejected_count}')
        self.lbl_cnt_warn.configure(text=f'Avisos: {self.warning_count}')
        self.lbl_cnt_lib.configure(text=f'Bibliotecas: {self.library_count}')
        self.notebook.tab(0, text=f'Concluídos ({self.done_count})')
        self.notebook.tab(1, text=f'Rejeitados ({self.rejected_count})')

    def _append_log(self, message: str, tag: str = 'info'):
        self.txt_log.configure(state='normal')
        self.txt_log.insert('end', message + '\n', tag)
        self.txt_log.see('end')
        self.txt_log.configure(state='disabled')

    def _start_conversion(self):
        from tkinter import messagebox

        cfg = self._current_config()
        errors, warnings = validate_config(cfg)
        if errors:
            messagebox.showwarning(APP_TITLE, '\n\n'.join(errors), parent=self.root)
            return

        try:
            blender_exe = fp.find_blender(cfg.blender_path or None)
            cfg.blender_path = blender_exe
            self.var_blender_path.set(blender_exe)
        except Exception as exc:
            messagebox.showerror(APP_TITLE, str(exc), parent=self.root)
            return

        self._reset_results()
        self.last_output_dir = Path(cfg.output_dir).resolve()
        for w in warnings:
            self.warning_count += 1
            self._append_log(f'AVISO: {w}', 'warn')
        self._update_counters()

        ns = build_pipeline_namespace(cfg)
        self.cancel_event = threading.Event()
        self._set_running_state(True)
        mode_desc = 'Modo B — Biblioteca' if cfg.output_mode == 'library' else 'Modo A — GLB individual'
        self.var_status.set(f'Iniciando {mode_desc}...')
        self._append_log(
            f'=== Iniciando conversão ({mode_desc}) · Perfil: {cfg.profile} · Destino: {ns.output} ===',
            'info',
        )

        def _worker():
            try:
                fp.run_pipeline(
                    ns,
                    on_progress=lambda ev: self.event_queue.put(ev),
                    cancel_event=self.cancel_event,
                )
            except Exception as exc:
                self.event_queue.put({'type': 'fatal', 'error': str(exc)})

        self.worker_thread = threading.Thread(target=_worker, daemon=True)
        self.worker_thread.start()

    def _cancel_conversion(self):
        if self.running and self.cancel_event is not None:
            self.cancel_event.set()
            self.btn_cancel.configure(state='disabled')
            self.var_status.set('Cancelando com segurança e encerrando Blender em segundo plano...')
            self._append_log('Solicitação de cancelamento enviada. Aguardando encerramento seguro...', 'warn')

    def _open_results_folder(self):
        target = Path(self.var_output_dir.get().strip() or str(self.last_output_dir))
        if not open_folder_in_os(target):
            self._append_log(f'Não foi possível abrir a pasta: {target}', 'error')

    def _record_items(self, items: list[dict], from_cache: bool):
        for it in items:
            self.done_count += 1
            if from_cache:
                self.cached_count += 1
            status_parts = ['Cache' if from_cache else 'Novo']
            if it.get('optimized'):
                status_parts.append('Otimizado')
            elif it.get('needsOptimization'):
                status_parts.append('Denso')
            cat_label = 'Rochas' if it.get('section') == 'rock' else 'Objetos'
            tex_str = f'{it.get("maxTextureDim", 0)} px' if it.get('images') else 'Sem tex.'
            self.tree_done.insert(
                '',
                'end',
                values=(
                    it.get('name', ''),
                    cat_label,
                    f'{it.get("triangles", 0):,}'.replace(',', '.'),
                    tex_str,
                    format_bytes(int(it.get('bytes', 0))),
                    ' · '.join(status_parts),
                ),
            )

    def _record_rejected(self, rows: list[dict]):
        for row in rows:
            self.rejected_count += 1
            src = Path(str(row.get('source', ''))).name or str(row.get('source', ''))
            model = str(row.get('model', '—'))
            err = str(row.get('error', 'Erro desconhecido'))
            self.tree_rej.insert('', 'end', values=(src, model, err))
            self._append_log(f'REJEITADO [{src} / {model}]: {err}', 'error')

    def _poll_queue(self):
        try:
            while True:
                ev = self.event_queue.get_nowait()
                self._handle_event(ev)
        except queue.Empty:
            pass
        self.root.after(80, self._poll_queue)

    def _handle_event(self, ev: dict):
        etype = ev.get('type')
        if etype == 'start':
            init_rej = ev.get('initialRejected') or []
            if init_rej:
                self._record_rejected(init_rej)
                self._update_counters()
            total = ev.get('totalFiles', 0)
            self.var_status.set(f'Preparando {total} arquivo(s) de entrada...')
        elif etype == 'file_start':
            idx, total, name = ev['index'], max(1, ev['total']), ev['name']
            pct = ((idx - 1) / total) * 100.0
            self.var_progress.set(pct)
            self.var_status.set(f'Processando arquivo {idx}/{total}: {name}...')
            self._append_log(f'[{idx}/{total}] Processando {name}...', 'info')
        elif etype == 'model_progress':
            idx, total = ev['index'], max(1, ev['total'])
            f_idx, f_tot = ev.get('fileIndex', 1), max(1, ev.get('fileTotal', 1))
            g_idx, g_tot = ev.get('groupIndex', 1), max(1, ev.get('groupTotal', 1))
            inner = ((f_idx - 1) + (g_idx / g_tot)) / f_tot
            pct = (((idx - 1) + min(0.98, inner)) / total) * 100.0
            self.var_progress.set(pct)
            self.var_status.set(
                f'Arquivo {idx}/{total} ({ev["name"]}) · modelo {g_idx}/{g_tot}: {ev.get("model", "")}'
            )
        elif etype == 'file_cached':
            idx, total, name = ev['index'], max(1, ev['total']), ev['name']
            self._record_items(ev.get('items', []), from_cache=True)
            self._record_rejected(ev.get('rejected', []))
            self.var_progress.set((idx / total) * 100.0)
            self._update_counters()
            self._append_log(f'[{idx}/{total}] Cache reutilizado para {name} ({len(ev.get("items", []))} modelo(s)).', 'ok')
        elif etype == 'file_done':
            idx, total, name = ev['index'], max(1, ev['total']), ev['name']
            self._record_items(ev.get('items', []), from_cache=False)
            self._record_rejected(ev.get('rejected', []))
            self.var_progress.set((idx / total) * 100.0)
            self._update_counters()
            self._append_log(
                f'[{idx}/{total}] Concluído {name}: {len(ev.get("items", []))} válido(s), {len(ev.get("rejected", []))} rejeitado(s).',
                'ok' if ev.get('items') else 'warn',
            )
        elif etype == 'warning':
            self.warning_count += 1
            self._update_counters()
            self._append_log(ev.get('message', 'Aviso'), 'warn')
        elif etype == 'packing':
            self.var_status.set(ev.get('message', 'Empacotando biblioteca...'))
            self._append_log(ev.get('message', 'Empacotando biblioteca...'), 'info')
        elif etype in ('done', 'cancelled'):
            summary = ev.get('summary') or {}
            libs = summary.get('libraries') or []
            self.library_count = len(libs)
            self._update_counters()
            self._set_running_state(False)
            if etype == 'cancelled':
                self.var_status.set(
                    f'Cancelado com segurança. Concluídos antes do cancelamento: {summary.get("valid", 0)}.'
                )
                self._append_log('Conversão cancelada com segurança pelo usuário.', 'warn')
            else:
                self.var_progress.set(100.0)
                if libs:
                    for lib in libs:
                        part_info = f' (parte {lib["part"]}/{lib["parts"]})' if lib.get('parts', 1) > 1 else ''
                        scope_tag = lib.get('scope', 'cc0')
                        self._append_log(
                            f'Biblioteca gerada{part_info}: {lib["file"]} '
                            f'({lib["models"]} modelos · {format_bytes(lib["archiveJsonBytes"])} · '
                            f'escopo={scope_tag} · nome="{lib["libraryName"]}" · id="{lib["libraryId"]}")',
                            'ok',
                        )
                if summary.get('migrationFile'):
                    self._append_log(
                        f'Mapa de migração de IDs salvo: {summary["migrationFile"]} '
                        f'({summary.get("migrationCount", 0)} hash(es) alterados).',
                        'warn',
                    )
                self.var_status.set(
                    f'Concluído: {summary.get("valid", 0)} válido(s), {summary.get("reused", 0)} do cache, '
                    f'{summary.get("rejected", 0)} rejeitado(s), {len(libs)} biblioteca(s).'
                )
                self._append_log(f'Saída salva em: {summary.get("output", "")}', 'ok')
        elif etype == 'fatal':
            self._set_running_state(False)
            err = ev.get('error', 'Erro inesperado.')
            self.var_status.set(f'Erro: {err}')
            self._append_log(f'ERRO FATAL: {err}', 'error')

    def _on_close(self):
        from tkinter import messagebox
        if self.running:
            if not messagebox.askyesno(
                APP_TITLE,
                'Há uma conversão em andamento. Deseja cancelar o Blender com segurança e fechar?',
                parent=self.root,
            ):
                return
            if self.cancel_event is not None:
                self.cancel_event.set()
            if self.worker_thread is not None:
                self.worker_thread.join(timeout=4)
        self.root.destroy()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Forge Asset Converter (GUI desktop para WorldForge R3.1d).')
    parser.add_argument('--check', action='store_true', help='Verifica Python, Tkinter, scripts e Blender sem abrir a janela.')
    parser.add_argument('--smoke-ui', action='store_true', help='Instancia e encerra a interface Tkinter para teste automatizado.')
    args = parser.parse_args(argv)

    if args.check:
        import json
        info = run_environment_check()
        print(json.dumps(info, indent=2, ensure_ascii=False))
        return 0 if (info['tkinter'] and info['prepareScript'] and info['blenderWorker'] and info['blender']) else 1

    enable_windows_dpi_awareness()
    import tkinter as tk
    root = tk.Tk()
    app = ForgeAssetConverterApp(root)
    if args.smoke_ui:
        root.update_idletasks()
        root.update()
        # Verify title, defaults, maximized state on Windows, and manual resize support
        assert root.title() == APP_TITLE
        assert app.var_optimize_dense.get() is False
        assert app.var_use_cache.get() is True
        if os.name == 'nt':
            assert root.state() == 'zoomed', f'Esperava janela maximizada no Windows, obteve {root.state()}'
            root.state('normal')
            root.update_idletasks()
            root.geometry(f'{app.layout_metrics["minW"]}x{app.layout_metrics["minH"]}')
            root.update_idletasks()
            assert root.winfo_width() >= app.layout_metrics['minW'] - 8
        root.destroy()
        print('SMOKE_UI_OK')
        return 0

    root.mainloop()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
