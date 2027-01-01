import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {Editor} from '../src/forge/edit.ts';
import {materialAt} from '../src/forge/terrain.ts';
import {footprint,overlaps,placementError} from '../src/forge/placement.ts';
import {forestWeights,paintVegetation,type Brush} from '../src/forge/vegetation.ts';

const brush:Brush={mode:'plant',diameter:16,density:100,variation:35,scale:1,spacing:1.6,
  weights:{lol0:2,ph1:1,Fern:2},preserve:true,paths:['earth','stone']};
const path=[{x:-22,z:2},{x:22,z:2}];
const demo=(id:string)=>parseRegion(readFileSync('public/regions/'+id+'.json','utf8'));

test('M2.7.3d | trajetória contínua, pesos, IDs, limites e histórico por gesto',()=>{
  const map=compileRegion(createRegion(64));
  const next=paintVegetation(map,path,brush);
  assert.deepEqual(next,paintVegetation(map,Array.from({length:89},(_,i)=>({x:i/2-22,z:2})),brush));
  assert.deepEqual(next,paintVegetation(map,[...path].reverse(),brush));
  assert.equal(paintVegetation(map,path,{...brush,density:0}),map.source);
  assert.deepEqual(new Set(next.objects.map(p=>p.asset)),new Set(Object.keys(brush.weights)));
  assert.ok(new Set(next.objects.map(p=>p.scale)).size>10);
  assert.equal(new Set(next.objects.map(p=>p.id)).size,next.objects.length);
  for(const p of next.objects){
    assert.ok(p.scale>=.65 && p.scale<=1.35);
    assert.ok(next.objects.every(o=>o===p || Math.hypot(p.x-o.x,p.z-o.z)>=brush.spacing));
  }
  const e=new Editor(map);
  e.commit(next);
  assert.equal(e.undoStack.length,1);
  const fern=next.objects.find(p=>p.asset==='Fern')!;
  assert.ok(e.map.region.navigation.isWalkable(fern));
  e.commit(paintVegetation(e.map,path,{...brush,mode:'eraseSelected',weights:{Fern:1}}));
  assert.deepEqual(e.map.source.objects,next.objects.filter(o=>o.asset!=='Fern'));
  e.history(false);
  assert.deepEqual(e.map.source.objects,next.objects);
  e.history(true);
  e.commit(paintVegetation(e.map,path,{...brush,mode:'erase'}));
  assert.equal(e.map.source.objects.length,0);
  assert.deepEqual(parseRegion(serializeRegion(next)).source.objects,next.objects);
});

test('M2.7.3d | exclusões, pintura, espaçamento entre setores e nascimento',()=>{
  const source=createRegion(64);
  source.ground[8]!.fill('earth');
  source.ground[9]!.fill('stone');
  source.exclusions.push({x:-15,z:-5,width:6,depth:6});
  const map=compileRegion(source);
  const next=paintVegetation(map,path,brush);
  for(const p of next.objects){
    assert.equal(materialAt(source,'ground',p),'grass');
    assert.ok(!overlaps(footprint(p).area,source.exclusions[0]!));
    assert.equal(placementError(map,p),'');
  }
  assert.ok(paintVegetation(map,path,{...brush,preserve:false}).objects.length>next.objects.length);
  const a={id:'a',x:15.9,z:1,scale:1,yaw:0,asset:'lol0'};
  const b={...a,id:'b',x:16.1};
  for(const objects of [[a,b],[b,a]]) assert.throws(()=>compileRegion({...source,objects}),/Conflito/);
});

test('M2.7.3d | quatro patamares, rampas, acessos, borracha por base e mapa anterior',()=>{
  const map=demo('bosque-273d');
  assert.equal(map.source.size,64);
  const planted=map.source.objects.filter(o=>o.id.startsWith('plant-'));
  assert.deepEqual(new Set(planted.map(o=>map.field.height(o.x,o.z))),new Set([-3,0,3,6]));
  for(const p of planted){
    assert.equal(placementError(map,p),'');
    assert.ok(!map.site.lanes.some(l=>overlaps(footprint(p).area,l)));
  }
  for(const o of map.source.objects) for(const d of footprint(o).accesses) assert.ok(map.region.navigation.isWalkable(d));
  const old=demo('implantacao-273a');
  const erase={...brush,mode:'erase' as const,diameter:4};
  assert.equal(paintVegetation(old,[{x:6.9,z:-3}],erase),old.source);
  assert.deepEqual(paintVegetation(old,[{x:9,z:-3}],erase).objects,old.source.objects.filter(p=>p.asset!=='lol0'));
  const legacy=demo('experimental');
  const first=legacy.placements[legacy.source.objects.length]!;
  const clean=paintVegetation(legacy,[first],erase);
  assert.ok(clean.cleared?.includes(first.id));
  assert.deepEqual(clean.vegetation,legacy.source.vegetation);
  assert.ok(parseRegion(serializeRegion(clean)).placements.every(o=>o.id!==first.id));
});

test('M2.7.3d | Pinávia 80/20 e lotes em 128 e 256 m',()=>{
  const weights=forestWeights();
  assert.equal(Object.entries(weights).reduce((sum,[id,w])=>sum+(id.startsWith('lol')?w:0),0),80);
  assert.equal(Object.values(weights).reduce((a,b)=>a+b,0),100);
  for(const size of [128,256]){
    const map=compileRegion(createRegion(size)),h=size/2;
    const line=[];
    for(let z=24-h;z<h;z+=48) line.push({x:-h,z},{x:h,z});
    line.push({x:h,z:h},{x:-h,z:h});
    const next=paintVegetation(map,line,{...brush,weights,spacing:2.45,variation:20,density:95,diameter:64});
    assert.ok(next.objects.length>(size===128?1100:4800));
    const loaded=parseRegion(serializeRegion(next));
    assert.deepEqual(loaded.source.objects,next.objects);
    assert.equal(loaded.region.data.objects.length,next.objects.length);
  }
});
