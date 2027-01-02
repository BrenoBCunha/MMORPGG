import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectGlb} from '../src/forge/glb.ts';
import {digest,register,unregister} from '../src/forge/models.ts';
import {openPackage,portable,portableMap,unpack,type Archive} from '../src/forge/model-package.ts';

const demo=():Archive=>JSON.parse(readFileSync('public/regions/modelos-273e-r31.json','utf8'));

test('R3.1b | mapa portátil CC0 com duas malhas, um atlas e catálogo por referência',async()=>{
  const archive=demo();
  const data=await unpack(archive);
  assert.equal(data.size,2);
  assert.equal(Object.keys(archive.blocks).length,5);
  assert.equal(archive.entries[0]!.parts[1],archive.entries[1]!.parts[1]);
  const map=archive.map!;
  assert.ok(map.objects.some(p=>p.asset==='Stone'));
  assert.equal(map.objects.filter(p=>p.asset.startsWith('glb-')).length,6);
  const items=archive.entries.map(({id,meta},i)=>{
    const bytes=data.get(id)!;
    assert.equal(inspectGlb(bytes).copyright,'RG Poly - Small Props Pack - CC0');
    assert.equal(meta.license,'CC0');
    return {id,bytes,meta,restricted:false,size:i?[.44,.385,.42]:[.813,.767,.708]};
  });
  await assert.rejects(openPackage(JSON.stringify(map),[]),/GLBs/);
  try{
    items.forEach(register);
    const opened=await openPackage(JSON.stringify(archive),[]);
    assert.deepEqual(await portableMap(opened.source),archive);
    assert.deepEqual((await portable([...items,...items])).entries,archive.entries);
  }finally{for(const item of items) unregister(item.id);}
});
test('R3.1b | bloqueia conteúdo privado, corrupção, troca de IDs e blocos extras',async()=>{
  const archive=demo();
  const data=await unpack(archive);
  const {id,meta}=archive.entries[0]!;
  const bytes=data.get(id)!;
  assert.equal('glb-'+await digest(bytes),id);
  for(const restricted of [false,true]){
    await assert.rejects(portable([{id,meta:{...meta,share:restricted},bytes,restricted,size:[1,1,1]}]),/licença/);
  }
  const changed=demo();
  changed.entries[0]!.id='glb-'+'0'.repeat(64);
  await assert.rejects(unpack(changed),/Identificador/);
  archive.blocks[archive.entries[0]!.parts[0]!]='YQ==';
  await assert.rejects(unpack(archive),/corrompido/);
  const extra=demo();
  extra.blocks['0'.repeat(64)]='YQ==';
  await assert.rejects(unpack(extra));
});
