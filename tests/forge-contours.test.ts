import test from 'node:test';
import assert from 'node:assert/strict';
import { compileRegion, createRegion, parseRegion, serializeRegion, sizes, type ForgeSource } from '../src/forge/region.ts';
import { Editor, Stroke } from '../src/forge/edit.ts';
import { wallsOf, materialAt, surfacePixels, rocks, edgeKey } from '../src/forge/terrain.ts';
import { terraceGrid } from '../src/rendering/terrace-grid.js';
import { textureId } from '../src/forge/custom.ts';

function terrain(size:number,level:(i:number,j:number)=>number) {
  const s=createRegion(size);
  s.levels=s.levels.map((r,j)=>r.map((_,i)=>level(i,j)));
  s.spawns[0]={...s.spawns[0]!,x:2-size/2,z:2-size/2};
  return s;
}

function checkMesh(s:ForgeSource){
  const {field}=compileRegion(s);
  const mesh=terraceGrid(field,s.size/2);
  const p=mesh.getAttribute('position'),idx=mesh.index!.array;
  let area=0;
  for(let k=0;k<idx.length;k+=3){
    const a=idx[k]!,b=idx[k+1]!,c=idx[k+2]!;
    const det=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-
      (p.getX(c)-p.getX(a))*(p.getY(b)-p.getY(a));
    assert.ok(det>0);
    area+=det;
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3;
    const z=-(p.getY(a)+p.getY(b)+p.getY(c))/3;
    assert.ok(Math.abs(field.height(x,z)-(p.getZ(a)+p.getZ(b)+p.getZ(c))/3)<1e-5);
  }
  assert.equal(area,2*s.size**2);
  mesh.dispose();
}

test('Sequências de 2, 4 e 8 células ligam montanhas e depressões nas quatro orientações',()=>{
  for(const n of [2,4,8]) for(const sx of [-1,1]) for(const sz of [-1,1]) for(const delta of [3,6,12,24]){
    const s=terrain(64,(i,j)=>{
      const a=sx===1?i-4:11-i,b=sz===1?j-4:11-j;
      return a===b && a>=0 && a<n ? -6+delta : -6;
    });
    for(const sign of [1,-1]){
      if(sign<0) s.levels=s.levels.map(row=>row.map(v=>12-v));
      const {field}=compileRegion(s);
      for(let t=0;t<=4*(n-1);t++){
        const x=sx*(t-14),z=sz*(t-14);
        assert.equal(field.height(x,z),sign===1?-6+delta:18-delta);
      }
    }
  }
});

test('Amostras de ambas as diagonais coincidem com as faces e bloqueiam a travessia',()=>{
  for(const mirror of [false,true]){
    const s=terrain(32,(i,j)=>(mirror?7-i:i)>=j?12:0);
    s.spawns[0]={...s.spawns[0]!,x:mirror?-10:10,z:-10};
    const {field,region}=compileRegion(s);
    for(let z=-10;z<=10;z++){
      const x=(z-2)*(mirror?-1:1);
      assert.ok(Math.abs(field.height(x,z)-6)<.421);
      assert.ok(!region.navigation.isWalkable({x,z}));
    }
    const brush=new Stroke(s);
    for(const z of [-13.9,15.9]){
      brush.color({x:(z-2)*(mirror?-1:1),z},'cliff','earth',1);
    }
    assert.equal(brush.draft.walls?.length,brush.walls.size);
    assert.ok(brush.draft.walls?.every(w=>w.material==='earth'));
    checkMesh(s);
  }
  const saddle=terrain(16,(i,j)=>i===j?6:0);
  const nav=compileRegion(saddle).region.navigation;
  assert.ok(!nav.isWalkable({x:0,z:0}));
});

test('Patamar 2 × 2, canto côncavo, três níveis e rampas próximas mantêm as cotas de referência',()=>{
  for(const invert of [false,true]){
    const s=terrain(32,(i,j)=>(i>=3&&i<=4&&j>=3&&j<=4)!==invert?6:0);
    assert.equal(wallsOf(s).heights.size,0);
    checkMesh(s);
  }
  const mixed=terrain(32,(i,j)=>i<4?0:j<4?6:12);
  assert.equal(wallsOf(mixed).height(0,0),undefined);
  checkMesh(mixed);
  for(const contours of ['square','diagonal'] as const){
    mixed.contours=contours;
    mixed.walls=[...wallsOf(mixed).values()].map(e=>({...e,material:'mud'}));
    const pixels=surfacePixels(mixed), {field}=compileRegion(mixed);
    for(let z=-16;z<16;z++) for(let x=-16;x<16;x++){
      if(field.maxSlope(x,z)>0) assert.equal(pixels[((z+16)*32+x+16)*4+1],rocks.indexOf('mud'));
    }
  }
  const ramp=terrain(32,(i,j)=>i>=Math.max(4,j)?3:0);
  ramp.ramps=[{axis:'x',x:0,z:2}];
  const {field}=compileRegion(ramp);
  for(let x=-3;x<=3;x+=.25) assert.equal(field.height(x,2),1.5+x*.5);
  checkMesh(ramp);
});

test('Cobertura de terra em todas as faces inclinadas, junções distintas e material portátil',async()=>{
  const s=terrain(32,(i,j)=>i+j<8?18:-6);
  const rgb=btoa('rgb'.repeat(65536)),id=await textureId(rgb);
  for(const contours of ['square','diagonal'] as const){
    s.contours=contours;
    s.walls=[...wallsOf(s).values()].map(e=>({...e,material:'earth'}));
    const {field}=compileRegion(s),pixels=surfacePixels(s);
    for(let z=-16;z<16;z++) for(let x=-16;x<16;x++){
      if(field.maxSlope(x,z)>0) assert.equal(pixels[((z+16)*32+x+16)*4+1],255);
    }
  }
  s.custom=[{id,name:'Argila',origin:'local',license:'teste',group:'Terra',rgb}];
  const a=new Stroke(s);
  const points=[...a.walls.cells].filter(([,v])=>v.projection===3);
  const picked=new Set<string>();
  for(const [key,{edge}] of points){
    if(picked.has(edgeKey(edge))) continue;
    const z=Math.round(key/1024),p={x:key-z*1024+.5,z:z+.5};
    const material=picked.size%2?id:'mud';
    a.previous=undefined;
    a.color(p,'cliff',material,1);
    assert.equal(materialAt(a.draft,'cliff',p),material);
    picked.add(edgeKey(edge));
  }
  assert.ok(picked.size>5);
  const reopened=parseRegion(serializeRegion(a.draft));
  assert.deepEqual(surfacePixels(reopened.source),surfacePixels(a.draft));
  assert.ok(surfacePixels(a.draft).some((v,k)=>k%4===1 && v===rocks.length));
});

test('Novos mapas B, arquivos antigos A e troca reversível nas seis dimensões',()=>{
  for(const size of sizes){
    const source=createRegion(size);
    assert.equal(source.contours,'diagonal');
    delete source.contours;
    const editor=new Editor(parseRegion(serializeRegion(source)));
    assert.equal(editor.map.source.contours,undefined);
    editor.commit({...source,contours:'diagonal'});
    editor.history(false);
    assert.equal(editor.map.source.contours,undefined);
    editor.history(true);
    assert.equal(parseRegion(serializeRegion(editor.map.source)).source.contours,'diagonal');
    assert.throws(()=>parseRegion(JSON.stringify({...source,contours:'outro'})));
  }
});
