"""Incremental privado em Windows. Mantém as árvores C e D e revisões anteriores."""
import argparse
import csv
import base64
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import traceback
from forge_firefox import extract

ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home()
APP = Path(os.environ['APPDATA'])
LOCAL = Path(os.environ['LOCALAPPDATA'])
SKIP = {'.git','node_modules','.graphify-venv','.venv','venv','__pycache__',
        '.pytest_cache','.mypy_cache','.cache','.codex','.env','.npmrc','.pypirc',
        '.netrc','.ssh','.aws','cache','sessionstore','credentials','cookies','auth.json'}
SECRET = re.compile(rb'-----BEGIN (?:\w+ )?PRIVATE KEY|(?:gh[pousr]_|github_pat_|sk-)[a-zA-Z0-9_-]{24,}|https?://[^/\s]{1,80}:[^/\s]+@|(?:password|api[_-]?key|access[_-]?token|client_secret)["\x27]?\s*[:=]\s*["\x27][\w.-]{8,}',re.I)


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def mirror(path):
    return Path(path.drive.rstrip(':'),*path.parts[1:])


def permitted(path):
    name=path.name.lower()
    if name in ('mmorpg-token-economy','game-session.ts'):
        return True
    return not (name in SKIP or name.startswith('.env.') or path.suffix.lower() in
        ('.tmp','.log','.pyc','.pfx','.pem','.key','.p12','.bak','.blend1','.tsbuildinfo') or
        re.search(r'(^|[._-])(auth|secrets?|tokens?|credentials?|passwords?|sessions?|cookies)([._-]|$)',name))


def files(folder):
    if folder.is_file():
        if permitted(folder):
            yield folder
        return
    def fail(exc):
        raise exc
    for directory, dirs, names in os.walk(folder,onerror=fail):
        parent=Path(directory)
        dirs[:]=[d for d in dirs if permitted(parent/d) and not (parent/d).is_junction()
                 and not (parent/d).is_symlink() and d!='dist' and not (parent/d/'pyvenv.cfg').exists()]
        for name in names:
            path=parent/name
            if permitted(path) and not path.is_symlink():
                yield path


def sources(extra):
    yield ROOT,Path('project')
    yield ROOT/'local-assets',Path('assets')
    for folder in [HOME/'Downloads',HOME/'Documents',HOME/'Desktop']:
        if folder.is_dir():
            for file in folder.iterdir():
                if file.is_file() and file.suffix.lower() in ('.json','.jpg','.png','.zip','.rar','.7z','.blend','.glb','.gltf','.fbx','.obj','.pdf','.webp','.txt') and (file.suffix.lower() in ('.glb','.blend','.gltf') or
                    re.search(r'grass00|mmorpg|forge|pinavia|animpic|medieval|rocks?|props?',file.name,re.I)):
                    yield file,mirror(file)
                elif file.suffix.lower()=='.json' and file.stat().st_size<=160*1024**2:
                    try:
                        obj=json.loads(file.read_text('utf-8-sig'))
                        if isinstance(obj,dict) and (str(obj.get('format')).startswith('world-forge') or
                           {'objects','levels','spawns'}<=obj.keys() or {'items','config'}<=obj.keys()):
                            yield file,mirror(file)
                    except (ValueError,OSError):
                        continue
    for path in [*HOME.glob('F[0-9][0-9]*'),Path('D:/IA/MMO_assetes'),Path('D:/IA/Modelos'),
                 Path('D:/IA/Multivista_Denso_v4'),Path('D:/MMO_RPG_PROJECT'),Path('D:/Modelos'),
                 HOME/'Documents/MMORPGG-Recovery/MMORPGG.code-workspace',
                 HOME/'.codex/AGENTS.md',HOME/'.gemini/GEMINI.md',HOME/'.gemini/antigravity-cli/mcp/blender/instructions.md',
                 APP/'Antigravity/User/keybindings.json',APP/'Antigravity/User/snippets',
                 *APP.glob('Blender Foundation/Blender/*/scripts/addons/blender_mcp.py')]:
        if path.exists():
            yield path,mirror(path)
    for path in extra:
        if not path.exists():
            raise FileNotFoundError(path)
        yield path,mirror(path)


def safe(root,relative):
    target=root/relative
    if not target.resolve().is_relative_to(root):
        raise ValueError('Destino externo ao backup')
    return target


def browser(temp):
    for file in (APP/'Mozilla/Firefox/Profiles').glob('*/storage/default/*/idb/*.sqlite'):
        origin=file.parents[1]
        if not re.fullmatch(r'https?\+\+\+(localhost|127\.0\.0\.1|brenobcunha\.github\.io)(\+\d+)?',origin.name):
            continue
        item=extract(file)
        if not item:
            continue
        name,value=item
        if name=='world-forge-models':
            for model in value['entries']:
                h=hashlib.sha256()
                for key in model['parts']:
                    block=base64.b64decode(value['blocks'][key],validate=True)
                    if hashlib.sha256(block).hexdigest()!=key:
                        raise ValueError('Bloco inválido')
                    h.update(block)
                if model['id']!='glb-'+h.hexdigest():
                    raise ValueError('GLB inválido')
            if 'libraries' in value:
                libs=value['libraries']
                if not isinstance(libs,list) or not all(
                    isinstance(l,dict) and isinstance(l.get('id'),str) and isinstance(l.get('name'),str)
                    and l.get('section') in ('prop','rock') and isinstance(l.get('modelIds'),list)
                    for l in libs
                ):
                    raise ValueError('Metadados de bibliotecas inválidos')
        path=temp/'WorldForge'/origin.parents[2].name/origin.name/(name+'.json')
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')),'utf8')


def prepare(temp):
    import tomllib
    config=HOME/'.codex/config.toml'
    if config.exists():
        settings=tomllib.loads(config.read_text('utf-8-sig'))
        keys=['model','model_reasoning_effort','personality','approval_policy','sandbox_mode']
        lines=[f'{k} = {json.dumps(settings[k])}' for k in keys if isinstance(settings.get(k),str)]
        if 'blender' in settings.get('mcp_servers',{}):
            lines+=['[mcp_servers.blender]',"command = 'mcp-for-blender.exe'",
                    '[mcp_servers.blender.env]',"BLENDER_HOST = '127.0.0.1'",
                    "BLENDER_PORT = '9876'","BLENDER_MCP_DISABLE_TELEMETRY = 'true'"]
        (temp/'codex-safe.toml').write_text('\n'.join(lines)+'\n','utf8')
    settings=HOME/'.gemini/antigravity-cli/settings.json'
    if settings.exists():
        obj=json.loads(settings.read_text('utf-8-sig'))
        model=obj.get('model',{})
        clean={k:v for k,v in model.items() if k in ('name','id','model') and isinstance(v,str)} if isinstance(model,dict) else {}
        if isinstance(model,str) and re.fullmatch(r'[a-zA-Z0-9 () ./_-]{1,80}',model):
            clean=model
        (temp/'antigravity-safe.json').write_text(json.dumps({'model':clean}),'utf8')
    mcp=HOME/'.gemini/config/mcp_config.json'
    if mcp.exists():
        blender=json.loads(mcp.read_text('utf-8-sig')).get('mcpServers',{}).get('blender')
        if blender:
            server={'command':'mcp-for-blender.exe','disabled':bool(blender.get('disabled',True))}
            server['env']={'BLENDER_HOST':'127.0.0.1','BLENDER_PORT':'9876','BLENDER_MCP_DISABLE_TELEMETRY':'true'}
            (temp/'antigravity-blender.json').write_text(json.dumps({'mcpServers':{'blender':server}}))
    browser(temp)


def git(*args):
    return subprocess.check_output(['git','-C',str(ROOT),*args],text=True).strip()


def verify(base,rows):
    seen=set()
    for _,rel,size,expected,*_ in rows:
        if rel in seen:
            continue
        target=safe(base,rel)
        if target.stat().st_size!=size or sha(target)!=expected:
            raise ValueError('Falha SHA-256 '+rel)
        seen.add(rel)
    print('SHA-256 OK',len(seen),'arquivos',sum(row[2] for row in rows),'bytes',flush=True)


def backup(args):
    base=args.destination.resolve()
    if not base.drive or any(base.is_relative_to(p.resolve()) for p in [ROOT,ROOT/'local-assets',*args.extra]):
        raise ValueError('Escolha destino fora das fontes')
    if args.verify:
        last=(base/'incremental/latest.txt').read_text('ascii').strip()
        folder=safe(base,Path('incremental')/last)
        index=folder/'inventory.json'
        if sha(index)!=(folder/'inventory.sha256').read_text().strip():
            raise ValueError('Inventário alterado')
        verify(base,json.loads(index.read_text('utf8')))
        return
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    run=base/'incremental'/stamp
    if not args.dry_run:
        run.mkdir(parents=True)
    with tempfile.TemporaryDirectory(prefix='forge-migration-') as tmp:
        temp=Path(tmp)
        prepare(temp)
        head=git('rev-parse','HEAD')
        refs=git('show-ref','--heads','--tags')
        previous=base/'incremental/latest.txt'
        old={}
        if previous.exists():
            prev=safe(base,Path('incremental')/previous.read_text().strip())
            prior=prev/'inventory.json'
            if sha(prior)!= (prev/'inventory.sha256').read_text().strip():
                raise ValueError('Inventário anterior alterado')
            old={row[1]:row for row in json.loads(prior.read_text('utf8'))}
        for name in ['inventario.json','externos.json']:
            if (base/name).exists():
                for row in json.loads((base/name).read_text('utf-8-sig')):
                    old.setdefault(row[1],row)
        bundle=base/'incremental/history.bundle'
        ref_file=base/'incremental/refs.txt'
        if ref_file.exists() and ref_file.read_text()==refs and bundle.exists() and sha(bundle)==old.get(str(bundle.relative_to(base)),[None]*4)[3]:
            source=bundle
        else:
            source=temp/'history.bundle'
            git('bundle','create',str(source),'--branches','--tags','HEAD')
        git('bundle','verify',str(source))
        (temp/'refs.txt').write_text(refs)
        (temp/'head.txt').write_text(head)
        tracked=set(git('ls-files','-z').strip('\0').split('\0'))
        prefix=mirror(ROOT)
        assets=prefix/'local-assets'
        (temp/'tracked.json').write_text(json.dumps(sorted(tracked)),'utf8')
        removed=[p for p in tracked if not (ROOT/p).exists()]
        (temp/'absent.json').write_text(json.dumps(sorted(removed)),'utf8')
        staged=subprocess.check_output(['git','diff','--cached','--binary','--no-ext-diff'],cwd=ROOT)
        if SECRET.search(staged):
            raise ValueError('Revisar dados sensíveis no índice')
        (temp/'index.patch').write_bytes(staged)
        plan={}
        for root,alias in [*sources(args.extra),(temp,Path('incremental'))]:
            if base.is_relative_to(root.resolve()) or root.resolve().is_relative_to(base):
                raise ValueError('Destino dentro da fonte '+str(root))
            if not root.exists():
                raise FileNotFoundError(root)
            for f in files(root):
                relative=f.relative_to(root) if root.is_dir() else Path()
                if alias==Path('project'):
                    if relative.parts[0]=='local-assets':
                        continue
                    dest=prefix/relative
                elif alias==Path('assets'):
                    dest=assets/relative
                else:
                    dest=alias/relative
                plan[str(dest)]=f
        plan['incremental\\history.bundle']=source
        # Biblioteca lógica de materiais do procedimento de 31/12, se já presente.
        materials=base/'WorldForge-Pages.json'
        if materials.is_file():
            data=json.loads(materials.read_text('utf-8-sig'))
            if not isinstance(data.get('items'),list) or 'config' not in data:
                raise ValueError('Biblioteca anterior de materiais inválida')
            plan[materials.name]=materials
        rows=[]
        changes=[]
        for i,(rel,f) in enumerate(sorted(plan.items())):
            if i%500==0:
                print('SHA256',i,'/',len(plan),flush=True)
            target=safe(base,rel)
            if target.is_dir():
                raise IsADirectoryError(target)
            if f.suffix.lower() in ('.toml','.json','.md','.ini','.ps1','.py','.ts','.txt','.code-workspace','.yaml','.yml') and f.stat().st_size<4000000:
                if SECRET.search(f.read_bytes()):
                    raise ValueError('Revisar campo sensível em '+rel)
            size=f.stat().st_size
            digest=sha(f)
            if target.exists() and target.stat().st_size==size and sha(target)==digest:
                action='same'
            else:
                action='update' if target.exists() else 'add'
                changes.append((f,target,digest))
            original=str(f) if not f.is_relative_to(temp) else 'generated'
            rows.append([original,rel,size,digest,action])
        missing=[p for p in tracked if (ROOT/p).is_file() and str(prefix/p) not in plan]
        if missing:
            raise ValueError('Itens rastreados fora da seleção '+str(missing[:3]))
        required=sum(f.stat().st_size for f,_,_ in changes)
        free=shutil.disk_usage(base.anchor).free
        print('Destino',base,'livre',free,'alterados',len(changes),'bytes',required,flush=True)
        for kind in ['add','update','same']:
            batch=[r for r in rows if r[4]==kind]
            print(kind,len(batch),sum(r[2] for r in batch),flush=True)
        if free<required+32*1024*1024:
            raise OSError('Espaço insuficiente')
        if args.dry_run:
            return
        with (run/'operations.csv').open('w',encoding='utf-8-sig',newline='') as stream:
            log=csv.writer(stream)
            log.writerow(['action','path','bytes','sha256'])
            for f,target,digest in changes:
                target.parent.mkdir(parents=True,exist_ok=True)
                part=target.with_name(target.name+'.'+stamp+'.part')
                shutil.copy2(f,part)
                if sha(part)!=digest:
                    raise ValueError('Cópia divergente '+str(target))
                rel=target.relative_to(base)
                if target.exists():
                    archive=run/'previous'/rel
                    archive.parent.mkdir(parents=True,exist_ok=True)
                    target.rename(archive)
                    try:
                        part.rename(target)
                    except Exception:
                        archive.rename(target)
                        raise
                else:
                    part.rename(target)
                log.writerow(['verified',rel,target.stat().st_size,digest])
                stream.flush()
        if head!=git('rev-parse','HEAD'):
            raise ValueError('HEAD mudou durante a cópia. Repita o incremental.')
        index=run/'inventory.json'
        index.write_text(json.dumps(rows,ensure_ascii=False),'utf8')
        (run/'inventory.sha256').write_text(sha(index)+'\n')
        (run/'restore.json').write_text(json.dumps(dict(project=str(prefix),head=head),indent=2))
        (run/'summary.txt').write_text(f'{len(changes)} files, {required} bytes, SHA256 OK')
        marker=run/'completed.txt'
        marker.write_text(stamp)
        marker.replace(previous)
        print(run)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('destination',type=Path)
    parser.add_argument('--extra',type=Path,action='append',default=[])
    parser.add_argument('--dry-run',action='store_true')
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    try:
        backup(args)
    except Exception:
        if not args.dry_run and args.destination.is_dir():
            with (args.destination/'incremental-errors.log').open('a',encoding='utf8') as log:
                traceback.print_exc(file=log)
        raise
