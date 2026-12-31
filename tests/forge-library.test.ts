import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, restoreLibrary, saveLibrary, searchLibrary, includeCatalog } from '../src/forge/library.ts';
import { capacity, validCustom, verifyTextures, type Custom } from '../src/forge/custom.ts';
import { materials, paintCodes } from '../src/forge/catalog.ts';
import { Editor, Stroke } from '../src/forge/edit.ts';
import { materialAt, surfacePixels } from '../src/forge/terrain.ts';
import { compileRegion, parseRegion, serializeRegion, createRegion, sizes } from '../src/forge/region.ts';

test('Catálogo CC0 preserva IDs, superfícies, preferências e códigos de mapas',async()=>{
  const catalog:Custom[]=JSON.parse(readFileSync('public/forge/cc0.json','utf8'));
  assert.equal(catalog.length,12);
  assert.ok(validCustom(catalog));
  await verifyTextures(catalog);
  assert.equal(capacity,24);
  const config=defaults();
  const items:Custom[]=[];
  includeCatalog(config,items,catalog);
  includeCatalog(config,items,catalog);
  assert.equal(items.length,12);
  for(const item of items){
    assert.equal(item.license,'CC0');
    for(const ids of Object.values(config.visible)) assert.equal(ids.filter(id=>id===item.id).length,1);
  }
  config.visible.ground.pop();
  includeCatalog(config,[],catalog,items.map(item=>item.id));
  assert.ok(!config.visible.ground.includes(items.at(-1)!.id));
});

test('Catálogo tem imagens originais, categorias e busca por nome',()=>{
  assert.equal(new Set(materials.map(m=>m.file)).size,12);
  assert.equal(paintCodes,'0123456789ab');
  assert.deepEqual(searchLibrary(' RIVER ','Cascalho').map(m=>m.id),['pebbles']);
  assert.equal(searchLibrary('','Grama')[0]!.id,'grass');
  assert.equal(searchLibrary('mud','Terra').length,1);
  for(const m of materials){
    const [path,key]=m.file.split('#');
    const bytes=readFileSync('public/'+path);
    if(key) assert.match(JSON.parse(bytes.toString())[key],/^data:image/);
    else if(path!.endsWith('.png')) assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[256,256]);
  }
});

test('Preferências locais sobrevivem à reabertura e rejeitam paletas vazias ou inválidas',()=>{
  let content='';
  const storage={getItem:()=>content,setItem:(_:string,json:string)=>{content=json}};
  const config=defaults();
  config.visible.ground.push('gravel');
  config.visible.cliff.splice(0,1);
  config.scales=[{id:'gravel',scale:1.75}];
  saveLibrary(storage,config);
  assert.deepEqual(restoreLibrary(storage),config);
  config.visible.ground=[];
  assert.throws(()=>saveLibrary(storage,config));
  for(const invalid of ['{',JSON.stringify(config),JSON.stringify({...defaults(),scales:[{id:'moss',scale:1}]})]){
    content=invalid;
    assert.deepEqual(restoreLibrary(storage),defaults());
  }
});

test('Solo, escarpa e rampas preservam códigos e escalas após ocultar e reabrir',()=>{
  for(const size of sizes){
    const s=createRegion(size);
    s.spawns[0]={...s.spawns[0]!,x:2,z:-2};
    s.levels.forEach(row=>row.fill(3,size/8));
    s.ramps=[{x:0,z:2,axis:'x',material:'stone'}];
    s.transitions={softness:75,irregularity:90};
    s.scales=[{id:'grass',scale:.25},{id:'river-rocks',scale:4}];
    const a=new Stroke(s);
    for(const [x,z,layer,id,shape] of [
      [-3,-2,'ground','mud','square'],[-2,-2,'ground','pebbles','circle'],
      [1,1,'ramp','gravel','square'],[2,1,'ramp','river-rocks','circle'],
      [0,-2,'cliff','pebbles','square']
    ] as const){
      a.previous=undefined;
      assert.ok(a.color({x:x+.5,z:z+.5},layer,id,1,shape));
    }
    const json=serializeRegion(a.draft);
    const b=parseRegion(json).source;
    assert.equal(serializeRegion(b),json);
    assert.ok(!defaults().visible.ground.includes('pebbles'));
    assert.equal(materialAt(b,'ground',{x:-1.5,z:-1.5}),'pebbles');
    assert.equal(materialAt(b,'ramp',{x:2.5,z:1.5}),'river-rocks');
    const mask=surfacePixels(b);
    assert.equal(mask[((size*2+6)*size*4+size*2+10)*4+2],12);
    assert.deepEqual(mask,surfacePixels(a.draft));
    assert.deepEqual(b.scales,s.scales);
    assert.deepEqual(b.transitions,s.transitions);
  }
});

test('Escala e máscara acompanham o histórico e a amostragem métrica e fina',()=>{
  const editor=new Editor(compileRegion(createRegion(16)));
  const before=serializeRegion(editor.map.source);
  const a=new Stroke(editor.map.source);
  const point={x:.5,z:.5};
  for(const id of ['gravel','pebbles','river-rocks']){
    a.color(point,'ground',id,1,'square');
    assert.equal(materialAt(a.draft,'ground',point),id);
    a.color(point,'ground','grass',1,'circle');
    assert.equal(materialAt(a.draft,'ground',point),'grass');
    assert.equal(materialAt(a.draft,'ground',{x:.05,z:.05}),id);
  }
  editor.commit({...a.draft,scales:[{id:'river-rocks',scale:2}]});
  const after=serializeRegion(editor.map.source);
  editor.history(false);
  assert.equal(serializeRegion(editor.map.source),before);
  editor.history(true);
  assert.equal(serializeRegion(editor.map.source),after);
});

test('Importação rejeita escalas fora da faixa, duplicadas e desconhecidas',()=>{
  const s=createRegion(8);
  const one={id:'earth',scale:1};
  for(const scales of [[one,one],[{...one,id:'missing'}],[{...one,scale:0}],[{...one,scale:5}]])
    assert.throws(()=>serializeRegion({...s,scales}),/Escalas/);
});
