import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectGlb} from '../src/forge/glb.ts';
import {classifyCopyright,digest,metadata,register,resolveScope,unregister,type CustomModel,type Metadata} from '../src/forge/models.ts';
import {portable,portableMap,unpack,type Archive} from '../src/forge/model-package.ts';
import {createRegion} from '../src/forge/region.ts';

type ExtendedArchive=Archive & {
  library?:{id:string;name:string;part:number;parts:number};
};

const pyExe=existsSync('.graphify-venv/Scripts/python.exe')
  ?'.\\.graphify-venv\\Scripts\\python.exe'
  :process.platform==='win32'?'python':'python3';

function patchGlbCopyright(source:ArrayBuffer,copyright:string):ArrayBuffer{
  const view=new DataView(source);
  const jsonLen=view.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder('utf8').decode(new Uint8Array(source,20,jsonLen)));
  doc.asset={...doc.asset,copyright};
  let encoded=new TextEncoder().encode(JSON.stringify(doc));
  const pad=(4-(encoded.length%4))%4;
  if(pad){
    const padded=new Uint8Array(encoded.length+pad);
    padded.set(encoded);
    padded.fill(0x20,encoded.length);
    encoded=padded;
  }
  const binChunk=new Uint8Array(source,20+jsonLen);
  const out=new Uint8Array(20+encoded.length+binChunk.length);
  out.set(new Uint8Array(source,0,20),0);
  out.set(encoded,20);
  out.set(binChunk,20+encoded.length);
  const outView=new DataView(out.buffer);
  outView.setUint32(8,out.length,true);
  outView.setUint32(12,encoded.length,true);
  return out.buffer;
}

test('M2.7.3e-R3.1d.1 | sistema de permissões A/B/C/D no conversor, seleção consecutiva e pacotes mistos',()=>{
  const script=`
import sys
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_asset_converter as fac

# 1. Padrões: otimização OFF e cache ON
cfg = fac.ConverterConfig(
    inputs=['a.glb'], output_mode='glb', library_name='Teste', category='Objetos',
    profile='objects', output_dir='out', max_texture=256, author='', origin='',
    license='', license_scope='pending',
)
assert cfg.optimize_dense is False
assert cfg.use_cache is True

# 2. A — RG Poly (CC0) e Agent On Air (CC0)
inf_rg = fac.infer_defaults_from_inputs(['local-assets/environment/sources/props/re-poly/Small Props Pack/Bag_1_A.glb'])
assert inf_rg['license_scope'] == 'cc0' and inf_rg['author'] == 'RG Poly' and inf_rg['category'] == 'Objetos'

inf_aoa = fac.infer_defaults_from_inputs(['local-assets/environment/sources/rocks/agentonair/Rocks_100_GLB_part1.zip'])
assert inf_aoa['license_scope'] == 'cc0' and inf_aoa['author'] == 'Agent On Air' and inf_aoa['category'] == 'Rochas'

# 3. B — Animpic POLY Medieval Camp (autorização específica p/ MMORPG; não CC0)
inf_camp = fac.infer_defaults_from_inputs(['local-assets/environment/sources/props/animpic-studio/POLY_MedievalCamp_Blender.blend'])
assert inf_camp['license_scope'] == 'project'
assert inf_camp['author'] == 'Animpic Studio'
assert inf_camp['origin'] == 'POLY Medieval Camp'
assert inf_camp['category'] == 'Objetos'

cfg_camp_lib = fac.ConverterConfig(
    inputs=['local-assets/environment/sources/props/animpic-studio/POLY_MedievalCamp_Blender.blend'],
    output_mode='library', library_name='Medieval Camp', category='Objetos', profile='objects',
    output_dir='out_camp', max_texture=256, author=inf_camp['author'], origin=inf_camp['origin'],
    license=inf_camp['license'], license_scope='project',
)
err_camp, warn_camp = fac.validate_config(cfg_camp_lib)
assert err_camp == []
assert len(warn_camp) >= 1
ns_camp = fac.build_pipeline_namespace(cfg_camp_lib)
assert ns_camp.library.endswith('medieval-camp.json')
assert ns_camp.license_scope == 'project'
assert ns_camp.share is False
assert ns_camp.private is False

# Bloqueia elevar Animpic Medieval Camp para A (CC0)
cfg_camp_cc0 = fac.ConverterConfig(**{**cfg_camp_lib.__dict__, 'license_scope': 'cc0', 'allow_share': True})
err_camp_cc0, _ = fac.validate_config(cfg_camp_cc0)
assert any('excede' in e.lower() for e in err_camp_cc0)

# 4. C — Outros pacotes Animpic (pagos / não confirmados) permanecem estritamente privados
inf_paid = fac.infer_defaults_from_inputs(['local-assets/environment/sources/props/animpic-studio/POLY_Paid_Castle.blend'])
assert inf_paid['license_scope'] == 'private'
cfg_paid_lib = fac.ConverterConfig(
    inputs=['local-assets/environment/sources/props/animpic-studio/POLY_Paid_Castle.blend'],
    output_mode='library', library_name='Paid Castle', category='Objetos', profile='objects',
    output_dir='out_paid', max_texture=256, author='Animpic Studio', origin='POLY Paid Castle',
    license='Animpic EULA', license_scope='project',
)
err_paid, _ = fac.validate_config(cfg_paid_lib)
assert len(err_paid) >= 1

# 5. D — Recurso pendente (Cosmo) bloqueado em Modo B, permitido em Modo A
inf_cosmo = fac.infer_defaults_from_inputs(['local-assets/environment/sources/rocks/cosmo/low-poly-rocks-fbx.zip'])
assert inf_cosmo['license_scope'] == 'pending'
cfg_cosmo_lib = fac.ConverterConfig(
    inputs=['local-assets/environment/sources/rocks/cosmo/low-poly-rocks-fbx.zip'],
    output_mode='library', library_name='Cosmo Rocks', category='Rochas', profile='rocks',
    output_dir='out_cosmo', max_texture=2048, author='Cosmo', origin='Low Poly Rocks',
    license='Pendente de confirmação', license_scope='pending',
)
err_cosmo, _ = fac.validate_config(cfg_cosmo_lib)
assert len(err_cosmo) >= 1

# 6. Recursos misturados (CC0 + Medieval Camp -> limita a project; CC0 + Cosmo -> limita a pending)
mixed_proj = fac.infer_defaults_from_inputs([
    'props/re-poly/Small Props Pack/Bag_1_A.glb',
    'props/animpic-studio/POLY_MedievalCamp_Blender.blend',
])
assert mixed_proj['is_mixed'] is True
assert mixed_proj['license_scope'] == 'project'

mixed_pend = fac.infer_defaults_from_inputs([
    'props/re-poly/Small Props Pack/Bag_1_A.glb',
    'rocks/cosmo/low-poly-rocks-fbx.zip',
])
assert mixed_pend['is_mixed'] is True
assert mixed_pend['license_scope'] == 'pending'

# 7. Seleção consecutiva na GUI Tkinter (quando tkinter + display estão disponíveis)
try:
    import tkinter as tk
    root = tk.Tk()
except Exception:
    root = None

if root is not None:
    root.withdraw()
    try:
        app = fac.ForgeAssetConverterApp(root)
        app._append_inputs(['local-assets/environment/sources/props/re-poly/Small Props Pack/Bag_1_A.glb'], interactive=False)
        assert app.var_author.get() == 'RG Poly'
        assert app.var_origin.get() == 'Small Props Pack'
        assert app.var_license_scope.get() == 'cc0'

        app._append_inputs(['local-assets/environment/sources/rocks/agentonair/Rocks_100_GLB_part1.zip'], interactive=False)
        assert app.var_author.get() == 'Agent On Air'
        assert app.var_origin.get() == '100 Stylized Low-Poly Rocks'
        assert app.var_category.get() == 'Rochas'
        assert app.var_license_scope.get() == 'cc0'

        app._append_inputs(['local-assets/environment/sources/props/animpic-studio/POLY_MedievalCamp_Blender.blend'], interactive=False)
        assert app.var_author.get() == 'Animpic Studio'
        assert app.var_origin.get() == 'POLY Medieval Camp'
        assert app.var_category.get() == 'Objetos'
        assert app.var_license_scope.get() == 'project'

        app._append_inputs(['local-assets/environment/sources/rocks/cosmo/low-poly-rocks-fbx.zip'], interactive=False)
        assert app.var_author.get() == 'Cosmo'
        assert app.var_license_scope.get() == 'pending'
        assert app.var_output_mode.get() == 'glb'

        app._clear_inputs()
        assert app.var_author.get() == ''
        assert app.var_origin.get() == ''
        assert app.var_license.get() == ''
        assert app.var_license_scope.get() == 'pending'
    finally:
        root.destroy()

print('R31D1_GUI_AND_POLICY_OK')
`;
  const out=execFileSync(pyExe,['-c',script],{encoding:'utf8'});
  assert.match(out,/R31D1_GUI_AND_POLICY_OK/);
});

test('M2.7.3e-R3.1d.1 | WorldForge diferencia CC0, Animpic Medieval Camp (projeto), privados e pendentes',async()=>{
  const baseBytes=Uint8Array.from(readFileSync('public/forge/props/Stone.glb')).buffer;
  const campBytes=patchGlbCopyright(
    baseBytes,
    'Animpic Studio - POLY Medieval Camp (MMORPG project only; no standalone redistribution; https://animpicstudio.itch.io/poly-medieval-camp-unity-unreal-godot-blender)',
  );
  const legacyPrivBytes=patchGlbCopyright(baseBytes,'Animpic Studio - private only');
  const paidAnimpicBytes=patchGlbCopyright(baseBytes,'Animpic Studio - POLY Paid Castle');

  assert.equal(classifyCopyright(inspectGlb(campBytes).copyright).scope,'project');
  assert.equal(classifyCopyright(inspectGlb(legacyPrivBytes).copyright).scope,'private');
  assert.equal(classifyCopyright(inspectGlb(paidAnimpicBytes).copyright).scope,'private');

  const campMeta:Metadata={
    name:'Barrel_01',section:'prop',author:'Animpic Studio',origin:'POLY Medieval Camp',
    license:'Animpic EULA + autorização MMORPG/repo (não CC0)',factor:1,yaw:0,pitch:0,roll:0,
    decorative:false,share:false,scope:'project',
  };
  assert.equal(resolveScope(campMeta,inspectGlb(campBytes).copyright,true),'project');
  // Bloqueia tentar marcar share=true em recurso de projeto
  assert.throws(()=>metadata({...campMeta,share:true},true));

  const campModel:CustomModel={
    id:'glb-'+await digest(campBytes),bytes:campBytes,meta:campMeta,size:[1,1,1],restricted:true,
  };
  // Exportação como biblioteca independente para terceiros permanece BLOQUEADA
  await assert.rejects(portable([campModel]),/biblioteca independente bloqueada|licença/i);

  // Integração em mapa do projeto MMORPG é PERMITIDA
  const mapSource=createRegion(32);
  mapSource.objects.push({asset:campModel.id,id:'camp-1',x:6,z:5,scale:1,yaw:0});
  register(campModel);
  try{
    const projectMapArchive=await portable([campModel],mapSource);
    assert.equal(projectMapArchive.entries.length,1);
    assert.equal(projectMapArchive.entries[0]!.meta.share,false);
    assert.equal(projectMapArchive.entries[0]!.meta.scope,'project');
    const unpackedMap=await unpack(projectMapArchive);
    assert.equal(unpackedMap.size,1);

    // Pacote privado legado ou pacote pago Animpic continua BLOQUEADO até em mapa portátil
    const legacyModel:CustomModel={
      id:'glb-'+await digest(legacyPrivBytes),bytes:legacyPrivBytes,
      meta:{...campMeta,license:'Apenas desenvolvimento privado',scope:'private'},
      size:[1,1,1],restricted:true,
    };
    await assert.rejects(portable([legacyModel],mapSource),/licença/i);
    assert.ok(await portableMap(mapSource));
  }finally{
    unregister(campModel.id);
  }
});

test('M2.7.3e-R3.1d.1 | biblioteca CC0 única/particionada, biblioteca projeto e migração segura de IDs',async()=>{
  const demo=JSON.parse(readFileSync('public/regions/biblioteca-273e-r31c.json','utf8')) as Archive;
  const unpacked=await unpack(demo);
  const workDir=mkdtempSync(join(tmpdir(),'mmorpgg-r31d1-'));
  try{
    const items=[];
    let idx=0;
    for(const entry of demo.entries){
      const raw=Buffer.from(unpacked.get(entry.id)!);
      const glbPath=join(workDir,`model_${idx++}.glb`);
      writeFileSync(glbPath,raw);
      items.push({
        id:entry.id,name:entry.meta.name,glb:glbPath,bytes:raw.byteLength,
        copyright:'',restricted:false,valid:true,meta:entry.meta,
      });
    }
    const campRaw=Buffer.from(patchGlbCopyright(
      unpacked.get(demo.entries[0]!.id)!,
      'Animpic Studio - POLY Medieval Camp (MMORPG project only; no standalone redistribution)',
    ));
    const campGlbPath=join(workDir,'Barrel_01.glb');
    writeFileSync(campGlbPath,campRaw);
    const campId='glb-'+await digest(campRaw.buffer.slice(campRaw.byteOffset,campRaw.byteOffset+campRaw.byteLength));
    const oldPrivId='glb-'+'a'.repeat(64);
    const campItem={
      id:campId,name:'Barrel_01',glb:campGlbPath,bytes:campRaw.byteLength,triangles:196,
      copyright:'Animpic Studio - POLY Medieval Camp (MMORPG project only; no standalone redistribution)',
      licenseScope:'project',restricted:true,valid:true,
      meta:{
        name:'Barrel_01',section:'prop',author:'Animpic Studio',origin:'POLY Medieval Camp',
        license:'Animpic EULA + autorização MMORPG/repo (não CC0)',factor:1,yaw:0,pitch:0,roll:0,
        decorative:false,share:false,scope:'project',
      },
    };
    const entriesJson=join(workDir,'entries.json');
    writeFileSync(entriesJson,JSON.stringify({items,campItem,oldPrivId}),'utf8');

    const refMapPath=join(workDir,'mapa-ref.json');
    writeFileSync(refMapPath,JSON.stringify({
      version:1,name:'Teste',size:32,objects:[{id:'o1',asset:oldPrivId,x:1,z:1,scale:1,yaw:0}],
    }),'utf8');

    const pyScript=`
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_prepare as fp

work = Path(sys.argv[1])
data = json.loads((work / 'entries.json').read_text(encoding='utf-8'))
items, camp, old_id = data['items'], data['campItem'], data['oldPrivId']

single = fp.pack_world_forge_library(items, work / 'pacote-unico.json', library_name='Coleção Pinávia CC0')
sharded = fp.pack_world_forge_library(items, work / 'pacote-dividido.json', library_name='Coleção Pinávia CC0', max_models=2)

# Projeto (Medieval Camp) bloqueado sem allow_project=True e permitido com allow_project=True
blocked_standalone = fp.pack_world_forge_library([camp], work / 'camp-blocked.json', library_name='Medieval Camp', allow_project=False)
assert blocked_standalone == []
project_lib = fp.pack_world_forge_library([camp], work / 'camp-project.json', library_name='Medieval Camp', allow_project=True)
assert len(project_lib) == 1 and project_lib[0]['scope'] == 'project'

# Migração explícita e segura de referências de mapa
mig = fp.build_id_migration_map(
    [{'name': 'Barrel_01', 'id': old_id, 'triangles': 196, 'copyright': 'Animpic Studio - private only'}],
    [camp],
)
assert mig['count'] == 1 and mig['idMap'][old_id] == camp['id']
dry = fp.migrate_map_references(work / 'mapa-ref.json', mig, dry_run=True)
assert dry['replacedCount'] == 1 and dry['writtenFile'] == ''
applied = fp.migrate_map_references(work / 'mapa-ref.json', mig, dry_run=False)
assert applied['replacedCount'] == 1 and Path(applied['backupFile']).exists()

print(json.dumps({'single': single, 'sharded': sharded, 'project': project_lib, 'applied': applied}))
`;
    const out=execFileSync(pyExe,['-c',pyScript,workDir],{encoding:'utf8'});
    const res=JSON.parse(out) as {single:{file:string}[];sharded:{file:string}[];project:{file:string}[]};

    // Verifica biblioteca CC0 única e particionada
    const singleArchive=JSON.parse(readFileSync(res.single[0]!.file,'utf8')) as ExtendedArchive;
    assert.equal(singleArchive.format,'world-forge-glb-v1');
    assert.deepEqual(singleArchive.library,{id:'colecao-pinavia-cc0',name:'Coleção Pinávia CC0',part:1,parts:1});
    assert.equal((await unpack(singleArchive)).size,4);

    assert.equal(res.sharded.length,2);
    for(let i=0;i<res.sharded.length;i++){
      const partArchive=JSON.parse(readFileSync(res.sharded[i]!.file,'utf8')) as ExtendedArchive;
      assert.deepEqual(partArchive.library,{id:'colecao-pinavia-cc0',name:'Coleção Pinávia CC0',part:i+1,parts:2});
      assert.equal((await unpack(partArchive)).size,2);
    }

    // Verifica biblioteca de projeto (Animpic Medieval Camp) compatível com unpack()
    const projArchive=JSON.parse(readFileSync(res.project[0]!.file,'utf8')) as ExtendedArchive;
    assert.equal(projArchive.format,'world-forge-glb-v1');
    assert.equal(projArchive.scope,'project');
    assert.equal(projArchive.entries[0]!.meta.share,false);
    assert.equal(projArchive.entries[0]!.meta.scope,'project');
    assert.equal((await unpack(projArchive)).size,1);

    // Verifica mapa migrado
    const migratedMap=JSON.parse(readFileSync(refMapPath,'utf8'));
    assert.equal(migratedMap.objects[0].asset,campId);
  }finally{
    rmSync(workDir,{recursive:true,force:true});
  }
});

test('M2.7.3e-R3.1d | portabilidade do launcher e ausência de caminhos absolutos de máquina',()=>{
  assert.ok(existsSync('ForgeAssetConverter.cmd'));
  assert.ok(existsSync('tools/forge_asset_converter.py'));
  for(const file of ['ForgeAssetConverter.cmd','tools/forge_asset_converter.py','tools/forge_prepare.py']){
    const text=readFileSync(file,'utf8');
    assert.doesNotMatch(text,/C:\\\\?Users\\\\?[A-Za-z0-9_.-]+/i,`Caminho absoluto de usuário encontrado em ${file}`);
    assert.doesNotMatch(text,/D:\\\\?Blender 5\.3/i,`Caminho fixo de máquina encontrado em ${file}`);
  }
  const setupText=readFileSync('tools/setup-environment.ps1','utf8');
  assert.match(setupText,/ForgeAssetConverter\.cmd/);
  assert.match(setupText,/Python Tkinter/);
});
