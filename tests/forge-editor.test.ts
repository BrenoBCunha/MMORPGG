import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Editor, Stroke, cell, snapRamp, rampAt, withRamp } from '../src/forge/edit.ts';
import { createRegion, compileRegion, parseRegion, serializeRegion, sizes } from '../src/forge/region.ts';
import { GameSession } from '../src/simulation/game-session.ts';
import { terraceGrid } from '../src/rendering/terrace-grid.js';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';

test('Criação, pincel, rampa, exportação e partida nas seis dimensões', () => {
  for (const size of sizes) {
    const s=createRegion(size);
    assert.ok(s.levels.flat().every(h=>h===0));
    assert.ok(s.ground.flat().every(m=>m==='grass'));
    assert.equal(s.vegetation.length+s.objects.length,0);
    const edge=size/2;
    s.spawns[0]={...s.spawns[0]!,x:2,z:-edge+6};
    const ed=new Editor(compileRegion(s));
    const row=new Stroke(s);
    row.apply({x:-edge+2,z:-edge+2},'raise',1,0);
    row.apply({x:edge-2,z:-edge+2},'raise',1,0);
    row.apply({x:-edge+2,z:-edge+2},'raise',1,0);
    ed.commit(row.draft);
    assert.equal(ed.undoStack.length,1);
    assert.ok(ed.map.source.levels[0]!.every(h=>h===3));
    assert.ok(s.levels[0]!.every(h=>h===0));
    const ramp=snapRamp({x:1.53,z:-edge+4.2},'z');
    ed.commit(withRamp(ed.map.source,ramp,false));
    const saved=serializeRegion(ed.map.source);
    const { region,field }=parseRegion(saved);
    const player=new GameSession(region);
    const goal={x:2,z:-edge+1};
    assert.ok(player.moveTo(goal));
    for(let i=0;i<60;i++) player.step({x:0,z:0});
    assert.equal(player.snapshot().z,goal.z);
    assert.equal(field.height(2,goal.z),3);
    assert.equal(ed.undoStack.length,2);
    assert.equal(serializeRegion(ed.map.source),saved);
    ed.commit(withRamp(ed.map.source,rampAt(ed.map.source,ramp)!,true));
    assert.equal(ed.map.source.ramps.length,0);
    assert.ok(!ed.map.region.navigation.isWalkable(ramp));
    ed.history(false);
    assert.equal(serializeRegion(ed.map.source),saved);
  }
});

test('Largura, limites, refazer, ramificação e estado salvo',()=>{
  const s=createRegion(32);
  const ed=new Editor(compileRegion(s));
  const wide=new Stroke(s);
  assert.equal(wide.apply(cell({x:-15.1,z:-15.5}),'lower',3,0).length,4);
  ed.commit(wide.draft);
  assert.ok(ed.dirty);
  ed.history(false);
  assert.ok(!ed.dirty);
  ed.history(true);
  ed.saved=ed.map.source;
  assert.equal(ed.map.source.levels.flat().filter(h=>h===-3).length,4);
  const invalid=new Stroke(ed.map.source);
  invalid.apply({x:-14,z:-14},'paint',1,-9);
  assert.throws(()=>ed.commit(invalid.draft),/Altitude/);
  assert.equal(ed.map.source,ed.saved);
  ed.history(false);
  const paint=new Stroke(ed.map.source);
  paint.apply({x:14,z:14},'paint',1,3);
  ed.commit(paint.draft);
  assert.equal(ed.redoStack.length,0);
  assert.equal(ed.map.source.levels.at(-1)!.at(-1),3);
  assert.ok(ed.dirty);
});

test('Rampa X, cotas incompatíveis e sobreposições mantêm mapa e histórico intactos',()=>{
  const s=createRegion(16);
  s.spawns[0]={...s.spawns[0]!,x:5.35,z:2};
  const ed=new Editor(compileRegion(s));
  const p={x:-.22,z:1.8};
  const ramp=snapRamp(p,'x');
  assert.equal(ramp.x,0);
  assert.equal(ramp.z,2);
  const brush=new Stroke(s);
  brush.apply({x:-2,z:2},'paint',1,3);
  // Uma única célula elevada não deixa patamar livre após a rampa.
  assert.throws(()=>compileRegion(withRamp(brush.draft,ramp,false)),/Acesso/);
  brush.apply({x:-6,z:2},'paint',1,3);
  ed.commit(brush.draft);
  ed.commit(withRamp(ed.map.source,ramp,false));
  const good=ed.map.source;
  const bad=new Stroke(good);
  bad.apply({x:-2,z:2},'lower',1,0);
  assert.throws(()=>ed.commit(bad.draft),/rampa/i);
  assert.throws(()=>ed.commit(withRamp(good,ramp,false)),/rampa/i);
  assert.throws(()=>ed.commit({...good,spawns:[{...s.spawns[0]!,x:8}]}),/bloqueado/);
  const jump=new Stroke(good);
  jump.apply({x:2,z:-2},'paint',1,21);
  assert.throws(()=>ed.commit(jump.draft),/Altitude/);
  assert.equal(ed.map.source,good);
  assert.equal(ed.undoStack.length,2);
});

test('Vale preserva catálogo e semente, sem serializar histórico, malha ou sessão',()=>{
  const ed=new Editor(parseRegion(readFileSync('public/regions/experimental.json','utf8')));
  const stroke=new Stroke(ed.map.source);
  stroke.apply({x:14,z:14},'raise',1,0);
  ed.commit(stroke.draft);
  const text=serializeRegion(ed.map.source);
  const augmented={...ed.map.source,cache:{image:'data:image/png'}};
  assert.equal(serializeRegion(augmented),text);
  assert.ok(!/data:image|geometry|undoStack|navigation/.test(text));
  assert.deepEqual(parseRegion(text).placements,ed.map.placements);
  assert.throws(()=>parseRegion(text.slice(1)));
  assert.throws(()=>parseRegion(JSON.stringify({...ed.map.source,version:0})));
  assert.equal(ed.undoStack.length,1);
  ed.history(false);
  assert.equal(ed.map.source,ed.saved);
});

test('Raycasting sobre a rampa e o patamar segue a malha e a cota da sessão',()=>{
  const {field,source}=parseRegion(readFileSync('public/regions/experimental.json','utf8'));
  const mesh=new Mesh(terraceGrid(field,source.size/2),new MeshBasicMaterial());
  mesh.rotation.x=-Math.PI/2;
  mesh.updateMatrixWorld();
  for(const x of [-12,-8.6,0,7.2,12]) {
    const point=new Vector3(x,field.height(x,2.2),2.2);
    for(const offset of [new Vector3(0,1,0),new Vector3(1,1,1)]) {
      const hit=new Raycaster(point.clone().addScaledVector(offset,60),offset.normalize().negate())
        .intersectObject(mesh)[0]?.point;
      assert.ok(hit && hit.distanceTo(point)<1e-5);
    }
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});
