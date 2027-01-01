import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Euler,Matrix4,Vector3} from 'three';
import {catalog} from '../src/forge/catalog.ts';
import {PlacementGroup} from '../src/forge/group.ts';
import {Editor} from '../src/forge/edit.ts';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {footprint,placementError,placeObject,type Placement} from '../src/forge/placement.ts';
import {rockPose} from '../src/forge/rock.ts';
import {commitTransform} from '../src/forge/transform.ts';

const base:Placement={asset:'Stone',id:'a',x:8,z:4,scale:1,yaw:.61,pitch:-.83,roll:1.3,offset:.12};
const demo=()=>parseRegion(readFileSync('public/regions/rochas-273e-r3.json','utf8'));

test('R3 | matrizes YXZ partilhadas, limites e escala das duas rochas',()=>{
  const rocks=catalog.filter(o=>o.section==='rock');
  assert.deepEqual(rocks.map(o=>o.id),['Stone','Moss']);
  for(const item of rocks){
    assert.equal(item.render,'3D');
    assert.equal(item.license,'CC0 1.0');
    const data=readFileSync('public/'+item.file);
    const meta=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
    assert.equal(meta.images.length,3);
    assert.ok(meta.images.every((i:{bufferView:number})=>Number.isInteger(i.bufferView)));
    for(const scale of [.1,1,5]){
      const p={...base,asset:item.id,scale};
      const pose=rockPose(p,3);
      const matrix=pose.matrix(new Matrix4());
      const h=item.xyz[1]!/2;
      const expected=new Matrix4().makeRotationFromEuler(new Euler(p.pitch,p.yaw,p.roll,'YXZ'))
        .scale(new Vector3(scale,scale,scale)).setPosition(p.x,3+p.offset!+(h-item.sink)*scale,p.z)
        .multiply(new Matrix4().makeTranslation(0,-h,0));
      assert.ok(matrix.elements.every((n,i)=>Math.abs(n-expected.elements[i]!)<1e-8));
      assert.ok(pose.balls().every(b=>b.r>0 && Math.abs(b.x-p.x)+b.r<=pose.area.width/2+.01 &&
        Math.abs(b.z-p.z)+b.r<=pose.area.depth/2+.01));
    }
  }
});

test('R3 | bordas e cantos recortam sólidos. O pivô permanece interno',()=>{
  const s=createRegion(32);
  for(const asset of ['Stone','Moss']) for(const x of [-15.98,0,15.98]) for(const z of [-15.98,0,15.98]){
    if(!x && !z) continue;
    const p={...base,x,z,asset,scale:5};
    const m=compileRegion(placeObject(s,p));
    for(const b of m.region.data.objects){
      assert.ok(Math.abs(b.x)+b.width/2<=16 && Math.abs(b.z)+b.depth/2<=16);
    }
    assert.throws(()=>compileRegion(placeObject(s,{...p,x:16.01})));
  }
  for(const asset of ['Bench','lol0','Casa_01','Stump']){
    for(const patch of [{x:15.99},{roll:1},{pitch:1},{offset:-1}]){
      assert.throws(()=>compileRegion(placeObject(s,{asset,x:8,z:4,id:'bad',scale:1,yaw:0,...patch})));
    }
  }
});

test('R3 | recorte vertical, sobreposição, mudança de cota, histórico e JSON',()=>{
  const s=createRegion(32);
  const p={...base,pitch:0,roll:0,yaw:0,offset:0,scale:2};
  const e=new Editor(compileRegion(placeObject(s,p)));
  assert.ok(!e.map.region.navigation.isWalkable(p));
  const before=e.map.region.data.objects;
  assert.ok(commitTransform(e,p,{pitch:1.22,roll:.42,yaw:.77,offset:.1}).committed);
  assert.notDeepEqual(e.map.region.data.objects,before);
  const rotated=e.map.source.objects[0]!;
  e.commit(placeObject(e.map.source,{...rotated,id:'b',asset:'Moss',offset:-.35}));
  const copy=new PlacementGroup(e.map,new Set(['a','b']),true);
  e.commit(copy.apply({x:-8,z:4}));
  const reopened=parseRegion(serializeRegion(e.map.source));
  assert.deepEqual(reopened.source.objects,e.map.source.objects);
  assert.deepEqual(reopened.region.data.objects,e.map.region.data.objects);
  e.history(false);assert.equal(e.map.source.objects.length,2);
  e.history(true);assert.equal(e.map.source.objects.length,4);
  for(const patch of [{offset:-5},{offset:5},{decorative:true as const}]){
    const m=compileRegion(placeObject(s,{...p,...patch}));
    assert.equal(m.region.data.objects.length,0);
    assert.ok(m.region.navigation.isWalkable(p));
  }
  for(const h of [-3,0,6]){
    const m=compileRegion({...s,objects:[p],levels:s.levels.map(row=>row.map(()=>h))});
    assert.ok(!m.region.navigation.isWalkable(p));
    assert.equal(m.region.data.objects.length,before.length);
  }
  for(const asset of ['Bench','lol0','Casa_01']){
    const other={asset,x:8,z:4,id:'bad',scale:1,yaw:0};
    for(const objects of [[p,other],[other,p]]) assert.throws(()=>compileRegion({...s,objects}),/Conflito/);
  }
});

test('R3 | escarpas liberadas somente para rochas, nascimento, rampas e acessos protegidos',()=>{
  const m=demo();
  assert.ok(m.region.navigation.route({x:0,z:7},{x:2,z:-23}));
  const empty=compileRegion({...m.source,objects:[]});
  const slope={...base,x:-8.1,z:4};
  assert.ok(empty.field.height(slope.x,slope.z)>0 && empty.field.height(slope.x,slope.z)<3);
  assert.equal(placementError(empty,slope),'');
  for(const asset of ['Bench','lol0','Casa_01']){
    assert.match(placementError(empty,{asset,x:slope.x,z:slope.z,id:'o',scale:1,yaw:0}),/escarpa/);
  }
  assert.match(placementError(empty,{...base,x:0,z:7}),/nascimento/);
  assert.match(placementError(empty,{...base,x:2,z:-18}),/rampa/);
  const house={id:'casa',asset:'Casa_01',x:14,z:16,scale:1,yaw:0};
  const door=footprint(house).access!;
  assert.match(placementError(compileRegion(placeObject(empty.source,house)),{...base,x:door.x,z:door.z}),/acesso/);
  for(const id of ['experimental','objetos-273e','bosque-273d']){
    const old=parseRegion(readFileSync('public/regions/'+id+'.json','utf8'));
    assert.deepEqual(parseRegion(serializeRegion(old.source)).source.objects,old.source.objects);
  }
});
