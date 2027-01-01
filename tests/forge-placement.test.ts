import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog,assets} from '../src/forge/catalog.ts';
import {compileRegion,createRegion,parseRegion,serializeRegion,sizes} from '../src/forge/region.ts';
import {Editor,Stroke} from '../src/forge/edit.ts';
import {footprint,placementError,placeObject,removeObject,type Placement} from '../src/forge/placement.ts';

const example=(name:string)=>parseRegion(readFileSync('public/regions/'+name+'.json','utf8'));
const bench:Placement={id:'b',asset:'Bench',x:1.75,z:-1.25,scale:1,yaw:0};

test('M2.7.3a | lista pública, capturas, sombras e créditos',()=>{
  assert.deepEqual(catalog.map(m=>m.id),['lol0','Casa_01','Casa_02','Casa_04','Torre_de_Vigia','Capela','Casa_03','Ferraria','Taverna','Bench']);
  for(const item of catalog){
    assert.equal(item.xyz,assets.get(item.id)!.xyz);
    assert.ok(item.author && item.origin && item.license && item.shadow && item.ao);
    const [file,key]=item.file.split('#');
    const pack=JSON.parse(readFileSync('public/'+file,'utf8'));
    const data=key!.split('/').reduce((value,k)=>value[k],pack);
    if(item.section==='tree'){
      assert.ok(data.color && data.z && pack.sun[item.id].image && data.height);
    }else if(item.section==='building'){
      assert.ok(data && pack[item.depth!] && pack[item.shadow] && pack[item.ao]);
    }else assert.match(data,/^data:/);
  }
});

test('M2.7.3a | seis dimensões, coordenadas contínuas, escala, rotação e navegação',()=>{
  for(const size of sizes){
    const map=compileRegion(createRegion(size));
    const p={...bench,yaw:Math.PI/2,scale:1.2};
    assert.equal(placementError(map,p),'');
    const next=placeObject(map.source,p);
    const loaded=parseRegion(serializeRegion(next));
    assert.deepEqual(loaded.source.objects,[p]);
    const box=loaded.region.data.objects[0]!;
    assert.ok(Math.abs(box.width-assets.get('Bench')!.xyz[2]!*p.scale)<1e-6);
    assert.ok(Math.abs(box.depth-assets.get('Bench')!.xyz[0]!*p.scale)<1e-6);
    assert.ok(!loaded.region.navigation.isWalkable(p));
    assert.ok(map.region.navigation.isWalkable(p));
    assert.equal(loaded.field.height(p.x,p.z),0);
  }
});

test('M2.7.3a | mover, duplicar, excluir, desfazer, refazer e reabrir preservam IDs',()=>{
  const e=new Editor(compileRegion(createRegion(32)));
  e.commit(placeObject(e.map.source,bench));
  const moved={...bench,x:-7.27,z:4.52,scale:1.5,yaw:.75};
  e.commit(placeObject(e.map.source,moved));
  assert.ok(e.map.region.navigation.isWalkable(bench));
  assert.ok(!e.map.region.navigation.isWalkable(moved));
  const copy={...moved,x:7,id:'c'};
  e.commit(placeObject(e.map.source,copy));
  const saved=serializeRegion(e.map.source);
  assert.ok(!saved.includes('data:') && !saved.includes('pinavia/'));
  assert.deepEqual(parseRegion(saved).source.objects,[moved,copy]);
  e.commit(removeObject(e.map.source,'b'));
  assert.ok(e.map.region.navigation.isWalkable(moved));
  e.history(false);
  assert.equal(serializeRegion(e.map.source),saved);
  e.history(true);
  assert.deepEqual(e.map.source.objects,[copy]);
});

test('M2.7.3a | mapa de 32 m, terreno, escarpas, acesso, nascimento e áreas ocupadas',()=>{
  const m=example('implantacao-273a');
  assert.equal(m.source.size,32);
  assert.equal(m.source.objects.length,3);
  const house=m.source.objects[0]!;
  assert.equal(m.field.height(house.x,house.z),3);
  const access=footprint(house).access!;
  assert.ok(m.region.navigation.isWalkable(access));
  for(const patch of [{x:0,z:5},{x:16},{x:2,z:-6},{x:-12,z:-5},{x:9,z:-3},{x:access.x,z:access.z},{scale:.09},{scale:5.01}]){
    const candidate={...bench,...patch};
    assert.ok(placementError(m,candidate),JSON.stringify(patch));
    assert.throws(()=>compileRegion(placeObject(m.source,candidate)));
  }
  for(const p of m.source.objects.slice(0,2)){
    assert.throws(()=>compileRegion(placeObject(m.source,{...p,yaw:1})));
  }
  const old=example('experimental');
  assert.deepEqual(parseRegion(serializeRegion(old.source)).source.objects,old.source.objects);
  assert.ok(example('rampas-r33').source.ramps.length===10);
});

test('M2.7.3a | gesto incompatível mantém histórico e objetos, nova cota plana mantém o apoio',()=>{
  const e=new Editor(example('implantacao-273a'));
  const before=e.map;
  const stroke=new Stroke(before.source);
  stroke.apply({x:-6,z:-6},'lower',1,0);
  assert.throws(()=>e.commit(stroke.draft),/terreno|escarpa/);
  assert.equal(e.map,before);
  assert.equal(e.undoStack.length,0);
  const s=createRegion(32);
  s.objects=[bench];
  for(const h of [-6,0,3,18]){
    const loaded=compileRegion({...s,levels:s.levels.map(row=>row.map(()=>h))});
    assert.equal(loaded.field.height(bench.x,bench.z),h);
    assert.deepEqual(loaded.source.objects,[bench]);
  }
});

test('M2.7.3a | a aproximação da porta mantém espaço para o jogador nos limites de escala',()=>{
  for(const scale of [.5,1,2]){
    const s=createRegion(32);
    const house={id:'casa',asset:'Casa_01',x:0,z:-7,scale,yaw:0};
    const m=compileRegion(placeObject(s,house));
    assert.ok(m.region.navigation.isWalkable(footprint(house).access!));
  }
});

test('M2.7.3b | fundações, colisores compostos, portas e escada em cinco escalas',()=>{
  const source=createRegion(128);
  source.spawns[0]={...source.spawns[0]!,x:-58};
  for(const item of catalog){
    for(const scale of [.1,.37,1,2.13,5]){
      const p={...bench,asset:item.id,x:0,z:0,scale};
      const map=compileRegion(placeObject(source,p));
      const {area,boxes,accesses}=footprint(p);
      assert.equal(map.region.data.objects.length,item.boxes.length);
      boxes.forEach((b,i)=>{
        assert.equal(b.width,item.boxes[i]![2]!*scale);
        assert.ok(!map.region.navigation.isWalkable(b));
      });
      assert.ok(placementError(map,{...p,x:64-area.width/2+.01}));
      if(item.section!=='building') continue;
      assert.equal(accesses.length,['Casa_02','Casa_03'].includes(item.id)?2:1);
      assert.ok(placementError(map,{...p,yaw:.1}));
      for(const a of accesses){
        const from={x:a.x,z:area.depth/2+3};
        const end=map.region.navigation.move(from,a);
        assert.ok(Math.hypot(end.x-a.x,end.z-a.z)<1e-6,item.id+' '+scale);
        assert.ok(placementError(map,{...bench,id:'block',x:a.x,z:a.z}));
      }
    }
  }
});

test('M2.7.3b | oito estruturas em três cotas, histórico individual e JSON',()=>{
  const m=example('estruturas-273b');
  assert.equal(m.source.size,64);
  assert.deepEqual(new Set(m.source.objects.map(p=>p.asset)),new Set(catalog.filter(a=>a.section==='building').map(a=>a.id)));
  assert.deepEqual(new Set(m.source.objects.map(p=>m.field.height(p.x,p.z))),new Set([-3,0,3]));
  const e=new Editor(compileRegion({...m.source,objects:[]}));
  for(const p of m.source.objects) e.commit(placeObject(e.map.source,p));
  assert.equal(e.undoStack.length,8);
  e.history(false);
  assert.equal(e.map.source.objects.length,7);
  e.history(true);
  assert.deepEqual(parseRegion(serializeRegion(e.map.source)).source.objects,m.source.objects);
  const stroke=new Stroke(e.map.source);
  stroke.apply({x:22,z:2},'raise',1,0);
  assert.throws(()=>e.commit(stroke.draft),/terreno|escarpa/);
  assert.deepEqual(e.map.source.objects,m.source.objects);
});
