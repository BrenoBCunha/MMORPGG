import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegion,compileRegion,serializeRegion,parseRegion,sizes } from '../src/forge/region.ts';
import { anchorRamp,rampBox,rampBounds } from '../src/forge/ramp.ts';
import { Editor,Stroke,withRamp } from '../src/forge/edit.ts';
import { rampAt,materialAt,surfacePixels } from '../src/forge/terrain.ts';
import { textureId } from '../src/forge/custom.ts';
import { terraceGrid } from '../src/rendering/terrace-grid.js';

function platform(size:number,n:number,axis:'x'|'z',down:1|-1,low=0){
  const s=createRegion(size);
  const point=(along:number,across:number)=>axis==='x'?{x:along*down,z:across}:{z:along*down,x:across};
  s.spawns[0]={...s.spawns[0]!,...point(-2,2)};
  s.levels=s.levels.map((row,j)=>row.map((_,i)=>{
    const x=4*i+2-size/2,z=4*j+2-size/2;
    const along=(axis==='x'?x:z)*down;
    return along<0 && along>=-8 && Math.abs(axis==='x'?z:x)<2*n?low+3:low;
  }));
  for(let k=0;k<n;k++) s.ramps.push(anchorRamp(s,{...point(0,4*k-2*n+2),axis}));
  return {s,point};
}

test('Patamar 2 × 2, quatro sentidos, dois contornos e até oito pistas paralelas',()=>{
  for(const axis of ['x','z'] as const) for(const down of [-1,1] as const)
  for(const n of [2,4,8]) for(const contours of ['square','diagonal'] as const){
    const {s,point}=platform(64,n,axis,down,-6);
    s.contours=contours;
    const {field,region:{navigation:nav},walls}=compileRegion(s);
    for(const r of s.ramps){
      assert.equal(r.down,down);
      const {left,top,width,depth}=rampBounds(r);
      assert.equal(width*depth,20);
      for(let j=top;j<top+depth;j++) for(let i=left;i<left+width;i++){
        assert.ok(Math.abs(field.maxSlope(i,j)-Math.atan(.6)*180/Math.PI)<.001);
        assert.equal(field.rampMask(i,j),1);
        assert.ok(nav.isWalkable({x:i+.5,z:j+.5}));
      }
    }
    for(let k=1;k<n;k++){
      const cross=4*k-2*n;
      for(let d=-2;d<=6;d+=.25){
        const p=point(d,cross);
        assert.ok(Math.abs(field.height(p.x,p.z)-(-3-.6*Math.max(0,Math.min(5,d))))<1e-5);
      }
      const a=point(-2,cross),b=point(6,cross);
      assert.deepEqual(nav.move(a,b),b);
      assert.deepEqual(nav.move(b,a),a);
      assert.ok(![...walls.values()].some(w=>w.axis!==axis &&
        (axis==='x'?w.z:w.x)===cross && Math.abs(w[axis])<6));
    }
    const first=point(2.5,2-2*n),last=point(2.5,2*n-2);
    assert.deepEqual(nav.move(first,last),last);
    assert.deepEqual(nav.move(last,first),first);
    const reverse=compileRegion({...s,ramps:[...s.ramps].reverse()});
    assert.deepEqual(field.blocks,reverse.field.blocks);
    const mesh=terraceGrid(field,32);
    const pos=mesh.getAttribute('position');
    for(let i=0;i<pos.count;i++)
      assert.equal(pos.getZ(i),field.height(pos.getX(i),-pos.getY(i)));
    mesh.dispose();
  }
});

test('O editor acrescenta oito pistas em ordem alternada e rejeita conflitos sem alterar o histórico',()=>{
  const {s}=platform(64,8,'z',1);
  const editor=new Editor(compileRegion({...s,ramps:[]}));
  for(const i of [0,7,2,4,6,5,3,1]){
    editor.commit(withRamp(editor.map.source,s.ramps[i]!,false));
  }
  const before=serializeRegion(editor.map.source);
  const duplicate=s.ramps[3]!;
  assert.throws(()=>editor.commit(withRamp(editor.map.source,duplicate,false)),/Conflito/);
  assert.equal(editor.undoStack.length,8);
  assert.equal(serializeRegion(editor.map.source),before);
  assert.equal(editor.map.source.ramps.length,8);
});

test('Remoção intermediária repõe a parede e o histórico recupera pintura métrica, livre e personalizada',async()=>{
  const {s}=platform(32,4,'x',1);
  const rgb=btoa('rgb'.repeat(65536)),id=await textureId(rgb);
  s.custom=[{id,rgb,name:'Argila',group:'Terra',origin:'local',license:'teste'}];
  s.scales=[{id,scale:2}];
  s.transitions={softness:100,irregularity:100};
  s.ramps.forEach((r,i)=>r.material=i%2?'stone':'earth');
  const brush=new Stroke(s);
  brush.color({x:.5,z:-5.5},'ramp',id,1);
  brush.previous=undefined;
  brush.color({x:4.5,z:5.5},'ramp',id,1,'circle');
  const file=serializeRegion(brush.draft);
  const ed=new Editor(parseRegion(file));
  const original=ed.map.source;
  assert.equal(materialAt(original,'ramp',{x:4.5,z:5.5}),id);
  assert.equal(materialAt(original,'ramp',{x:.5,z:-5.5}),id);
  const pixels=surfacePixels(original);
  assert.equal(pixels.filter((v,i)=>i%4===2 && v>0).length,4*20*16);
  const middle=rampAt(original,{x:2,z:-2})!;
  ed.commit(withRamp(original,middle,true));
  assert.equal(ed.map.source.ramps.length,3);
  assert.equal(rampAt(ed.map.source,{x:2,z:-2}),undefined);
  assert.ok(!ed.map.region.navigation.isWalkable({x:0,z:-2}));
  assert.equal(materialAt(ed.map.source,'ramp',{x:4.5,z:5.5}),id);
  ed.history(false);
  assert.equal(serializeRegion(ed.map.source),file);
  ed.history(true);
  ed.commit(withRamp(ed.map.source,middle,false));
  assert.deepEqual(surfacePixels(ed.map.source),pixels);
});

test('Limites nas seis dimensões e preservação da geometria legada de 6 m',()=>{
  for(const size of sizes){
    const {s}=platform(size,2,'z',1);
    if(size===8) assert.throws(()=>compileRegion(s),/limite/);
    else assert.equal(compileRegion(s).field.height(2,0),3);
    for(const r of s.ramps) delete r.down;
    const legacy=parseRegion(serializeRegion(s));
    assert.equal(legacy.field.height(2,0),1.5);
    assert.equal(rampBox(legacy.source.ramps[0]!).depth,6);
    assert.ok(!serializeRegion(legacy.source).includes('"down"'));
  }
});

test('Cotas, paredão, espaço inferior, sobreposição, objetos e direção inválida têm diagnóstico próprio',()=>{
  const {s}=platform(32,2,'x',1);
  const second=structuredClone(s);
  second.levels[4]![5]=3;
  assert.throws(()=>compileRegion(second),/espaço/);
  const wall=structuredClone(s);
  wall.levels[4]![4]=-6;
  assert.throws(()=>compileRegion(wall),/Desnível/);
  assert.throws(()=>compileRegion({...s,ramps:[...s.ramps,s.ramps[0]!]}),/sobrepõem/);
  assert.throws(()=>compileRegion({...s,ramps:[{...s.ramps[0]!,down:-1}]}),/invertido/);
  const object={id:'poço',asset:'Well',scale:1,x:2,z:2,yaw:0};
  assert.throws(()=>compileRegion({...s,objects:[object]}),/objeto poço/);
  const pit=platform(32,2,'z',-1,-3).s;
  pit.levels=pit.levels.map(row=>row.map(v=>-v));
  pit.ramps=pit.ramps.map(r=>anchorRamp(pit,r));
  assert.equal(compileRegion(pit).field.height(2,0),3);
});
