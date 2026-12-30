import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brushMeters, Editor, paintBox, Stroke, withRamp } from '../src/forge/edit.ts';
import { compileRegion, createRegion, parseRegion, serializeRegion, sizes } from '../src/forge/region.ts';
import { materialAt, palettes, rampAt, surfacePixels } from '../src/forge/terrain.ts';

const readVale=()=>parseRegion(readFileSync('public/regions/experimental.json','utf8'));
const zero={x:0,z:0};
const point=(x:number,z:number)=>({x:x+.5,z:z+.5});

test('A pintura de 1 m distingue três materiais na mesma célula de 4 m nas seis dimensões',()=>{
  for(const size of sizes) {
    const s=createRegion(size);
    const ed=new Editor(compileRegion(s));
    const a=new Stroke(s);
    a.color(point(-4,-4),'ground','earth',1);
    ed.commit(a.draft);
    const b=new Stroke(ed.map.source);
    b.color(point(-3,-4),'ground','stone',1);
    ed.commit(b.draft);
    assert.equal(ed.map.source.levels,s.levels);
    assert.deepEqual(ed.map.source.ground,s.ground);
    const file=serializeRegion(ed.map.source);
    const reopened=parseRegion(file);
    assert.equal(file,serializeRegion(reopened.source));
    assert.equal(materialAt(reopened.source,'ground',point(-4,-4)),'earth');
    assert.equal(materialAt(reopened.source,'ground',point(-3,-4)),'stone');
    assert.equal(materialAt(reopened.source,'ground',point(-2,-4)),'grass');
    assert.equal(materialAt(reopened.source,'ground',point(-4,-3)),'grass');
    assert.deepEqual(surfacePixels(ed.map.source),surfacePixels(reopened.source));
    assert.equal(surfacePixels(reopened.source).filter((v,k)=>k%4===0 && v!==0).length,2);
  }
});

test('A marca visual e a área pintada coincidem nos seis lados, inclusive pares e bordas',()=>{
  assert.deepEqual(brushMeters,[1,2,3,4,8,16]);
  for(const d of brushMeters) for(const p of [zero,{x:-2.75,z:3.75},{x:-16,z:15.9}]) {
    const stroke=new Stroke(createRegion(32));
    stroke.color(p,'ground','earth',d);
    const b=paintBox(p,d);
    assert.equal(b.width,d);
    assert.equal(b.depth,d);
    assert.ok(Number.isInteger(b.x-d/2) && Number.isInteger(b.z-d/2));
    let count=0;
    for(let j=-16;j<16;j++) for(let i=-16;i<16;i++) {
      const q=point(i,j);
      const hit=Math.abs(q.x-b.x)<d/2 && Math.abs(q.z-b.z)<d/2;
      assert.equal(materialAt(stroke.draft,'ground',q),hit?'earth':'grass');
      if(hit) count++;
    }
    if(p===zero) assert.equal(count,d*d);
  }
});

test('Arraste rápido e diagonal é contínuo e reversível com um único passo de histórico',()=>{
  const ed=new Editor(compileRegion(createRegion(32)));
  const a=point(-15,-12),b=point(14,10);
  function line(start:typeof a,end:typeof a) {
    const stroke=new Stroke(ed.map.source);
    stroke.color(start,'ground','stone',1);
    stroke.color(end,'ground','stone',1);
    return stroke.draft;
  }
  const painted=line(a,b);
  assert.equal(serializeRegion(painted),serializeRegion(line(b,a)));
  const cursor={...a};
  let n=0;
  while(cursor.x!==b.x || cursor.z!==b.z) {
    assert.equal(materialAt(painted,'ground',cursor),'stone');
    if(materialAt(painted,'ground',{...cursor,x:cursor.x+1})==='stone') cursor.x++;
    else cursor.z++;
    assert.ok(++n<=51);
  }
  assert.equal(materialAt(painted,'ground',b),'stone');
  ed.commit(painted);
  assert.equal(ed.undoStack.length,1);
  ed.history(false);
  assert.equal(ed.map.source.groundPaint,undefined);
  ed.history(true);
  assert.deepEqual(ed.map.source,painted);
});

test('A pista métrica respeita o retângulo X e Z, a camada inferior e o material herdado',()=>{
  for(const axis of ['x','z'] as const) {
    const s=createRegion(16);
    const x=axis==='x'?0:2,z=axis==='x'?2:0;
    s.levels=s.levels.map((row,j)=>row.map((_,i)=>(axis==='x'?i:j)<2?0:3));
    s.ramps=[{x,z,axis,material:'mud'}];
    s.spawns[0]={...s.spawns[0]!,x:-4,z:-4};
    const ed=new Editor(compileRegion(s));
    const p=point(x,z);
    const prev=surfacePixels(s);
    const brush=new Stroke(s);
    brush.color(p,'ramp','027',1);
    ed.commit(brush.draft);
    const loaded=parseRegion(serializeRegion(ed.map.source));
    const pixels=surfacePixels(loaded.source);
    assert.equal(pixels.filter((v,k)=>v!==prev[k]).length,1);
    assert.equal(pixels.filter((v,k)=>k%4===2 && v===1+palettes.ramp.indexOf('mud')).length,23);
    assert.equal(materialAt(loaded.source,'ramp',p),'027');
    assert.equal(materialAt(loaded.source,'ramp',point(x-1,z)),'mud');
    assert.equal(materialAt(loaded.source,'ground',p),'grass');
    const big=new Stroke(loaded.source);
    big.color(p,'ramp','stone',16);
    assert.equal(surfacePixels(big.draft).filter((v,k)=>k%4===2 && v===3).length,24);
    assert.equal(materialAt(big.draft,'ramp',point(-6,-6)),undefined);
    ed.commit(withRamp(loaded.source,rampAt(loaded.source,p)!,true));
    assert.equal(materialAt(ed.map.source,'ramp',p),undefined);
    ed.history(false);
    assert.deepEqual(surfacePixels(ed.map.source),pixels);
    ed.history(false);
    assert.deepEqual(surfacePixels(ed.map.source),prev);
  }
});

test('Vale v1 preserva as camadas junto à escarpa, na pista e após repintura',()=>{
  const {source}=readVale();
  const cliff={x:7.75,z:-2},lane=point(8,2);
  const walls=new Stroke(source);
  walls.color(cliff,'cliff','058',1);
  const ramps=new Stroke(walls.draft);
  ramps.color(lane,'ramp','c',1);
  const prior=surfacePixels(ramps.draft);
  const paint=new Stroke(ramps.draft);
  paint.color(lane,'ground','stone',16);
  const after=surfacePixels(paint.draft);
  assert.ok(after.some((v,k)=>v!==prior[k]));
  assert.ok(after.every((v,k)=>k%4===0 || v===prior[k]));
  assert.equal(materialAt(paint.draft,'cliff',cliff),'058');
  assert.equal(materialAt(paint.draft,'ramp',lane),'c');
  const undoColor=new Stroke(ramps.draft);
  undoColor.color(lane,'ramp','earth',1);
  assert.deepEqual(undoColor.draft,walls.draft);
  const repaint=new Stroke(source);
  repaint.color(point(0,2),'ground','stone',1);
  repaint.color(point(0,2),'ground','earth',1);
  assert.equal(serializeRegion(repaint.draft),serializeRegion(source));
});

test('Contrato v1 mantém a ordem dos códigos, valida limites e reproduz o mapa antigo',()=>{
  assert.deepEqual(palettes.ramp.slice(0,9),['grass','earth','stone','a','c','027','058','dry','mud']);
  const {source:s}=readVale();
  const pixels=surfacePixels(s);
  for(let j=0;j<s.size;j++) for(let i=0;i<s.size;i++) {
    const k=(j*s.size+i)*4;
    const p=point(i-s.size/2,j-s.size/2);
    const ramp=s.ramps.find(r=>Math.abs(r.x-p.x)<3 && Math.abs(r.z-p.z)<2);
    assert.equal(pixels[k],palettes.ground.indexOf(s.ground[j>>2]![i>>2]!));
    assert.equal(pixels[k+2],ramp?1+palettes.ramp.indexOf(ramp.material??'earth'):0);
  }
  for(const row of ['c','0'.repeat(33),'!','\n',null,{}])
    assert.throws(()=>compileRegion({...s,groundPaint:Array(32).fill(row)}),/solo/);
  assert.throws(()=>compileRegion({...s,groundPaint:['1']}),/solo/);
  for(const paint of ['c','0'.repeat(25),'x',null,[]])
    assert.throws(()=>compileRegion({...s,ramps:[{...s.ramps[0],paint}]}),/rampa/);
});
