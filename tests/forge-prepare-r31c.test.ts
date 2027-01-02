import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {inspectGlb} from '../src/forge/glb.ts';
import {unpack,type Archive} from '../src/forge/model-package.ts';
import {models,register,unregister,type CustomModel} from '../src/forge/models.ts';
import {compileRegion} from '../src/forge/region.ts';

const demoArchive=()=>JSON.parse(readFileSync('public/regions/biblioteca-273e-r31c.json','utf8')) as Archive;

test('M2.7.3e-R3.1c | região demonstrativa CC0 é compatível com R3.1, deduplicada e compilável',async()=>{
  const archive=demoArchive();
  assert.equal(archive.format,'world-forge-glb-v1');
  assert.equal(archive.entries.length,4);
  assert.ok(archive.map);

  // Valida desempacotamento, SHA-256 dos blocos, SHA-256 de cada GLB e inspectGlb R3.1.
  const unpacked=await unpack(archive);
  assert.equal(unpacked.size,4);

  // Deduplicação: total de referências de partes é maior que blocos únicos (atlas RG Poly compartilhado).
  const totalRefs=archive.entries.reduce((sum,e)=>sum+e.parts.length,0);
  const uniqueBlocks=Object.keys(archive.blocks).length;
  assert.ok(uniqueBlocks<totalRefs,`Esperava deduplicação: ${uniqueBlocks} blocos vs ${totalRefs} refs`);

  // Licenciamento e perfis: todos CC0 compartilháveis, sem restrição privada.
  const sections=new Set<string>();
  const added:CustomModel[]=[];
  try{
    for(const entry of archive.entries){
      assert.equal(entry.meta.share,true);
      assert.match(entry.meta.license,/CC0/i);
      assert.ok(entry.meta.author.trim() && entry.meta.origin.trim());
      sections.add(entry.meta.section);
      const bytes=unpacked.get(entry.id)!;
      const info=inspectGlb(bytes);
      assert.ok(!/animpic|private only/i.test(info.copyright));
      assert.ok(info.triangles>0 && info.triangles<=200000);
      const model:CustomModel={id:entry.id,bytes,meta:entry.meta,size:[1,1,1],restricted:false};
      if(!models.has(entry.id)){
        register(model);
        added.push(model);
      }
    }
    assert.deepEqual([...sections].sort(),['prop','rock']);

    // Compila a região demonstrativa (inclui objetos rotacionados, rochas em 3D e rocha em escarpa).
    const compiled=compileRegion(archive.map);
    assert.equal(compiled.source.size,32);
    assert.ok(compiled.region.navigation.isWalkable(compiled.region.spawn));
    assert.ok(compiled.source.objects.length>=8);
  }finally{
    for(const m of added) unregister(m.id);
  }
});

test('M2.7.3e-R3.1c | validador Python rejeita arquivos incompatíveis e bloqueia exportação privada',()=>{
  const script=`
import sys, json, tempfile
from pathlib import Path
sys.path.insert(0, str(Path('tools').resolve()))
import forge_prepare as fp

# 1. Rejeita arquivo corrompido / incompatível
try:
    fp.inspect_glb_r31(b'NOT_A_GLB_FILE_12345678901234567890')
    raise AssertionError('Deveria rejeitar cabeçalho inválido')
except fp.GlbValidationError:
    pass

# 2. Detecção de restrição privada (Animpic Studio e licenças pendentes)
assert fp.is_restricted_entry('Animpic Studio', 'POLY Medieval Camp', 'Uso privado', '', False) is True
assert fp.is_restricted_entry('Cosmo', 'Low Poly Rocks', 'Pendente de confirmação', '', False) is True
assert fp.is_restricted_entry('RG Poly', 'Small Props Pack', 'CC0 1.0', '', False) is False
assert fp.is_restricted_entry('RG Poly', 'Small Props Pack', 'CC0 1.0', '', True) is True

# 3. Bloqueio de exportação pública para itens privados
with tempfile.TemporaryDirectory() as tmp:
    out = Path(tmp) / 'blocked.json'
    written = fp.pack_world_forge_library([{
        'name': 'Barrel_01',
        'valid': True,
        'restricted': True,
        'copyright': 'Animpic Studio - private only',
        'bytes': 1000,
        'glb': 'inexistente.glb',
        'meta': {'name': 'Barrel_01', 'share': True},
    }], out)
    assert written == []
    assert not out.exists()

print('PY_OK')
`;
  const py=existsSync('.graphify-venv/Scripts/python.exe')?'.\\.graphify-venv\\Scripts\\python.exe':process.platform==='win32'?'python':'python3';
  const out=execFileSync(py,['-c',script],{encoding:'utf8'});
  assert.match(out,/PY_OK/);
});
