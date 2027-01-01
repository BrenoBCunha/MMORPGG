import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {Editor,Stroke,withRamp} from '../src/forge/edit.ts';
import {materialAt,rampAt,surfacePixels,wallAt} from '../src/forge/terrain.ts';
import {terraceGrid} from '../src/rendering/terrace-grid.js';

function corner(sx:1|-1,sz:1|-1,inner:boolean,contours:'square'|'diagonal'){
  const s=createRegion(32);
  s.contours=contours;
  s.spawns[0]={...s.spawns[0]!,x:-12,z:-12};
  const i=sx>0?3:4,j=sz>0?3:4;
  s.levels[j]![i]=3;
  if(inner) s.levels[j+sz]![i]=s.levels[j]![i+sx]=3;
  const sign=inner?2:-2;
  s.ramps=[{axis:'x',x:0,z:sign*sz,down:sx,material:'stone'},
    {axis:'z',x:sign*sx,z:0,down:sz}];
  return s;
}

test('Curvas internas e externas nos dois contornos, refletidas e sem dependencia da ordem',()=>{
  for(const sx of [-1,1] as const) for(const sz of [-1,1] as const)
  for(const inner of [false,true]) for(const contour of ['square','diagonal'] as const){
    const s=corner(sx,sz,inner,contour);
    const m=compileRegion(s),nav=m.region.navigation;
    const other=compileRegion({...s,ramps:[...s.ramps].reverse()});
    assert.deepEqual(m.field.blocks,other.field.blocks);
    assert.deepEqual(m.walls.splits,other.walls.splits);
    assert.deepEqual(surfacePixels(s),surfacePixels(other.source));
    const point=(x:number,z:number)=>({x:sx*x,z:sz*z});
    for(let i=0;i<5;i++) for(let k=0;k<5;k++){
      const p=point(i+.5,k+.5);
      assert.ok(m.field.maxSlope(Math.floor(p.x),Math.floor(p.z))<=35);
      assert.equal(m.field.height(p.x,p.z),other.field.height(p.x,p.z));
      assert.ok(nav.isWalkable(p));
      assert.ok(rampAt(s,p));
      assert.equal(wallAt(m.walls,p),undefined);
    }
    const a=point(2,inner?1:-1),b=point(inner?1:-1,2);
    assert.deepEqual(nav.move(a,b),b);
    assert.deepEqual(nav.move(b,a),a);
    const c=point(1,1),d=point(6,6);
    assert.deepEqual(nav.move(c,d),d);
    assert.deepEqual(nav.move(d,c),c);
    assert.ok(m.field.blocks.length);
    const mesh=terraceGrid(m.field,16),pos=mesh.getAttribute('position');
    for(let i=0;i<pos.count;i++) assert.equal(pos.getZ(i),m.field.height(pos.getX(i),-pos.getY(i)));
    mesh.dispose();
  }
});

test('Patamar 8x8 com oito pistas, quatro curvas e acesso por todos os lados',()=>{
  const s=createRegion(32);
  s.levels[3]![3]=s.levels[3]![4]=s.levels[4]![3]=s.levels[4]![4]=3;
  const editor=new Editor(compileRegion(s));
  for(const down of [-1,1] as const) for(const u of [-2,2]) for(const axis of ['x','z'] as const){
    editor.commit(withRamp(editor.map.source,{axis,down,x:axis==='x'?4*down:u,z:axis==='z'?4*down:u},false));
  }
  const m=parseRegion(serializeRegion(editor.map.source));
  assert.equal(m.walls.joins.length,4);
  assert.equal(m.field.blocks.length,0);
  for(let z=-4;z<=4;z++) for(let x=-4;x<=4;x++) assert.equal(m.field.height(x,z),3);
  for(const d of [-1,1]) for(const p of [{x:d*11,z:0},{x:0,z:d*11}]){
    assert.deepEqual(m.region.navigation.move({x:0,z:0},p),p);
  }
});

test('Pintura independente do solo, historico, remocao e leitura v1',()=>{
  for(const inner of [false,true]){
    const s=corner(1,1,inner,'diagonal');
    const editor=new Editor(compileRegion(s));
    const p={x:4.5,z:4.5};
    const stroke=new Stroke(s);
    if(inner){
      stroke.color({x:5.5,z:4.5},'ramp','grass',1);
      assert.equal(materialAt(stroke.draft,'ramp',{x:5.5,z:4.5}),'grass');
      assert.equal(editor.map.field.rampMask(6,5),1);
      stroke.previous=undefined;
    }
    assert.ok(stroke.color(p,'ramp','stone',1));
    assert.ok(stroke.color(p,'ramp','grass',1,'circle'));
    editor.commit(stroke.draft);
    const m=parseRegion(serializeRegion(editor.map.source));
    assert.equal(materialAt(m.source,'ramp',p),'grass');
    assert.equal(materialAt(m.source,'ground',p),materialAt(s,'ground',p));
    assert.equal(surfacePixels(m.source)[4*(82*128+82)+2],1);
    editor.commit(withRamp(editor.map.source,editor.map.source.ramps[0]!,true));
    assert.equal(editor.map.source.joins,undefined);
    assert.equal(rampAt(editor.map.source,p),undefined);
    editor.history(false);
    assert.equal(materialAt(editor.map.source,'ramp',p),'grass');
    editor.history(true);
    assert.equal(editor.map.walls.joins.length,0);
  }
});

test('Altitude recomposta sem selecao diagonal residual e rejeicao atomica de pista invalida',()=>{
  const s=corner(1,1,false,'diagonal');
  s.ramps.pop();
  const e=new Editor(compileRegion(s));
  const stroke=new Stroke(s);
  stroke.apply({x:2,z:-6},'raise',1,3);
  e.commit(stroke.draft);
  assert.equal(e.map.field.maxSlope(-1,-3),0);
  assert.equal(wallAt(e.map.walls,{x:-.5,z:-2.5}),undefined);
  const before=e.map;
  const invalid=new Stroke(before.source);
  invalid.apply({x:-2,z:-2},'lower',1,0);
  assert.throws(()=>e.commit(invalid.draft));
  assert.equal(e.map,before);
  e.history(false);
  assert.deepEqual(e.map.field.blocks,compileRegion(s).field.blocks);
});
