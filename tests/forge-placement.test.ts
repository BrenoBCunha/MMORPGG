import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog,assets,subgroupsOf,vegetationCatalog} from '../src/forge/catalog.ts';
import {compileRegion,createRegion,parseRegion,serializeRegion,sizes} from '../src/forge/region.ts';
import {Editor,Stroke} from '../src/forge/edit.ts';
import {footprint,placementError,placeObject,removeObject,type Placement} from '../src/forge/placement.ts';

const example=(name:string)=>parseRegion(readFileSync('public/regions/'+name+'.json','utf8'));
const bench:Placement={id:'b',asset:'Bench',x:1.75,z:-1.25,scale:1,yaw:0};

test('M2.7.3a | lista pública, capturas, sombras e créditos',()=>{
  assert.deepEqual(catalog.map(m=>m.id),[
    'lol0','lol1','lol2','lol3','ph0','ph1','ph2','ph3','Bush','Herb','Grass','Fern',
    'Casa_01','Casa_02','Casa_04','Torre_de_Vigia','Capela','Casa_03','Ferraria','Taverna','Bench',
    'Stall','Anvil','Well','Cart','Wheelbarrow','BarrelTap','Bucket','AppleBasket','Sack',
    'Bale','Wood','Stone','Moss','Log','Stump','Fence',
  ]);
  for(const item of catalog){
    assert.equal(item.xyz,assets.get(item.id)!.xyz);
    assert.ok(item.author && item.origin && item.license && item.shadow && item.ao && item.subgroup && item.species);
    const [file,key]=item.file.split('#');
    if(file!.endsWith('.glb')){
      assert.equal(readFileSync('public/'+file).subarray(0,4).toString('ascii'),'glTF',item.file);
      assert.equal(item.render,'3D');
      continue;
    }
    const pack=JSON.parse(readFileSync('public/'+file,'utf8'));
    const data=key!.split('/').reduce((value,k)=>value[k],pack);
    if(item.category==='tree'){
      assert.ok(data.color && data.z && pack.sun[item.id].image && data.height);
    }else if(item.render==='Depth Impostor' && item.category!=='building'){
      assert.ok(data && pack[item.depth!] && pack[item.shadow]);
    }else if(item.category==='building'){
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
  for(const item of catalog.filter(m=>m.section!=='rock')){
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

test('M2.7.3c | subcategorias de vegetação, espécies, densidade 80 px/m e exclusão de decoração M2.7.3e',()=>{
  assert.deepEqual(subgroupsOf('tree'),[
    'Árvores LOLIPOP','Árvores Poly Haven','Arbustos','Gramíneas','Samambaias',
  ]);
  assert.equal(vegetationCatalog.length,12);
  for(const excluded of ['Log','Stump','Stone','Moss']) assert.ok(!vegetationCatalog.some(m=>m.id===excluded));
  for(const item of vegetationCatalog){
    assert.equal(item.render,'Depth Impostor');
    assert.equal(item.rotation,'fixed');
    assert.equal(item.densityPpm,80);
    assert.equal(item.scale,1);
    assert.equal(item.minScale,.1);
    assert.equal(item.maxScale,5);
    assert.equal(item.blocking,item.category==='tree');
    assert.equal(item.boxes.length,item.category==='tree'?1:0);
    if(item.subgroup==='Árvores LOLIPOP'){
      assert.equal(item.author,'LOLIPOP');
      assert.equal(item.license,'CC BY 4.0');
    }else{
      assert.equal(item.author,'Poly Haven');
      assert.equal(item.license,'CC0 1.0');
    }
  }
});

test('M2.7.3c | sobreposição de copas sem conflito de troncos, vegetação baixa transitável e regras reutilizáveis',()=>{
  const s=createRegion(32);
  s.spawns[0]={...s.spawns[0]!,x:-12,z:12};
  const treeA:Placement={id:'t1',asset:'lol0',x:0,z:0,scale:1,yaw:0};
  const treeB:Placement={id:'t2',asset:'ph2',x:2,z:0,scale:1,yaw:0};
  let m=compileRegion(placeObject(placeObject(s,treeA),treeB));
  assert.ok(!m.region.navigation.isWalkable({x:0,z:0}));
  assert.ok(!m.region.navigation.isWalkable({x:2,z:0}));
  assert.ok(m.region.navigation.isWalkable({x:1,z:0}));
  // Troncos sobrepostos são recusados, orientação não nula também.
  assert.ok(placementError(m,{id:'t3',asset:'lol1',x:.3,z:0,scale:1,yaw:0}));
  assert.ok(placementError(m,{id:'t3',asset:'lol1',x:5,z:0,scale:1,yaw:.25}));
  // Regra configurável de espaçamento (preparação para M2.7.3d).
  assert.ok(placementError(m,{id:'t3',asset:'lol1',x:3.2,z:0,scale:1,yaw:0},{minSpacing:1.5}));
  assert.equal(placementError(m,{id:'t3',asset:'lol1',x:3.2,z:0,scale:1,yaw:0}),'');

  // Vegetação baixa sob a copa e agrupada sem bloquear navegação.
  const bush:Placement={id:'v1',asset:'Bush',x:4.5,z:0,scale:1,yaw:0};
  const fern:Placement={id:'v2',asset:'Fern',x:5.3,z:.4,scale:1.15,yaw:0};
  const grass:Placement={id:'v3',asset:'Grass',x:1,z:1.2,scale:.85,yaw:0};
  const herb:Placement={id:'v4',asset:'Herb',x:1.5,z:1.4,scale:1,yaw:0};
  for(const p of [bush,fern,grass,herb]) m=compileRegion(placeObject(m.source,p));
  assert.equal(m.region.data.objects.length,2);
  for(const p of [bush,fern,grass,herb]) assert.ok(m.region.navigation.isWalkable(p),p.id);
  // Empilhamento exato no mesmo centro é recusado, assim como sobre tronco ou nascimento.
  assert.ok(placementError(m,{id:'dup',asset:'Bush',x:4.5,z:0,scale:1,yaw:0}));
  assert.ok(placementError(m,{id:'onTrunk',asset:'Grass',x:0,z:0,scale:1,yaw:0}));
  assert.ok(placementError(m,{id:'onSpawn',asset:'Fern',x:-12,z:12,scale:1,yaw:0}));
});

test('M2.7.3c | mapa 64 × 64 m com 12 espécies, 4 patamares, caminhos, construções, histórico e revalidação',()=>{
  const m=example('vegetacao-273c');
  assert.equal(m.source.size,64);
  const present=new Set(m.source.objects.map(o=>o.asset));
  for(const item of vegetationCatalog) assert.ok(present.has(item.id),'Faltou '+item.id);
  const altitudes=new Set(m.source.objects.map(o=>m.field.height(o.x,o.z)));
  assert.deepEqual([...altitudes].sort((a,b)=>a-b),[-3,0,3,6]);
  // Rotas válidas do nascimento até todas as portas, patamar +6 m e sobre vegetação baixa.
  const nav=m.region.navigation;
  const targets=[
    ...m.source.objects.filter(o=>assets.get(o.asset)?.category==='building').map(o=>footprint(o).access!),
    {x:18,z:-26},
    {x:4.2,z:22.4},
    {x:-22.9,z:-3.3},
  ];
  for(const goal of targets){
    const route=nav.route(m.region.spawn,goal);
    assert.ok(route && Math.hypot(route.at(-1)!.x-goal.x,route.at(-1)!.z-goal.z)<1e-4);
  }
  // Rampa e portas rejeitam vegetação baixa e árvores.
  assert.ok(placementError(m,{id:'onRamp',asset:'Grass',x:2,z:-10,scale:1,yaw:0}));
  const door=footprint(m.source.objects.find(o=>o.asset==='Taverna')!).access!;
  assert.ok(placementError(m,{id:'onDoor',asset:'Fern',x:door.x,z:door.z,scale:1,yaw:0}));
  // Revalidação de relevo rejeita alteração que cria escarpa sob vegetação existente.
  const e=new Editor(m);
  const stroke=new Stroke(e.map.source);
  stroke.apply({x:-22,z:-2},'raise',1,0);
  assert.throws(()=>e.commit(stroke.draft),/terreno|escarpa/);
  assert.deepEqual(e.map.source.objects,m.source.objects);
  // Edição individual, desfazer, refazer e reabertura.
  const extra:Placement={id:'extra_ph1',asset:'ph1',x:-10,z:6,scale:1.27,yaw:0};
  e.commit(placeObject(e.map.source,extra));
  assert.equal(e.map.source.objects.length,m.source.objects.length+1);
  e.commit(removeObject(e.map.source,extra.id));
  assert.equal(e.map.source.objects.length,m.source.objects.length);
  e.history(false);
  assert.deepEqual(parseRegion(serializeRegion(e.map.source)).source.objects,e.map.source.objects);
  e.history(true);
  assert.deepEqual(e.map.source.objects,m.source.objects);
});
