import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { compileRegion, createRegion, parseRegion, serializeRegion, sizes } from '../src/forge/region.ts';
import { materials, assets } from '../src/forge/catalog.ts';
import { terraceGrid } from '../src/rendering/terrace-grid.js';

const example = readFileSync('public/regions/experimental.json', 'utf8');

test('World Forge cria, serializa e carrega os seis tamanhos sem normalizar cotas', () => {
  assert.equal(createRegion().size,128);
  assert.deepEqual(sizes,[8,16,32,64,128,256]);
  for (const size of sizes) {
    const source = createRegion(size);
    source.levels.forEach(row => row.fill(6));
    const { field, region, source: copy } = parseRegion(serializeRegion(source));
    assert.deepEqual(copy,source);
    assert.equal(field.height(0,0),6);
    assert.equal(region.data.halfSize,size/2);
    assert.equal(region.navigation.isWalkable({x:size/2,z:0}),false);
    assert.ok(region.navigation.isWalkable({x:size/2-.5,z:0}));
    assert.equal(field.blocks.length,0);
  }
});

test('Região serializada reproduz vegetação, rotas, malha e colisores', () => {
  const { source, field, region, placements } = parseRegion(example);
  const copy = parseRegion(serializeRegion(source));
  assert.deepEqual(copy.placements,placements);
  assert.deepEqual(copy.field.blocks,field.blocks);
  assert.deepEqual(copy.region.data,region.data);
  assert.deepEqual(JSON.parse(serializeRegion(source)),JSON.parse(example));
  assert.notDeepEqual(compileRegion({...source,seed:1}).placements,placements);
  assert.ok(placements.length > source.objects.length);
  for (const p of placements.slice(source.objects.length)) {
    for (const b of source.exclusions)
      assert.ok(Math.abs(p.x-b.x)>=b.width/2 || Math.abs(p.z-b.z)>=b.depth/2);
  }
  const nav = region.navigation;
  assert.ok(nav.isWalkable(region.spawn));
  for (const point of [...source.blocked,...field.blocks,...region.data.objects])
    assert.ok(!nav.isWalkable(point));
  const grid = terraceGrid(field,source.size/2+48);
  const pos = grid.getAttribute('position');
  for (let i=0;i<pos.count;i++) {
    assert.equal(pos.getZ(i),field.height(pos.getX(i),-pos.getY(i)));
  }
  assert.ok(grid.index && grid.getAttribute('rampMask'));
  grid.dispose();
  for (const x of [-8,8]) {
    const end = {x:x+Math.sign(x)*4,z:2};
    assert.equal(field.height(end.x,end.z),Math.sign(x)*3);
    assert.ok(field.slope(x,2)<35);
    assert.deepEqual(nav.route(region.spawn,end)?.at(-1),end);
    assert.deepEqual(nav.route(region.spawn,end),copy.region.navigation.route(region.spawn,end));
  }
});

test('Rampa mínima em 8 m e rejeição de espaço insuficiente, interseções e desníveis', () => {
  const s = createRegion(8);
  s.levels = [[-3,-3],[0,0]];
  s.spawns[0] = {id:'inicio',x:2.2,z:-3.4,headingDegrees:20};
  s.ramps = [{x:2,z:0,axis:'z'}];
  const {region,field} = compileRegion(s);
  assert.equal(field.height(2,0),-1.5);
  const goal = {x:2,z:3.5};
  assert.deepEqual(region.navigation.route(region.spawn,goal)?.at(-1),goal);
  for (const ramps of [[...s.ramps,...s.ramps],[{x:2,z:4,axis:'z'}],[{x:1,z:0,axis:'z'}],
    [{x:0,z:2,axis:'x'}],[{x:2,z:0,axis:'q'}]]) assert.throws(()=>compileRegion({...s,ramps}));
  assert.throws(()=>compileRegion({...s,blocked:[{x:2,z:1,width:1,depth:1}]}));
  assert.throws(()=>compileRegion({...s,blocked:[{x:2,z:3.25,width:1,depth:.25}]}));
  assert.throws(()=>compileRegion({...s,levels:[[0,0],[6,6]]}));
});

test('Rejeita versões, referências, transformações, áreas e pontos iniciais inválidos', () => {
  const {source:s} = parseRegion(example);
  for (const patch of [{version:2},{size:12},{levels:[[0]]},{ground:[]},{seed:-1},{cliff:'?'},
    {water:[1]},{connections:[1]},{spawns:[]},{objects:[...s.objects,...s.objects]},
    {blocked:[{x:0,z:0,width:1,depth:NaN}]},{blocked:[{x:0,z:2,width:4,depth:4}]},
    {vegetation:[{...s.vegetation[0],asset:'Well'}]}]) assert.throws(()=>compileRegion({...s,...patch}));
  for (const change of [{asset:'?'},{x:19},{z:Infinity},{yaw:1},{scale:0},{x:8,z:2}])
    assert.throws(()=>compileRegion({...s,objects:[{...s.objects[0],...change}]}));
});

test('Catálogo aponta para os arquivos e chaves existentes nos pacotes públicos', () => {
  const packs = new Map();
  for (const item of [...materials,...assets.values()]) {
    const [file,key] = item.file.split('#');
    const path = 'public/'+file;
    assert.ok(existsSync(path),path);
    if (!key) continue;
    if (!packs.has(path)) packs.set(path,JSON.parse(readFileSync(path,'utf8')));
    const pack = packs.get(path);
    if ('rotation' in item && item.rotation === 'fixed') {
      if (item.category === 'tree') {
        assert.ok(pack.sun[item.id].image && pack.sprites[item.id+'_80'].z);
      } else {
        assert.ok(pack[item.id+'_sun']);
        assert.ok(pack[item.id+(key.endsWith('_B') ? '_96_depth' : '_depth')]);
        if (item.category === 'building') assert.ok(pack[item.id+'_contact']);
      }
    }
    assert.ok(key.split('/').reduce((node,k)=>node[k],packs.get(path)),item.file);
  }
});
