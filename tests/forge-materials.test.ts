import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Editor, Stroke } from '../src/forge/edit.ts';
import { compileRegion, createRegion, parseRegion, serializeRegion, sizes } from '../src/forge/region.ts';
import { levels, materialAt, palettes, rocks, surfacePixels } from '../src/forge/terrain.ts';
import { terraceGrid } from '../src/rendering/terrace-grid.js';

function divide(size:number,step:number) {
  const s=createRegion(size);
  s.spawns[0]={...s.spawns[0]!,x:-2,z:2};
  for(const row of s.levels) {
    row.fill(-6);
    row.fill(-6+step,row.length/2);
  }
  return s;
}

test('Pisos, segmentos contíguos e pista têm materiais independentes em JSON v1',()=>{
  const s=divide(32,3);
  s.ramps.push({x:0,z:2,axis:'x'});
  const ed=new Editor(compileRegion(s));
  const lane={x:1,z:2}, a={x:.3,z:-2}, b={x:-.2,z:-6};
  const before=surfacePixels(s);
  const brush=new Stroke(s);
  brush.color(lane,'ground','stone',1);
  brush.color(lane,'ramp','058',1);
  brush.previous=undefined;
  brush.color(a,'cliff','dry',1);
  brush.previous=undefined;
  brush.color(b,'cliff','027',1);
  ed.commit(brush.draft);
  const next=parseRegion(serializeRegion(ed.map.source));
  assert.equal(materialAt(next.source,'ramp',lane),'058');
  assert.equal(materialAt(next.source,'ground',lane),'stone');
  assert.equal(materialAt(next.source,'cliff',a),'dry');
  assert.equal(materialAt(next.source,'cliff',b),'027');
  assert.equal(materialAt(next.source,'cliff',{x:.1,z:-10}),s.cliff);
  const pixels=surfacePixels(next.source);
  const index=(x:number,z:number)=>((z+16)*32+x+16)*4;
  assert.equal(pixels[index(1,2)],2);
  assert.equal(pixels[index(1,2)+2],1+palettes.ramp.indexOf('058'));
  for(const x of [-1,0]) for(let z=-8;z<0;z++) {
    assert.equal(pixels[index(x,z)+1],rocks.indexOf(z<-4?'027':'dry'));
  }
  assert.deepEqual(next.field.blocks,ed.map.field.blocks);
  ed.history(false);
  assert.deepEqual(surfacePixels(ed.map.source),before);
  ed.history(true);
  assert.deepEqual(surfacePixels(ed.map.source),pixels);
});

test('Arraste, largura, relevo posterior e remoção de segmentos',()=>{
  const s=divide(32,12);
  const ed=new Editor(compileRegion(s));
  const brush=new Stroke(s);
  brush.color({x:0,z:-14},'cliff','c',1);
  brush.color({x:0,z:14},'cliff','c',1);
  brush.previous=undefined;
  brush.color({x:-10,z:-10},'ground','earth',3);
  ed.commit(brush.draft);
  assert.equal(ed.undoStack.length,1);
  assert.equal(ed.map.source.walls?.length,8);
  assert.deepEqual(ed.map.source.ground,s.ground);
  assert.equal(surfacePixels(ed.map.source).filter((id,i)=>i%4===0 && id===1).length,9);
  const point={x:0,z:6};
  for(const value of [18,-6]) {
    const edit=new Stroke(ed.map.source);
    edit.apply({x:2,z:6},'paint',1,value);
    ed.commit(edit.draft);
    assert.equal(materialAt(ed.map.source,'cliff',point),value===18?'c':undefined);
    assert.equal(materialAt(ed.map.source,'cliff',{x:0,z:10}),'c');
    assert.equal(materialAt(ed.map.source,'ground',{x:-10,z:-10}),'earth');
    parseRegion(serializeRegion(ed.map.source));
  }
  ed.history(false);
  assert.equal(materialAt(ed.map.source,'cliff',point),'c');
});

test('Cotas de −6 a 18, patamares isolados e rampas apenas entre cotas consecutivas',()=>{
  assert.deepEqual(levels,[-6,-3,0,3,6,9,12,15,18]);
  for(const side of sizes) {
    const s=divide(side,24);
    const {region,field}=parseRegion(serializeRegion(s));
    assert.equal(field.height(-2,2),-6);
    assert.equal(field.height(2,2),18);
    assert.ok(region.navigation.isWalkable({x:2,z:2}));
    assert.ok(!region.navigation.isWalkable({x:0,z:2}));
    assert.ok(region.navigation.move(region.spawn,{x:2,z:2}).x<0);
    assert.ok(region.navigation.route(region.spawn,{x:2,z:2})!.at(-1)!.x<0);
    assert.throws(()=>compileRegion({...s,ramps:[{x:0,z:2,axis:'x'}]}),/rampa/);
  }
  const s=divide(16,3);
  s.levels=s.levels.map(row=>row.map(h=>h+21));
  s.ramps=[{x:0,z:2,axis:'x',material:'stone'}];
  const {field,region}=compileRegion(s);
  assert.ok(field.slope(0,2)<35);
  assert.deepEqual(region.navigation.move({x:-3,z:2},{x:3,z:2}),{x:3,z:2});
  assert.equal(field.height(0,2),16.5);
});

test('Paredões de 6 a 24 m preservam interpolação, orientação e cobertura da malha',()=>{
  for(const h of [6,9,12,15,18,21,24]) {
    const s=divide(32,h);
    s.levels[0]![4]=-6;
    const {field}=compileRegion(s);
    const mesh=terraceGrid(field,16);
    const pos=mesh.getAttribute('position'),normal=mesh.getAttribute('normal');
    for(let i=0;i<pos.count;i++) {
      assert.ok(normal.getZ(i)>0);
      assert.equal(pos.getZ(i),field.height(pos.getX(i),-pos.getY(i)));
    }
    let twiceArea=0;
    const indices=mesh.index!.array;
    for(let k=0;k<indices.length;k+=3) {
      const a=indices[k]!,b=indices[k+1]!,c=indices[k+2]!;
      const det=(pos.getX(b)-pos.getX(a))*(pos.getY(c)-pos.getY(a))-
        (pos.getY(b)-pos.getY(a))*(pos.getX(c)-pos.getX(a));
      assert.ok(det>0);
      twiceArea+=det;
    }
    assert.equal(twiceArea,2*s.size**2);
    for(let z=-10;z<=10;z++) {
      assert.ok(Math.abs(field.height(0,z)-(-6+h/2))<.421);
      assert.equal(mesh.getAttribute('highWall').getX((16+z)*33+16),1);
      assert.equal(field.rampMask(0,z),0);
    }
    mesh.dispose();
  }
});

test('Vale legado continua em v1, materiais desconhecidos ou repetidos são rejeitados',()=>{
  const raw=readFileSync('public/regions/experimental.json','utf8');
  const {source}=parseRegion(raw);
  assert.deepEqual(JSON.parse(serializeRegion(source)),JSON.parse(raw));
  assert.deepEqual(rocks.slice(0,6),['a','c','027','058','dry','mud']);
  assert.deepEqual(rocks.slice(6),['gravel','pebbles','river-rocks']);
  assert.throws(()=>compileRegion({...source,ramps:[{...source.ramps[0],material:'moss'}]}));
  const wall={x:8,z:10,axis:'x',material:'c'};
  for(const walls of [[wall,wall],[{...wall,material:'moss'}],[{...wall,z:11}]])
    assert.throws(()=>compileRegion({...source,walls}));
});

test('Canto alto conserva o eixo lógico e a consulta concorda com a textura do renderizador',()=>{
  const s=divide(32,24);
  for(const row of s.levels.slice(0,4)) row.fill(6,0,4);
  s.walls=[{x:-2,z:0,axis:'z',material:'058'},{x:0,z:2,axis:'x',material:'mud'}];
  const {walls}=compileRegion(s);
  const bytes=surfacePixels(s);
  for(let x=-16;x<16;x++) for(let z=-16;z<16;z++) {
    const k=((z+16)*32+x+16)*4;
    const id=materialAt(s,'cliff',{x:x+.5,z:z+.5},walls);
    assert.equal(rocks[bytes[k+1]!],id??s.cliff);
    if(x===-2 && z===0) assert.equal(bytes[k+3],2);
    if(x===-1 && z===0) assert.equal(bytes[k+3],1);
  }
});
