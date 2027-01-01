import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {Editor,Stroke,withRamp} from '../src/forge/edit.ts';
import {wallsOf,snapDiagonal,wallAt,materialAt,surfacePixels,maskSize,rampAt} from '../src/forge/terrain.ts';
import {onLane,rampPoint,spanAt,run,maxSlope} from '../src/forge/ramp.ts';
import {terraceGrid} from '../src/rendering/terrace-grid.js';

function demo(){
  return parseRegion(readFileSync(new URL('../public/regions/rampas-r33.json',import.meta.url),'utf8'));
}
function slope(){
  const s=createRegion(32);
  s.levels=s.levels.map((row,j)=>row.map((_,i)=>i>=j?3:0));
  s.spawns[0]={...s.spawns[0]!,x:10,z:-12};
  const r=snapDiagonal(wallsOf(s),{x:-1,z:1})!;
  return {s,r};
}

test('R3.3 | quatro sentidos, cotas negativas, largura adaptativa e travessia nos dois sentidos',()=>{
  const {source,field,region,tapers,walls}=demo();
  const diagonals=tapers.filter(t=>t.anchor.downZ);
  assert.equal(new Set(diagonals.map(t=>[t.anchor.down,t.anchor.downZ].join())).size,4);
  assert.ok(diagonals.some(t=>t.to===-3));
  assert.ok(diagonals.some(t=>t.left+t.right>0));
  assert.equal(walls.joins.length,1);
  const original=compileRegion({...source,ramps:[]});
  for(const t of diagonals){
    const r=t.anchor;
    const a=rampPoint(r,0,0),b=rampPoint(r,run,0);
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-5)<1e-6);
    const top=rampPoint(r,-1,0),foot=rampPoint(r,6,0);
    assert.equal(field.height(top.x,top.z),original.field.height(top.x,top.z));
    for(const [p,q] of [[top,foot],[foot,top]] as const){
      const end=region.navigation.move(p,q);
      assert.ok(Math.hypot(end.x-q.x,end.z-q.z)<1e-6);
    }
    for(let d=.05;d<5;d+=.2){
      const {min,max}=spanAt(t,d);
      for(let u=min+.02;u<max;u+=.15){
        const p=rampPoint(r,d,u);
        assert.ok(Math.abs(field.height(p.x,p.z)-t.from+.6*d)<1e-5);
        assert.ok(field.slope(p.x,p.z)<=maxSlope);
        assert.equal(rampAt(source,p,original.walls),r);
      }
    }
  }
});

test('R3.3 | malha sem inversão, altura, máscara e inclinação de cada face',()=>{
  const {source,field,tapers}=demo();
  const mesh=terraceGrid(field,source.size/2),p=mesh.getAttribute('position'),mask=mesh.getAttribute('rampMask');
  const indices=mesh.index!.array;
  let area=0,count=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]!,b=indices[i+1]!,c=indices[i+2]!;
    const dx=p.getX(b)-p.getX(a),dz=p.getY(b)-p.getY(a),ex=p.getX(c)-p.getX(a),ez=p.getY(c)-p.getY(a);
    const det=dx*ez-ex*dz;
    assert.ok(det>0);
    area+=det/2;
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=-(p.getY(a)+p.getY(b)+p.getY(c))/3;
    assert.ok(Math.abs(field.height(x,z)-(p.getZ(a)+p.getZ(b)+p.getZ(c))/3)<1e-5);
    if(!tapers.some(t=>t.anchor.downZ && onLane(t.anchor,t,x,z))) continue;
    count++;
    assert.equal(mask.getX(a)+mask.getX(b)+mask.getX(c),3);
    const dy=p.getZ(b)-p.getZ(a),ey=p.getZ(c)-p.getZ(a);
    assert.ok(Math.atan(Math.hypot(dy*ez-ey*dz,dx*ey-ex*dy)/det)*180/Math.PI<=maxSlope);
  }
  assert.ok(count>100);
  assert.ok(Math.abs(area-source.size**2)<1e-5);
  mesh.dispose();
});

test('R3.3 | pincéis, escarpa preservada, remoção, histórico e reabertura',()=>{
  const {s,r}=slope(),e=new Editor(compileRegion(s));
  e.commit(withRamp(s,r,false));
  const center=rampPoint(r,2.5,0);
  const brush=new Stroke(e.map.source);
  assert.ok(brush.color(center,'ramp','stone',16));
  for(let d=.1;d<5;d+=.25) for(let u=-1.9;u<2;u+=.2)
    assert.equal(materialAt(brush.draft,'ramp',rampPoint(r,d,u),undefined,e.map.base),'stone');
  assert.ok(brush.color(center,'ramp','grass',2,'circle'));
  e.commit(brush.draft);
  const m=parseRegion(serializeRegion(e.map.source));
  assert.equal(materialAt(m.source,'ramp',center),'grass');
  const pixels=surfacePixels(m.source),w=maskSize(m.source);
  assert.equal(pixels[4*(Math.floor((center.z+16)*4)*w+Math.floor((center.x+16)*4))+2],1);
  assert.ok(!m.region.navigation.isWalkable({x:5,z:7}));
  e.commit(withRamp(e.map.source,rampAt(e.map.source,center)!,true));
  assert.equal(e.map.source.ramps.length,0);
  e.history(false);
  assert.equal(serializeRegion(e.map.source),serializeRegion(m.source));
  e.history(true);
  assert.deepEqual(e.map.field.blocks,compileRegion(s).field.blocks);
});

test('R3.3 | nascimento, alteração de relevo, conflito ortogonal e modo A preservam o mapa válido',()=>{
  const {s,r}=slope();
  s.spawns[0]={...s.spawns[0]!,x:-4.25,z:.75};
  const editor=new Editor(compileRegion(s));
  assert.throws(()=>editor.commit(withRamp(s,r,false)),/nascimento/);
  assert.equal(editor.map.source,s);
  const valid=slope().s;
  const m=withRamp(valid,r,false);
  const e=new Editor(compileRegion(m));
  assert.throws(()=>e.commit({...m,contours:'square'}),/contorno B/);
  assert.throws(()=>e.commit(withRamp(m,{axis:'x',x:0,z:2,down:-1},false)),/Conflito|incompatível/);
  const stroke=new Stroke(m);
  stroke.apply({x:-2,z:2},'raise',1,3);
  assert.throws(()=>e.commit(stroke.draft));
  assert.equal(e.map.source,m);
  assert.equal(e.undoStack.length,0);
});

test('R3.3 | sequências pequenas, grandes e estreitas respeitam a largura disponível',()=>{
  for(const n of [2,3]){
    const s=createRegion(64);
    s.spawns[0]={...s.spawns[0]!,x:24,z:24};
    s.levels=s.levels.map((row,j)=>row.map((_,i)=>Math.abs(i-7.5)+Math.abs(j-7.5)<=n?-3:-6));
    const cuts=wallsOf(s).lips;
    let accepted=0,rejected=0;
    for(const {x,z,axis,down,downZ} of cuts){
      try{
        const m=compileRegion({...s,ramps:[{x,z,axis,down,downZ}]});
        assert.equal(m.field.height(x,z),-3);
        accepted++;
      }catch(error){
        assert.match(String(error),/Largura/);
        rejected++;
      }
    }
    assert.ok(accepted>0 && rejected>0);
  }
});

test('R3.3 | ombros pintáveis sem picos e prévia idêntica ao resultado',()=>{
  const {source,field,walls,tapers}=demo();
  const ink=new Stroke(source);
  for(const t of tapers.filter(t=>t.anchor.downZ)){
    for(let d=.1;d<5;d+=.2){
      const {min,max}=spanAt(t,d);
      for(const u of [min-.15,max+.15]){
        const p=rampPoint(t.anchor,d,u);
        const h=field.height(p.x,p.z);
        assert.ok(h>=t.to-1e-5 && h<=t.from+1e-5);
        if(field.slope(p.x,p.z)<.01) continue;
        assert.ok(wallAt(walls,p));
        ink.previous=undefined;
        ink.color(p,'cliff','earth',1);
        assert.equal(materialAt(ink.draft,'cliff',p,walls),'earth');
      }
    }
  }
  const {s,r}=slope();
  s.transitions={softness:90,irregularity:75};
  const editor=new Editor(compileRegion(s));
  const next=withRamp(s,r,false);
  const preview=editor.prepare(next);
  assert.equal(editor.undoStack.length,0);
  editor.commit(next);
  assert.deepEqual(preview.field.blocks,editor.map.field.blocks);
  assert.deepEqual(preview.walls.splits,editor.map.walls.splits);
  assert.deepEqual(parseRegion(serializeRegion(next)).source.transitions,s.transitions);
});
