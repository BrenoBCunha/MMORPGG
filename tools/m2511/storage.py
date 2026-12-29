"""Read-only local inventory. Reports go to an ignored folder supplied on the CLI."""
from pathlib import Path
from collections import defaultdict, Counter
import base64, hashlib, json, re, subprocess, sys

repo = Path(__file__).resolve().parents[2]
root = repo / 'local-assets'
report = Path(sys.argv[1]).resolve()
if root.is_symlink() or root.is_junction() or report.is_relative_to(root):
    raise ValueError('Invalid inventory location')
report.mkdir(parents=True, exist_ok=True)
files = {}
for p in root.rglob('*'):
    if p.is_symlink() or p.is_junction():
        raise ValueError(p)
    if p.is_file():
        files[p.relative_to(root).as_posix()] = p

tracked = subprocess.check_output(['git','ls-files','-z','local-assets'], cwd=repo)
if tracked:
    raise ValueError('Review tracked local files first')
hashes = {}
for name, path in files.items():
    with path.open('rb') as stream:
        hashes[name] = hashlib.file_digest(stream,'sha256').hexdigest()

# A basename match is conservative. Also record embedded duplicates by content,
# including inline data in HTML, packed JS, manifests and data URI exports.
refs = defaultdict(set)
deps = defaultdict(set)
embedded = Counter()
by_hash = defaultdict(list)
for name, digest in hashes.items():
    by_hash[digest].append(name)
names = defaultdict(list)
for name,path in files.items():
    names[path.name.lower()].append(name)
pattern = re.compile('|'.join(map(re.escape,sorted(names,key=len,reverse=True))))
uri = re.compile(rb'data:[^,\s]{1,96};base64,([a-zA-Z0-9+/=]+)')
def scan(path, label):
    if path.suffix.lower() not in {'.ts','.py','.mjs','.js','.cjs','.html','.json','.css','.md','.csv','.txt','.api'}:
        return
    data = path.read_bytes()
    def record(match):
        embedded[label] += 1
        digest = hashlib.sha256(base64.b64decode(match[1])).hexdigest()
        for name in by_hash[digest]:
            refs[name].add(label+' (base64)')
            deps[label].add(name)
        return b' '
    data = uri.sub(record,data).decode('utf8','ignore').lower()
    for match in set(pattern.findall(data)):
        for name in names[match]:
            if label != name:
                refs[name].add(label)
                deps[label].add(name)

for directory in ['src','tools','tests','docs']:
    for path in (repo/directory).rglob('*'):
        if path.is_file() and path!=Path(__file__).resolve() and '.obsidian' not in path.parts:
            scan(path,path.relative_to(repo).as_posix())
for path in list(repo.glob('*.ts'))+list(repo.glob('*.html')):
    scan(path,path.name)
for name,path in files.items():
    scan(path,name)

# Dynamic paths from the pinned build chain and procedural catalogues.
chain = {'m257':'m258','m258':'m258r','m258r':'m259','m259':'m259r','m259r':'m2510','m2510':'m2511'}
for name,path in files.items():
    group = name.split('/')[0]
    if path.suffix=='.html' and group in chain:
        refs[name].add('tools/'+chain[group]+'/build.py (cadeia)')
    if group=='m257' and (path.name in ('house.glb','base.html') or path.name.startswith(('AO','DIFFUSE'))):
        refs[name].add('tools/m257/build.py (variantes)')
        deps['m257/Timberstone.glb'].add(name)
    if group=='m258r' and path.suffix in ('.glb','.png'):
        refs[name].add('tools/m258r/build.py (modelos e AO)')
    if group=='m259' and path.suffix in ('.glb','.png'):
        refs[name].add('tools/m259/build.py (biblioteca histórica)')
    if name.startswith(('m2.5/vegetacao/','m2.5/texturas/')):
        refs[name].add('audit251a (biblioteca de origem)')
    if name.startswith('m259r/glb/'):
        refs[name].add('tools/m259r/catalog.py (nome do módulo)')
    if name.startswith('sprites/') and path.suffix in ('.png','.exr'):
        refs[name].add('tools/process_sprites.py (série)')
    if name.startswith('environment/sources/'):
        refs[name].add('tools/m2511/library.py (biblioteca protegida)')
    if name.startswith(('m2510/processed/','m2511/processed/')):
        refs[name].add('tools/m2511/build.py (pacotes e fichas)')

def classify(name,path):
    group=name.split('/')[0]
    if name.lower().startswith(('environment/sources/','enviroment/sources/')):
        return 'A','Biblioteca protegida','M2.6 e posteriores'
    if name=='m257/Timberstone.glb':
        expected=subprocess.check_output([sys.executable,repo/'tools/m257/build.py','--verify-exchange'],text=True).strip()
        if expected==hashes[name] and refs[name] <= {'tools/m257/build.py','docs/M2.5.7.md'}:
            return 'B','Exportação de intercâmbio opcional, SHA-256 reconstruído','Regenerar com --exchange'
    if group in chain and path.name=='graph.log' and not refs[name] and path.read_text(encoding='utf16').startswith('[graphify extract]'):
        return 'B','Log transitório do indexador','Sem uso no pipeline'
    if name.startswith(('m2.5/vegetacao/','m2.5/texturas/')) or any(x.endswith('(base64)') for x in refs[name]):
        return 'A','Pacote ou conteúdo incorporado','Reprodução'
    if group in ('m2510','m2511','sprites','audit251a') or path.suffix in ('.md','.json','.api','.txt','.py','.csv','.html') or 'licenca' in name:
        return 'A','Pipeline, referência ou documentação','Reprodução'
    if name.startswith(('m259r/glb/','m259r/architecture/')) or path.suffix=='.blend':
        return 'A','Fonte única ou catálogo histórico','Reprodução'
    if any(k in name.lower() for k in ('dwarf','paladin','medieval-local','fir_tree','pine_tree','realistic_fir','house.glb','ao2048')):
        return 'A','Personagens, árvores ou Timberstone','Pipeline'
    if any(x.startswith('tools/') for x in refs[name]) and path.suffix!='.log':
        return 'A','Dependência do processamento','Reprodução'
    return 'C','Uso específico ou recuperação incertos','Revisar antes de excluir'

rows=[]
for name,path in sorted(files.items()):
    status,use,future=classify(name,path)
    links=sorted(refs[name])
    rows.append(dict(path=name,bytes=path.stat().st_size,type=path.suffix,sha256=hashes[name],
        dependencies=sorted(deps[name]),embedded=embedded[name],code=[x for x in links if x.startswith(('src/','tests/','vite.'))],
        scripts=[x for x in links if x.startswith('tools/')],references=links,
        use=use,future=future,category=status))
for key,values in [('inventory',rows),('candidates',[r for r in rows if r['category']=='B'])]:
    (report/(key+'.json')).write_text(json.dumps(values,indent=1,ensure_ascii=False),encoding='utf8')
print(len(rows),sum(r['bytes'] for r in rows),Counter(r['category'] for r in rows),sum(embedded.values()))
print([r['path'] for r in rows if r['category']=='B'])
print(Counter(r['path'].split('/')[0] if '/' in r['path'] else 'root' for r in rows if r['category']=='C'))
