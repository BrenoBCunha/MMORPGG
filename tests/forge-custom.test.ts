import test from 'node:test';
import assert from 'node:assert/strict';
import { alphabet, capacity, processImage, textureId, verifyTextures, type Custom } from '../src/forge/custom.ts';
import { Editor, Stroke } from '../src/forge/edit.ts';
import { compileRegion, createRegion, parseRegion, serializeRegion } from '../src/forge/region.ts';
import { materialAt, surfacePixels } from '../src/forge/terrain.ts';

async function make(i:number):Promise<Custom>{
  const rgb=btoa(String.fromCharCode(i).repeat(256*256*3));
  return {id:await textureId(rgb),rgb,group:'Terra',name:'Teste '+i,origin:'local',license:'própria'};
}

test('Códigos locais acompanham o mapa, incluindo remoção de lacunas e os dois pincéis',async()=>{
  const [a,b,c]=await Promise.all([make(1),make(2),make(3)] as const);
  for(const custom of [[a,b,c],[c,b,a]]){
    const s=createRegion(16);
    s.custom=custom;
    s.spawns[0]={...s.spawns[0]!,x:2,z:-2};
    s.levels.forEach(row=>row.fill(3,2));
    s.ramps=[{x:0,z:2,axis:'x'}];
    s.scales=[{id:c.id,scale:2},{id:b.id,scale:3}];
    s.transitions={softness:50,irregularity:65};
    const brush=new Stroke(s);
    for(const [x,z,mode,id,shape] of [
      [-3,-3,'ground',a.id,'square'],[-2,-3,'ground',c.id,'circle'],
      [1,1,'ramp',c.id,'square'],[2,1,'ramp',a.id,'circle'],[0,-2,'cliff',c.id,'square']
    ] as const){
      brush.previous=undefined;
      assert.ok(brush.color({x:x+.5,z:z+.5},mode,id,1,shape));
    }
    const file=serializeRegion(brush.draft);
    assert.ok(!file.includes(b.id));
    const loaded=parseRegion(file);
    const result=loaded.source;
    await verifyTextures(result.custom);
    assert.equal(serializeRegion(result),file);
    assert.equal(materialAt(result,'ground',{x:-2.5,z:-2.5}),a.id);
    assert.equal(materialAt(result,'ground',{x:-1.5,z:-2.5}),c.id);
    assert.equal(materialAt(result,'ramp',{x:1.5,z:1.5}),c.id);
    assert.equal(materialAt(result,'ramp',{x:2.5,z:1.5}),a.id);
    assert.equal(materialAt(result,'cliff',{x:.5,z:-1.5}),c.id);
    assert.deepEqual(result.scales,[{id:c.id,scale:2}]);
    const map=surfacePixels(result);
    assert.equal(map[(38*64+42)*4+2],13+result.custom!.findIndex(m=>m.id===a.id));
    const editor=new Editor(loaded);
    editor.commit(createRegion(16));
    editor.history(false);
    assert.equal(serializeRegion(editor.map.source),file);
  }
});

test('24 códigos extras, limite da tabela, duplicação, integridade e referências ausentes',async()=>{
  const custom=await Promise.all(Array.from({length:capacity},(_,i)=>make(i)));
  const s=createRegion(8);
  s.custom=custom;
  s.groundPaint=Array.from({length:8},(_,i)=>alphabet.slice(12+i*8,20+i*8));
  const result=parseRegion(serializeRegion(s)).source;
  assert.equal(result.custom?.length,24);
  assert.equal(surfacePixels(result)[23*4],35);
  assert.throws(()=>compileRegion({...s,custom:[...custom,custom[0]!]}));
  assert.throws(()=>compileRegion({...s,custom:[custom[0]!,custom[0]!]}));
  assert.throws(()=>compileRegion({...s,custom:custom.slice(1)}));
  assert.throws(()=>compileRegion({...s,custom:[{...custom[0]!,rgb:'bad'}]}));
  await assert.rejects(verifyTextures([{...custom[0]!,rgb:custom[1]!.rgb}]));
});

test('Rejeita tipo incorreto, arquivo vazio ou grande antes da decodificação',async()=>{
  const png=new Uint8Array(32);
  png.set([137,80,78,71,13,10,26,10]);
  const header=new DataView(png.buffer);
  header.setUint32(16,4097);
  header.setUint32(20,256);
  await assert.rejects(processImage(new File([png],'grande.png',{type:'image/png'})),/4096/);
  for(const data of ['','texto',new Uint8Array(8*1024*1024+1)])
    await assert.rejects(processImage(new File([data],'teste.jpg',{type:'image/jpeg'})),/MiB|válido/);
});
