import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectGlb} from '../src/forge/glb.ts';
import {unpack,type Archive} from '../src/forge/model-package.ts';

type ExtendedArchive=Archive & {
  library?:{id:string;name:string;part:number;parts:number};
};

const pyExe=existsSync('.graphify-venv/Scripts/python.exe')
  ?'.\\.graphify-venv\\Scripts\\python.exe'
  :process.platform==='win32'?'python':'python3';

test('M2.7.3e-R3.1d | configurações padrão, bloqueio privado/pendente e validação de modos A/B',()=>{
  const script=`
import sys
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_asset_converter as fac

# 1. Otimização geométrica desativada e cache ativado por padrão
cfg = fac.ConverterConfig(
    inputs=['a.glb'], output_mode='glb', library_name='Teste', category='Objetos',
    profile='objects', output_dir='out', max_texture=256, author='', origin='',
    license='', allow_share=False,
)
assert cfg.optimize_dense is False
assert cfg.use_cache is True

# 2. Inferência automática para pacote privado (Animpic) bloqueia redistribuição
inf_animpic = fac.infer_defaults_from_inputs(['local-assets/environment/sources/props/animpic-studio/POLY_MedievalCamp_Blender.blend'])
assert inf_animpic['restricted'] is True
assert inf_animpic['category'] == 'Objetos'
assert inf_animpic['max_texture'] == 256

# 3. Modo A permitido para Animpic (com aviso), Modo B bloqueado
cfg_a = fac.ConverterConfig(
    inputs=['POLY_MedievalCamp_Blender.blend'], output_mode='glb', library_name='Animpic',
    category='Objetos', profile='objects', output_dir='out', max_texture=256,
    author='Animpic Studio', origin='POLY Medieval Camp', license='Apenas desenvolvimento privado',
    allow_share=False,
)
err_a, warn_a = fac.validate_config(cfg_a)
assert err_a == []
assert len(warn_a) == 1
ns_a = fac.build_pipeline_namespace(cfg_a)
assert ns_a.library == ''
assert ns_a.private is True
assert ns_a.share is False

cfg_b = fac.ConverterConfig(
    inputs=['POLY_MedievalCamp_Blender.blend'], output_mode='library', library_name='Animpic',
    category='Objetos', profile='objects', output_dir='out', max_texture=256,
    author='Animpic Studio', origin='POLY Medieval Camp', license='Apenas desenvolvimento privado',
    allow_share=True,
)
err_b, _ = fac.validate_config(cfg_b)
assert any('bloqueada' in e.lower() for e in err_b)
ns_b = fac.build_pipeline_namespace(cfg_b)
assert ns_b.library == ''
assert ns_b.share is False

# 4. Recurso pendente (Cosmo) também bloqueado em Modo B
cfg_cosmo = fac.ConverterConfig(
    inputs=['rocks/cosmo/Pack.zip'], output_mode='library', library_name='Cosmo Rocks',
    category='Rochas', profile='rocks', output_dir='out', max_texture=2048,
    author='Cosmo', origin='Low Poly Rocks', license='Pendente de confirmação',
    allow_share=True,
)
err_c, _ = fac.validate_config(cfg_cosmo)
assert len(err_c) >= 1

# 5. Recurso CC0 autorizado em Modo B gera destino de biblioteca e preserva cache/otimização
cfg_cc0 = fac.ConverterConfig(
    inputs=['rocks/agentonair/Rocks_100.zip'], output_mode='library', library_name='Rochas Estilizadas',
    category='Rochas', profile='rocks', output_dir='out_cc0', max_texture=2048,
    author='Agent On Air', origin='100 Stylized Low-Poly Rocks', license='CC0 1.0',
    allow_share=True, optimize_dense=False, use_cache=True,
)
err_cc0, _ = fac.validate_config(cfg_cc0)
assert err_cc0 == []
ns_cc0 = fac.build_pipeline_namespace(cfg_cc0)
assert ns_cc0.library.endswith('rochas-estilizadas.json')
assert ns_cc0.library_name == 'Rochas Estilizadas'
assert ns_cc0.optimize_dense is False
assert ns_cc0.force is False
assert ns_cc0.share is True

print('CONFIG_OK')
`;
  const out=execFileSync(pyExe,['-c',script],{encoding:'utf8'});
  assert.match(out,/CONFIG_OK/);
});

test('M2.7.3e-R3.1d | biblioteca única e particionada preservam nome/ID e são compatíveis com world-forge-glb-v1',async()=>{
  const demo=JSON.parse(readFileSync('public/regions/biblioteca-273e-r31c.json','utf8')) as Archive;
  const unpacked=await unpack(demo);
  const workDir=mkdtempSync(join(tmpdir(),'mmorpgg-r31d-'));
  try{
    const items=[];
    let idx=0;
    for(const entry of demo.entries){
      const raw=Buffer.from(unpacked.get(entry.id)!);
      const glbPath=join(workDir,`model_${idx++}.glb`);
      writeFileSync(glbPath,raw);
      items.push({
        id:entry.id,
        name:entry.meta.name,
        glb:glbPath,
        bytes:raw.byteLength,
        copyright:'',
        restricted:false,
        valid:true,
        meta:entry.meta,
      });
    }
    const entriesJson=join(workDir,'entries.json');
    writeFileSync(entriesJson,JSON.stringify(items),'utf8');

    const pyScript=`
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_prepare as fp

work = Path(sys.argv[1])
items = json.loads((work / 'entries.json').read_text(encoding='utf-8'))

single = fp.pack_world_forge_library(items, work / 'pacote-unico.json', library_name='Coleção Pinávia CC0')
sharded = fp.pack_world_forge_library(items, work / 'pacote-dividido.json', library_name='Coleção Pinávia CC0', max_models=2)
print(json.dumps({'single': single, 'sharded': sharded}))
`;
    const out=execFileSync(pyExe,['-c',pyScript,workDir],{encoding:'utf8'});
    const res=JSON.parse(out) as {single:{file:string}[];sharded:{file:string}[]};

    assert.equal(res.single.length,1);
    const singleArchive=JSON.parse(readFileSync(res.single[0]!.file,'utf8')) as ExtendedArchive;
    assert.equal(singleArchive.format,'world-forge-glb-v1');
    assert.deepEqual(singleArchive.library,{
      id:'colecao-pinavia-cc0',
      name:'Coleção Pinávia CC0',
      part:1,
      parts:1,
    });
    const singleUnpacked=await unpack(singleArchive);
    assert.equal(singleUnpacked.size,4);
    for(const bytes of singleUnpacked.values()) inspectGlb(bytes);

    assert.equal(res.sharded.length,2);
    let totalShardedModels=0;
    for(let i=0;i<res.sharded.length;i++){
      const partArchive=JSON.parse(readFileSync(res.sharded[i]!.file,'utf8')) as ExtendedArchive;
      assert.equal(partArchive.format,'world-forge-glb-v1');
      assert.deepEqual(partArchive.library,{
        id:'colecao-pinavia-cc0',
        name:'Coleção Pinávia CC0',
        part:i+1,
        parts:2,
      });
      const partUnpacked=await unpack(partArchive);
      assert.equal(partUnpacked.size,2);
      totalShardedModels+=partUnpacked.size;
      for(const bytes of partUnpacked.values()) inspectGlb(bytes);
    }
    assert.equal(totalShardedModels,4);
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
