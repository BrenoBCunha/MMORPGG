import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegion,compileRegion,serializeRegion,parseRegion,sizes } from '../src/forge/region.ts';
import { anchorRamp,rampBox,rampBounds,run,spanAt } from '../src/forge/ramp.ts';
import { Editor,Stroke,withRamp } from '../src/forge/edit.ts';
import { rampAt,materialAt,surfacePixels,measureTop,wallAt } from '../src/forge/terrain.ts';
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
      assert.equal(rampAt(s,r),r);
      assert.equal(materialAt(s,'ramp',r),'earth');
      const {left,top,width,depth}=rampBounds(r);
      assert.equal(width*depth,20);
      for(let j=top;j<top+depth;j++) for(let i=left;i<left+width;i++){
        assert.ok(Math.abs(field.maxSlope(i,j)-Math.atan(.6)*180/Math.PI)<.001);
        const p={x:i+.5,z:j+.5};
        const across=axis==='x'?p.z:p.x;
        const available=2*n-1+p[axis]*down/5;
        assert.equal(!!rampAt(s,p),Math.abs(across)<available || Math.abs(across)===available && across<0);
        if(Math.abs(across)<=available-.5) assert.ok(nav.isWalkable(p));
        if(Math.abs(across)>available) assert.ok(!nav.isWalkable(p));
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
  assert.equal(pixels.filter((v,i)=>i%4===2 && v>0).length,(4*20-5)*16);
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

test('Topo plano, trapézio, ombros e acesso em patamares 1x1, 2x2 e 3x3',()=>{
  for(const contours of ['square','diagonal'] as const) for(const n of [1,2,3]){
    const s=createRegion(32);
    s.contours=contours;
    s.spawns[0]={...s.spawns[0]!,x:10,z:10};
    for(let j=4-n;j<4;j++) for(let i=3;i<3+n;i++) s.levels[j]![i]=3;
    const before=compileRegion(s);
    for(let k=0;k<n;k++) s.ramps.push(anchorRamp(s,{x:4*k-2,z:0,axis:'z'}));
    const {field,region:{navigation}}=parseRegion(serializeRegion(s));
    for(const [k,r] of s.ramps.entries()){
      assert.deepEqual(measureTop(s,r),{left:k===0?1:0,right:k===n-1?1:0});
      const top={x:r.x,z:-1.5},bottom={x:r.x,z:6};
      assert.deepEqual(navigation.move(top,bottom),bottom);
      assert.deepEqual(navigation.move(bottom,top),top);
      for(let d=0;d<5;d+=.125){
        const left=-3-d/5,right=4*n-5+d/5;
        assert.equal(field.rampMask(left-.001,d),0);
        assert.equal(field.rampMask(left+.001,d),1);
        assert.ok(rampAt(s,{x:left+.001,z:d}));
        assert.equal(rampAt(s,{x:left-.001,z:d}),undefined);
        assert.ok(rampAt(s,{x:right-.001,z:d}));
        assert.equal(rampAt(s,{x:right+.001,z:d}),undefined);
        for(const x of [left+.01,r.x,right-.01]){
          assert.ok(Math.abs(field.height(x,d)-(3-.6*d))<1e-5);
          if(d>0) assert.ok(field.slope(x,d)<=35);
        }
      }
    }
    for(let x=-4;x<=4*n-4;x+=.25)
      assert.equal(field.height(x,-1),before.field.height(x,-1));
    const mesh=terraceGrid(field,16),pos=mesh.getAttribute('position');
    const indices=mesh.index!.array;
    let area=0;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]!,b=indices[i+1]!,c=indices[i+2]!;
      const det=(pos.getX(b)-pos.getX(a))*(pos.getY(c)-pos.getY(a))-
        (pos.getX(c)-pos.getX(a))*(pos.getY(b)-pos.getY(a));
      assert.ok(det>0);
      area+=det/2;
      const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
      const z=-(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
      const y=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
      assert.ok(Math.abs(field.height(x,z)-y)<1e-5);
    }
    assert.equal(area,1024);
    mesh.dispose();
  }
});

test('Corte diagonal desloca a passagem e recusa um topo com apenas um metro',()=>{
  const s=createRegion(32);
  s.spawns[0]={...s.spawns[0]!,x:-12,z:-12};
  s.levels[2]![3]=3;
  s.levels[3]![4]=3;
  const r=anchorRamp(s,{axis:'z',x:2,z:0});
  assert.deepEqual(measureTop(s,r),{left:2,right:1});
  assert.throws(()=>compileRegion(withRamp(s,r,false)),/Largura/);
  s.levels[3]![5]=3;
  const before=compileRegion(s);
  assert.deepEqual(measureTop(s,r),{left:2,right:0});
  const {field,region}=compileRegion(withRamp(s,r,false));
  for(let x=-2;x<=6;x+=.25) assert.equal(field.height(x,-1),before.field.height(x,-1));
  const a={x:3,z:-1},b={x:3,z:6};
  assert.deepEqual(region.navigation.move(a,b),b);
  assert.deepEqual(region.navigation.move(b,a),a);
  assert.equal(field.rampMask(1,.5),0);
  assert.equal(field.rampMask(2.5,.5),1);
  assert.equal(field.rampMask(1,4),1);
});

test('Junções adaptativas alinham os dois lados, eliminam fragmentos e permitem pintar todas as escarpas',()=>{
  const checkJunction=(setup:(s:ReturnType<typeof createRegion>)=>void,checkIntrusion=true)=>{
    const s=createRegion(32);
    s.spawns[0]={...s.spawns[0]!,x:-12,z:-12};
    s.cliff='a';
    setup(s);
    const compiled=compileRegion(s);
    const stroke=new Stroke(s);
    for(const w of compiled.walls.values()){
      stroke.previous=undefined;
      stroke.color({x:w.x,z:w.z},'cliff','earth',1);
    }
    const reopened=parseRegion(serializeRegion(stroke.draft));
    const pixels=surfacePixels(reopened.source);
    const width=reopened.source.size;
    for(const [idx,r] of reopened.source.ramps.entries()){
      const taper=reopened.tapers[idx]!;
      const {min,max}=spanAt(taper,0);
      for(let z=r.z-6;z<=r.z+6;z+=.25) for(let x=r.x-6;x<=r.x+6;x+=.25){
        if(Math.abs(x)>=16 || Math.abs(z)>=16) continue;
        const along=(r.axis==='x'?x-r.x:z-r.z)*(r.down??1);
        if(Math.abs(along-run)<=1e-6) continue;
        if(reopened.field.slope(x,z)<=.1 || rampAt(reopened.source,{x,z},reopened.base)) continue;
        assert.ok(wallAt(reopened.walls,{x,z}),`Escarpa sem seleção em (${x},${z})`);
        assert.equal(materialAt(reopened.source,'cliff',{x,z},reopened.walls,reopened.base),'earth');
        const ix=Math.floor(x+16),iz=Math.floor(z+16);
        assert.equal(pixels[(iz*width+ix)*4+1],255,`Fragmento padrão em (${x},${z})`);
        if(checkIntrusion && along<0 && along>-1){
          const u=r.axis==='x'?z-r.z:x-r.x;
          assert.ok(u<=min+1e-4 || u>=max-1e-4,`Invasão triangular em (${x},${z})`);
        }
      }
    }
    const mesh=terraceGrid(reopened.field,16),pos=mesh.getAttribute('position');
    const indices=mesh.index!.array;
    let area=0;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]!,b=indices[i+1]!,c=indices[i+2]!;
      const det=(pos.getX(b)-pos.getX(a))*(pos.getY(c)-pos.getY(a))-
        (pos.getX(c)-pos.getX(a))*(pos.getY(b)-pos.getY(a));
      assert.ok(det>0);
      area+=det/2;
    }
    assert.equal(area,1024);
    mesh.dispose();
  };

  // Patamar 1x1 nos quatro sentidos e dois contornos.
  for(const contours of ['square','diagonal'] as const) for(const r of [
    {x:4,z:2,axis:'x' as const,down:1 as const},{x:0,z:2,axis:'x' as const,down:-1 as const},
    {x:2,z:4,axis:'z' as const,down:1 as const},{x:2,z:0,axis:'z' as const,down:-1 as const},
  ]) checkJunction(s=>{ s.contours=contours; s.levels[4]![4]=3; s.ramps.push(r); });

  // Patamar 2x2 espelhado e rotacionado nos dois extremos de cada face.
  for(const contours of ['square','diagonal'] as const) for(const r of [
    {x:4,z:-2,axis:'x' as const,down:1 as const},{x:4,z:2,axis:'x' as const,down:1 as const},
    {x:-4,z:-2,axis:'x' as const,down:-1 as const},{x:-4,z:2,axis:'x' as const,down:-1 as const},
    {x:-2,z:4,axis:'z' as const,down:1 as const},{x:2,z:4,axis:'z' as const,down:1 as const},
    {x:-2,z:-4,axis:'z' as const,down:-1 as const},{x:2,z:-4,axis:'z' as const,down:-1 as const},
  ]) checkJunction(s=>{
    s.contours=contours;
    s.levels[3]![3]=s.levels[3]![4]=s.levels[4]![3]=s.levels[4]![4]=3;
    s.ramps.push(r);
  });

  // Rampas paralelas contíguas no patamar 2x2.
  checkJunction(s=>{
    s.contours='diagonal';
    s.levels[3]![3]=s.levels[3]![4]=s.levels[4]![3]=s.levels[4]![4]=3;
    s.ramps.push({x:4,z:-2,axis:'x',down:1},{x:4,z:2,axis:'x',down:1});
  });

  // Recuos assimétricos extremos (2 m em um lado) com corte diagonal.
  checkJunction(s=>{
    s.contours='diagonal';
    s.levels[3]![3]=s.levels[4]![3]=s.levels[4]![4]=s.levels[5]![3]=s.levels[5]![4]=3;
    s.ramps.push({x:4,z:2,axis:'x',down:1});
  },false);
  checkJunction(s=>{
    s.contours='diagonal';
    s.levels[2]![3]=s.levels[2]![4]=s.levels[3]![3]=s.levels[3]![4]=s.levels[4]![3]=3;
    s.ramps.push({x:4,z:-2,axis:'x',down:1});
  },false);
  checkJunction(s=>{
    s.contours='diagonal';
    s.levels[3]![4]=s.levels[4]![3]=s.levels[4]![4]=s.levels[5]![3]=s.levels[5]![4]=3;
    s.ramps.push({x:-4,z:2,axis:'x',down:-1});
  },false);
  checkJunction(s=>{
    s.contours='diagonal';
    s.levels[2]![3]=s.levels[2]![4]=s.levels[3]![3]=s.levels[3]![4]=s.levels[4]![4]=3;
    s.ramps.push({x:-4,z:-2,axis:'x',down:-1});
  },false);
});
