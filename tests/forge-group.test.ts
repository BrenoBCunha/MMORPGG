import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRegion,createRegion,serializeRegion,parseRegion} from '../src/forge/region.ts';
import {PlacementGroup} from '../src/forge/group.ts';
import {Editor} from '../src/forge/edit.ts';
import {footprint,type Placement} from '../src/forge/placement.ts';

const demo=()=>parseRegion(readFileSync('public/regions/objetos-273e.json','utf8'));
const ids=(rows:Placement[])=>new Set(rows.map(o=>o.id));

test('M2.7.3e.2 | grupo misto, translação entre cotas, IDs, cópia e histórico atômico',()=>{
  const map=demo(),e=new Editor(map);
  const original=map.source.objects.slice(0,5);
  const move=new PlacementGroup(map,ids(original),false);
  assert.deepEqual(move.pivot,{x:-17.5,z:-19});
  assert.equal(move.preview(move.pivot).reason,'');
  const point={x:16,z:-19};
  e.commit(move.apply(point));
  const moved=e.map.source;
  assert.deepEqual(moved.objects.slice(0,5),original.map(p=>({...p,x:p.x+33.5})));
  assert.deepEqual(moved.objects.slice(5),map.source.objects.slice(5));
  assert.equal(e.undoStack.length,1);
  const copy=new PlacementGroup(e.map,move.ids,true);
  assert.throws(()=>copy.apply(point),/Conflito/);
  const to={x:16,z:21};
  const preview=copy.preview(to);
  e.commit(copy.apply(to));
  const result=e.map.source;
  assert.deepEqual(result.objects.slice(-5),preview.rows);
  assert.deepEqual(result.objects.slice(0,-5),moved.objects);
  assert.equal(ids(result.objects).size,result.objects.length);
  for(const p of result.objects.slice(-5)){
    assert.ok(copy.ids.has(p.id) && !move.ids.has(p.id));
    assert.equal(e.map.field.height(p.x,p.z),-3);
  }
  assert.deepEqual(parseRegion(serializeRegion(result)).source.objects,result.objects);
  e.history(false);assert.deepEqual(e.map.source,moved);
  e.history(false);assert.deepEqual(e.map.source,map.source);
  e.history(true);e.history(true);assert.deepEqual(e.map.source,result);
});

test('M2.7.3e.2 | impedimentos parciais não alteram mapa, navegação ou histórico',()=>{
  const map=demo(),e=new Editor(map);
  const pair=map.source.objects.filter(p=>['Stone','Moss'].includes(p.asset) && p.decorative);
  const group=new PlacementGroup(map,ids(pair),false);
  const door=footprint(map.source.objects[0]!).access!;
  for(const [x,z] of [[30,20],[-1,-12],[14,12],[0,4],[door.x,door.z],[4,-3]] as const){
    const center={x:x+1.5,z};
    assert.ok(group.preview(center).reason,JSON.stringify(center));
    assert.throws(()=>e.commit(group.apply(center)));
    assert.equal(e.map,map);
    assert.equal(e.undoStack.length,0);
  }
});

test('M2.7.3e.2 | mover para posições antes ocupadas pelo grupo e preservar originais na cópia',()=>{
  const s=createRegion(32);
  s.objects=[0,2,4].map(x=>({id:'t'+x,x,z:4,asset:'lol0',scale:1,yaw:0}));
  const map=compileRegion(s);
  const move=new PlacementGroup(map,ids(s.objects),false);
  const copy=new PlacementGroup(map,ids(s.objects),true);
  const to={x:4,z:4};
  assert.deepEqual(move.apply(to).objects.map(o=>o.x),[2,4,6]);
  assert.throws(()=>copy.apply(to),/Conflito/);
  assert.deepEqual(s.objects.map(o=>o.x),[0,2,4]);
});

test('M2.7.3e.2 | dezenas e centenas em vários setores com uma compilação por confirmação',()=>{
  for(const count of [32,400]){
    const s=createRegion(128);
    s.objects=Array.from({length:count},(_,i)=>({id:'piece'+i,x:-54+i%20*2,z:-50+Math.floor(i/20)*2,
      asset:['Fern','Bench','lol0','Bucket'][i%4]!,yaw:i%4===1?.6:0,scale:.75}));
    const e=new Editor(compileRegion(s));
    const move=new PlacementGroup(e.map,ids(s.objects),false);
    const dest={x:30,z:-28};
    e.commit(move.apply(dest));
    const copy=new PlacementGroup(e.map,move.ids,true);
    e.commit(copy.apply({x:30,z:28}));
    assert.equal(e.undoStack.length,2);
    assert.equal(e.map.source.objects.length,count*2);
    assert.equal(ids(e.map.source.objects).size,count*2);
    e.history(false);
    assert.equal(e.map.source.objects.length,count);
  }
});
