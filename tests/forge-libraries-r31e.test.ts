import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {catalogBuckets,subgroupsOf} from '../src/forge/catalog.ts';
import {inspectGlb} from '../src/forge/glb.ts';
import {
  clearModelLibraries,cloneLibraries,createLibraryIn,librariesForSection,librariesOfModel,
  mergeImportedOrganization,removeLibraryIn,renameLibraryIn,replaceLibraries,
  setModelLibrariesIn,suggestLibraryNameFromFile,transferModelIn,UNASSIGNED_SUBGROUP,
  validateStoredLibraries,
} from '../src/forge/model-libraries.ts';
import {importLibrary,planImportedLibraries,portable,unpack,type Archive} from '../src/forge/model-package.ts';
import {digest,models,register,unregister,type CustomModel} from '../src/forge/models.ts';
import {compileRegion,createRegion} from '../src/forge/region.ts';

const pyExe=existsSync('.graphify-venv/Scripts/python.exe')
  ?'.\\.graphify-venv\\Scripts\\python.exe'
  :process.platform==='win32'?'python':'python3';

function loadDemoModels():Promise<CustomModel[]>{
  const archive=JSON.parse(readFileSync('public/regions/biblioteca-273e-r31c.json','utf8')) as Archive;
  return unpack(archive).then(unpacked=>
    archive.entries.map(e=>({
      id:e.id,
      bytes:unpacked.get(e.id)!,
      meta:{...e.meta},
      size:[1,1,1],
      restricted:false,
    })),
  );
}

test('M2.7.3e-R3.1e | organização de bibliotecas, separação Objetos/Rochas, partes e conflitos',async()=>{
  const demoModels=await loadDemoModels();
  const props=demoModels.filter(m=>m.meta.section==='prop');
  const rocks=demoModels.filter(m=>m.meta.section==='rock');
  assert.equal(props.length,2);
  assert.equal(rocks.length,2);

  clearModelLibraries();
  try{
    for(const m of demoModels) register(m);

    // 1. Sem biblioteca atribuída, todos aparecem em Personalizado
    assert.ok(subgroupsOf('prop').includes(UNASSIGNED_SUBGROUP));
    assert.ok(subgroupsOf('rock').includes(UNASSIGNED_SUBGROUP));
    assert.equal(catalogBuckets('prop').find(b=>b.key==='unassigned')?.items.length,2);

    // 2. Importação particionada (parte 1 + parte 2) agrupa em uma única subcategoria pelo library.id
    let libs=mergeImportedOrganization([], [{id:props[0]!.id,section:'prop'}], {
      libraryMeta:{id:'rg-poly-props',name:'RG Poly Props',part:1,parts:2},
    });
    libs=mergeImportedOrganization(libs, [{id:props[1]!.id,section:'prop'}], {
      libraryMeta:{id:'rg-poly-props',name:'RG Poly Props',part:2,parts:2},
    });
    assert.equal(libs.length,1);
    assert.equal(libs[0]!.name,'RG Poly Props');
    assert.equal(libs[0]!.sourceId,'rg-poly-props');
    assert.deepEqual(libs[0]!.modelIds,[props[0]!.id,props[1]!.id]);

    // 3. Renomeação preservada em reimportações futuras pelo mesmo sourceId (sem duplicar categoria)
    const renamed=renameLibraryIn(libs,libs[0]!.id,'Utensílios de Acampamento');
    libs=renamed.next;
    libs=mergeImportedOrganization(libs,[{id:props[0]!.id,section:'prop'}],{
      libraryMeta:{id:'rg-poly-props',name:'RG Poly Props',part:1,parts:2},
    });
    assert.equal(libs.length,1);
    assert.equal(libs[0]!.name,'Utensílios de Acampamento');

    // 4. Biblioteca de Rochas separada da biblioteca de Objetos e conflito de nome resolvido
    libs=mergeImportedOrganization(libs,[{id:rocks[0]!.id,section:'rock'}],{
      libraryMeta:{id:'rochas-cc0',name:'Rochas Estilizadas',part:1,parts:1},
    });
    // Outra biblioteca distinta com o mesmo nome na mesma categoria recebe desambiguação
    libs=mergeImportedOrganization(libs,[{id:rocks[1]!.id,section:'rock'}],{
      libraryMeta:{id:'outro-pacote-rochas',name:'Rochas Estilizadas',part:1,parts:1},
    });
    assert.equal(librariesForSection('prop',libs).length,1);
    assert.equal(librariesForSection('rock',libs).length,2);
    assert.equal(librariesForSection('rock',libs)[1]!.name,'Rochas Estilizadas (2)');

    // 5. Biblioteca antiga sem metadados usa sugestão do nome do arquivo (agrupando -part1/-part2)
    assert.equal(suggestLibraryNameFromFile('minhas_rochas-part1.json'),'minhas rochas');
    assert.equal(suggestLibraryNameFromFile('minhas_rochas-part2.json'),'minhas rochas');

    // 6. Catálogo exibe exclusivamente os modelos de cada biblioteca e remove Personalizado quando atribuídos
    replaceLibraries(libs);
    const propBuckets=catalogBuckets('prop');
    const campBucket=propBuckets.find(b=>b.label==='Utensílios de Acampamento');
    assert.ok(campBucket);
    assert.deepEqual(campBucket.items.map(i=>i.id),[props[0]!.id,props[1]!.id]);
    assert.equal(propBuckets.some(b=>b.key==='unassigned'),false);
  }finally{
    clearModelLibraries();
    for(const m of demoModels) unregister(m.id);
  }
});

test('M2.7.3e-R3.1e | criar, atribuir a múltiplas bibliotecas sem duplicar GLB, transferir e remover sem afetar mapa',async()=>{
  const demoModels=await loadDemoModels();
  const [p1,p2]=demoModels.filter(m=>m.meta.section==='prop');
  assert.ok(p1 && p2);

  clearModelLibraries();
  try{
    register(p1);
    register(p2);
    const initialModelCount=models.size;

    // Criar duas bibliotecas manualmente e validar bloqueio de nome reservado/duplicado
    let {created:libA,next:libs}=createLibraryIn([],'prop','Taverna');
    assert.throws(()=>createLibraryIn(libs,'prop','taverna'),/Já existe/);
    assert.throws(()=>createLibraryIn(libs,'prop','Mobiliário'),/reservado/);
    assert.throws(()=>createLibraryIn(libs,'prop','Personalizado'),/reservado/);
    ({created:libA,next:libs}={created:libA,next:libs});
    const resB=createLibraryIn(libs,'prop','Mercado');
    const libB=resB.created;
    libs=resB.next;

    // Atribuir p1 simultaneamente a Taverna e Mercado sem duplicação física
    libs=setModelLibrariesIn(libs,p1.id,'prop',[libA.id,libB.id]);
    replaceLibraries(libs);
    assert.equal(models.size,initialModelCount);
    assert.deepEqual(librariesOfModel(p1.id,'prop').map(l=>l.name),['Taverna','Mercado']);
    const buckets=catalogBuckets('prop');
    assert.deepEqual(buckets.find(b=>b.label==='Taverna')?.items.map(i=>i.id),[p1.id]);
    assert.deepEqual(buckets.find(b=>b.label==='Mercado')?.items.map(i=>i.id),[p1.id]);
    // p2 permanece sem biblioteca -> Personalizado
    assert.deepEqual(buckets.find(b=>b.key==='unassigned')?.items.map(i=>i.id),[p2.id]);

    // Transferir p1 de Taverna para Mercado (permanece somente em Mercado)
    libs=transferModelIn(libs,p1.id,libA.id,libB.id);
    replaceLibraries(libs);
    assert.deepEqual(librariesOfModel(p1.id,'prop').map(l=>l.name),['Mercado']);

    // Mapa usando p1 permanece 100% intacto após remover a biblioteca Mercado
    const region=createRegion(32);
    region.objects.push({id:'o1',asset:p1.id,x:6,z:5,scale:1,yaw:0});
    assert.ok(compileRegion(region));
    libs=removeLibraryIn(libs,libB.id).next;
    replaceLibraries(libs);
    assert.ok(models.has(p1.id));
    assert.ok(compileRegion(region));
    assert.deepEqual(
      catalogBuckets('prop').find(b=>b.key==='unassigned')?.items.map(i=>i.id),
      [p1.id,p2.id],
    );
  }finally{
    clearModelLibraries();
    unregister(p1.id);
    unregister(p2.id);
  }
});

test('M2.7.3e-R3.1e | exportação autorizada preserva bibliotecas, bloqueia restritos e restaura em perfil limpo',async()=>{
  const demoModels=await loadDemoModels();
  const [p1,p2]=demoModels.filter(m=>m.meta.section==='prop');
  const [r1]=demoModels.filter(m=>m.meta.section==='rock');
  assert.ok(p1 && p2 && r1);

  clearModelLibraries();
  try{
    register(p1);
    register(p2);
    register(r1);
    let libs=createLibraryIn([],'prop','Pacote CC0','pacote-cc0',[p1.id,p2.id]).next;
    libs=createLibraryIn(libs,'rock','Rochas CC0','rochas-cc0',[r1.id]).next;
    libs=createLibraryIn(libs,'prop','Biblioteca Vazia').next;
    replaceLibraries(libs);

    // Exportar todas as bibliotecas CC0 autorizadas (omite vazias e preserva multi-biblioteca)
    const exported=await portable([p1,p2,r1],undefined,{libraries:cloneLibraries()});
    assert.equal(exported.format,'world-forge-glb-v1');
    assert.equal(exported.libraries?.length,2);
    assert.equal((await unpack(exported)).size,3);
    assert.equal(validateStoredLibraries(exported.libraries).length,2);

    // Simular importação em perfil limpo
    clearModelLibraries();
    const planned=planImportedLibraries(exported,undefined,[]);
    assert.equal(planned.length,2);
    assert.deepEqual(planned.map(l=>[l.section,l.name,l.modelIds.length]),[
      ['prop','Pacote CC0',2],
      ['rock','Rochas CC0',1],
    ]);

    // Exportação de biblioteca única inclui metadados archive.library + archive.libraries
    const singleExport=await portable([p1,p2],undefined,{
      singleLibrary:{id:'pacote-cc0',name:'Pacote CC0'},
      libraries:[planned[0]!],
    });
    assert.deepEqual(singleExport.library,{id:'pacote-cc0',name:'Pacote CC0',part:1,parts:1});
    assert.equal(singleExport.libraries?.length,1);

    // Verificar bloqueio de projeto (Animpic) na exportação independente continua intacto
    const projectModel:CustomModel={
      ...p1,
      id:'glb-'+await digest(p1.bytes),
      meta:{...p1.meta,author:'Animpic Studio',origin:'POLY Medieval Camp',
        license:'Animpic EULA + autorização MMORPG/repo (não CC0)',share:false,scope:'project'},
      restricted:true,
    };
    await assert.rejects(portable([projectModel],undefined,{libraries:planned}),/biblioteca independente bloqueada|licença/i);

    // Compatibilidade com biblioteca R3.1b/R3.1c (importLibrary rejeita mapa portátil)
    const demoMap=JSON.parse(readFileSync('public/regions/modelos-273e-r31.json','utf8')) as Archive;
    await assert.rejects(importLibrary(demoMap),/Abrir/);
    for(const bytes of (await unpack(demoMap)).values()) inspectGlb(bytes);
  }finally{
    clearModelLibraries();
    unregister(p1.id);
    unregister(p2.id);
    unregister(r1.id);
  }
});

test('M2.7.3e-R3.1e | dimensionamento responsivo, DPI e multi-monitor do Forge Asset Converter',()=>{
  const script=`
import sys
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_asset_converter as fac

cases = [
    # (label, work_w, work_h, dpi_scale, work_x, work_y)
    ('1366x768 @100%', 1366, 728, 1.0, 0, 0),
    ('1366x768 @125%', 1366, 728, 1.25, 0, 0),
    ('1366x768 @150%', 1366, 728, 1.5, 0, 0),
    ('1920x1080 @100%', 1920, 1040, 1.0, 0, 0),
    ('1920x1080 @125%', 1920, 1040, 1.25, 0, 0),
    ('1920x1080 @150%', 1920, 1040, 1.5, 0, 0),
    ('2560x1440 @100%', 2560, 1400, 1.0, 0, 0),
    ('2560x1440 @125%', 2560, 1400, 1.25, 0, 0),
    ('2560x1440 @150%', 2560, 1400, 1.5, 0, 0),
    ('Monitor secundario direita', 1920, 1040, 1.0, 1920, 0),
    ('Monitor secundario esquerda', 2560, 1400, 1.25, -2560, 0),
]

for label, ww, wh, scale, wx, wy in cases:
    m = fac.compute_window_layout(ww, wh, dpi_scale=scale, work_x=wx, work_y=wy, is_windows=True)
    assert m['startMaximized'] is True, label
    assert m['minW'] < m['normalW'] <= ww, (label, m)
    assert m['minH'] < m['normalH'] <= wh, (label, m)
    assert m['leftMin'] + m['rightMin'] <= m['minW'], (label, m)
    assert wx <= m['posX'] <= wx + ww - m['normalW'], (label, m)
    assert wy <= m['posY'] <= wy + wh - m['normalH'], (label, m)
    assert m['geometry'].startswith(f"{m['normalW']}x{m['normalH']}+") or f"{m['normalW']}x{m['normalH']}" in m['geometry']

# Sem dimensões fixas 1200x790 ou minsize(980, 680) no código do conversor
src = Path('tools/forge_asset_converter.py').read_text(encoding='utf-8')
assert "geometry('1200x790')" not in src
assert 'minsize(980, 680)' not in src
print('LAYOUT_MATRIX_OK')
`;
  const out=execFileSync(pyExe,['-c',script],{encoding:'utf8'});
  assert.match(out,/LAYOUT_MATRIX_OK/);
});
