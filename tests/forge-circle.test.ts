import test from 'node:test';
import assert from 'node:assert/strict';
import { Editor, Stroke, brushMeters } from '../src/forge/edit.ts';
import { compileRegion, createRegion, parseRegion, serializeRegion, sizes } from '../src/forge/region.ts';
import { maskSize, materialAt, surfacePixels } from '../src/forge/terrain.ts';

test('Arraste rápido e curvas de 1 m permanecem contínuos nas seis dimensões',()=>{
  for(const size of sizes){
    const s=createRegion(size);
    const a=new Stroke(s);
    const end=size/2-.2;
    const path=[[-end,-end],[end,end],[-end,.3],[-1,-1],[0,-1.4],[1,-1],[1.3,0]] as const;
    for(const [x,z] of path) a.color({x,z},'ground','earth',1,'circle');
    const file=serializeRegion(a.draft);
    const result=parseRegion(file).source;
    assert.equal(serializeRegion(result),file);
    assert.equal(maskSize(result),4*size);
    assert.equal(a.draft.levels,s.levels);
    const pixels=surfacePixels(result);
    for(let k=1;k<path.length;k++){
      const [x,z]=path[k-1]!, [u,v]=path[k]!;
      for(let i=0;i<=size*16;i++){
        const t=i/(size*16), p={x:x+(u-x)*t,z:z+(v-z)*t};
        assert.equal(materialAt(result,'ground',p),'earth');
        const index=Math.floor((p.z+size/2)*4)*size*4+Math.floor((p.x+size/2)*4);
        assert.equal(pixels[index*4],1);
      }
    }
  }
});

test('Disco sem snap recorta pelos centros dos texels nos seis diâmetros',()=>{
  const s=createRegion(32), center={x:.13,z:-.32};
  for(const d of brushMeters){
    const stroke=new Stroke(s);
    stroke.color(center,'ground','stone',d,'circle');
    for(let x=-9.875;x<10;x+=.25) for(let z=-9.875;z<10;z+=.25){
      const inside=Math.hypot(x-center.x,z-center.z)<=d/2;
      assert.equal(materialAt(stroke.draft,'ground',{x,z}),inside?'stone':'grass');
    }
  }
});

test('Último gesto vence, inclusive ao restaurar a base com o quadrado',()=>{
  const ed=new Editor(compileRegion(createRegion(8)));
  const p={x:.5,z:.5},q={x:.01,z:.01};
  const circle=new Stroke(ed.map.source);
  circle.color(p,'ground','earth',1,'circle');
  ed.commit(circle.draft);
  const file=serializeRegion(ed.map.source);
  assert.equal(materialAt(ed.map.source,'ground',q),'grass');
  const square=new Stroke(ed.map.source);
  assert.ok(square.color(p,'ground','grass',1));
  ed.commit(square.draft);
  assert.equal(ed.map.source.fine,undefined);
  ed.history(false);
  assert.equal(serializeRegion(ed.map.source),file);
  ed.history(true);
  assert.equal(maskSize(ed.map.source),8);
  const next=new Stroke(ed.map.source);
  next.color(p,'ground','stone',1);
  next.color(p,'ground','earth',1,'circle');
  assert.equal(materialAt(next.draft,'ground',p),'earth');
  assert.equal(materialAt(next.draft,'ground',q),'stone');
});

test('Rampa parcial preserva solo, escarpas, outra ponta e orientação nos dois eixos',()=>{
  for(const axis of ['x','z'] as const){
    const s=createRegion(16);
    s.spawns[0]={...s.spawns[0]!,x:2,z:-2};
    s.levels.forEach((row,j)=>axis==='x'?row.fill(3,2):row.fill(j>=2?3:0));
    s.ramps=[{x:axis==='x'?0:2,z:axis==='x'?2:0,axis,material:'stone'}];
    const p={x:.5,z:.5};
    const a=new Stroke(s);
    a.color(p,'ramp','mud',1,'circle');
    a.color(p,'ground','earth',1,'circle');
    const before=surfacePixels(s);
    const reopened=parseRegion(serializeRegion(a.draft)).source;
    const after=surfacePixels(reopened);
    assert.equal(materialAt(reopened,'ramp',p),'mud');
    assert.equal(materialAt(reopened,'ramp',{x:1,z:1}),'stone');
    assert.equal(materialAt(reopened,'ground',p),'earth');
    assert.equal(after[(33*64+33)*4+2],9);
    for(let j=0;j<64;j++) for(let i=0;i<64;i++) for(const c of [1,3])
      assert.equal(after[(j*64+i)*4+c],before[((j>>2)*16+(i>>2))*4+c]);
    const b=new Stroke(reopened);
    b.color(p,'ramp','stone',1);
    assert.equal(b.draft.ramps[0]!.fine,undefined);
    assert.equal(materialAt(b.draft,'ground',p),'earth');
    const edge={x:.25,z:.25};
    const c=new Stroke(b.draft);
    c.color(edge,'ramp','mud',1,'circle');
    c.color(edge,'ramp','stone',1);
    const outside=axis==='x'?{x:-.125,z:.25}:{x:.25,z:-.125};
    assert.equal(materialAt(c.draft,'ramp',edge),'stone');
    assert.equal(materialAt(c.draft,'ramp',outside),'mud');
  }
});

test('Rejeita máscaras inválidas ou fora dos limites',()=>{
  const s=createRegion(8);
  for(const bad of ['32:1','31:12','-1:0','0:3','0:.1','x','0:','0:1.',null]){
    const fine=Array(32).fill('');
    fine[0]=bad;
    assert.throws(()=>parseRegion(JSON.stringify({...s,fine})),/livre/);
  }
  assert.throws(()=>compileRegion({...s,fine:[]}),/livre/);
});
