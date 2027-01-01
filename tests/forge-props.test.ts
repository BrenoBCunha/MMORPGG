import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../src/forge/catalog.ts';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {footprint,placeObject,placementError} from '../src/forge/placement.ts';
import {Editor} from '../src/forge/edit.ts';

const demo=()=>parseRegion(readFileSync('public/regions/objetos-273e.json','utf8'));
const props=catalog.filter(m=>m.section==='prop' || m.section==='rock');

test('M2.7.3e.1 | todas as peças em três cotas, escala, orientação e colisão',()=>{
  const map=demo();
  assert.equal(map.source.size,64);
  assert.equal(props.length,17);
  for(const item of props){
    const obj=map.source.objects.find(o=>o.asset===item.id)!;
    assert.ok(!map.region.navigation.isWalkable(obj));
    const source=createRegion(64);
    for(const [scale,h] of [[.1,-3],[1,0],[5,6]] as const){
      const candidate={...obj,x:-13,z:0,scale,yaw:Math.PI/3};
      const empty=compileRegion({...source,levels:source.levels.map(row=>row.map(()=>h))});
      if(item.rotation==='fixed'){
        assert.ok(placementError(empty,candidate));
        candidate.yaw=0;
      }
      const next=compileRegion(placeObject(empty.source,candidate));
      assert.equal(next.field.height(candidate.x,candidate.z),h);
      if(item.section==='rock') assert.ok(next.region.data.objects.length>1);
      else assert.equal(next.region.data.objects[0]!.width,footprint(candidate).area.width);
      assert.ok(!next.region.navigation.isWalkable(candidate));
    }
  }
  assert.deepEqual(parseRegion(serializeRegion(map.source)).source.objects,map.source.objects);
});

test('M2.7.3e.1 | pedras de margem livres, variante sólida e histórico individual',()=>{
  const e=new Editor(demo());
  const stones=e.map.source.objects.filter(o=>o.decorative);
  assert.equal(stones.length,2);
  for(const o of stones){
    assert.ok(e.map.region.navigation.isWalkable(o));
    const solid={...o};delete solid.decorative;
    e.commit(placeObject(e.map.source,solid));
    assert.ok(!e.map.region.navigation.isWalkable(o));
    e.history(false);
    assert.ok(e.map.region.navigation.isWalkable(o));
  }
  assert.throws(()=>compileRegion(placeObject(e.map.source,{...stones[0]!,id:'fake',asset:'Well',x:22,z:22})),/decorativo/);
});
