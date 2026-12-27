import vale from "../src/data/regions/vale.json" with { type: "json" };
import assert from 'node:assert/strict';
import { test } from 'node:test';
import field from '../src/data/regions/campo-teste.json' with { type: 'json' };
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { GameSession } from '../src/simulation/game-session.ts';
import { loadRegion, nearbyExit } from '../src/world/region.ts';
import { field as fixture } from './field.ts';

const radius = prototype.player.radius;

test('o JSON ativo define uma região válida e todos os pontos de início estão livres', () => {
  const session = new GameSession(loadRegion(field, radius));
  const start = field.spawns.find(spawn => spawn.id === field.start);
  assert.ok(start);
  assert.equal(session.snapshot().x, start.x);
  assert.equal(session.snapshot().z, start.z);
});

test('mudar o JSON muda o início, a direção, as barreiras e o limite da sessão', () => {
  const data = structuredClone(fixture.data);
  data.halfSize = 10;
  data.start = 'leste';
  data.spawns.push({ id: 'leste', x: 5, z: 1, headingDegrees: 90 });
  data.objects = [{ id: 'casa', x: 2, z: 1, width: 2, depth: 2, height: 2 }];
  const session = new GameSession(loadRegion(data, radius));
  assert.deepEqual(session.snapshot(), { x: 5, z: 1, heading: Math.PI / 2, moving: false });
  assert.equal(session.moveTo({ x: 2, z: 1 }), true);
  assert.equal(session.moveTo({ x: 0, z: -4 }), true);
  session.moveTo({ x: 30, z: 1 });
  assert.equal(session.destination()?.x, 10 - radius);
});

test('a saída futura limita clique e teclado e tem aviso de proximidade', () => {
  const gate = { id: 'norte', name: 'Norte', enabled: false, x: 0, z: -15.5, width: 4, depth: 1, height: 1 };
  const region = loadRegion({ ...fixture.data, objects: [], exits: [gate] }, radius);
  const session = new GameSession(region);
  assert.equal(nearbyExit([gate], session.snapshot()), undefined);
  assert.equal(session.moveTo(gate), true);
  for (let tick = 0; tick < 100; tick++) session.step({ x: 0, z: -1 });
  assert.ok(Math.abs(session.snapshot().z - (-15 + radius)) < 0.00001);
  assert.equal(nearbyExit([gate], session.snapshot()), gate);
  assert.throws(() => loadRegion({ ...region.data, exits: [{ ...gate, enabled: true }] }, radius), /enabled/);
});

test('rejeita versão incompatível, referências quebradas e IDs duplicados', () => {
  const data = fixture.data;
  assert.throws(() => loadRegion({ ...data, schemaVersion: 2 }, radius), /Versão/);
  assert.throws(() => loadRegion({ ...data, start: 'inexistente' }, radius), /start/);
  assert.throws(() => loadRegion({ ...data, objects: [...data.objects, ...data.objects] }, radius), /repetido/);
});

test('rejeita dimensões inválidas, objetos fora da região e início sem espaço para o jogador', () => {
  const data = fixture.data;
  const wall = data.objects[0]!;
  for (const changes of [{ width: 0 }, { depth: -2 }, { x: 16 }, { z: NaN }]) {
    assert.throws(() => loadRegion({ ...data, objects: [{ ...wall, ...changes }] }, radius));
  }
  for (const z of [-3, 15.8]) {
    assert.throws(() => loadRegion({ ...data, spawns: [{ ...fixture.spawn, z }] }, radius), /início/);
  }
});

test('Vale permite chegar à ruína sem atravessar casas, árvores e rochas', () => {
  const { navigation, spawn } = loadRegion(vale, radius);
  assert.ok(navigation.route(spawn, { x: 18, z: -21 }));
  for (const item of vale.objects) assert.equal(navigation.isWalkable(item), false);
});

import pinavia from '../src/data/regions/pinavia.json' with { type: 'json' };

test('Pinávia mantém o sentinela livre e as três saídas acessíveis e bloqueadas', () => {
  const {navigation,spawn} = loadRegion(pinavia, radius);
  assert.equal(pinavia.halfSize,64);
  assert.equal(pinavia.exits.length,3);
  assert.deepEqual([spawn.x,spawn.z],[17.5,20.5]);
  for (const item of [...pinavia.objects,...pinavia.exits]) {
    assert.equal(navigation.isWalkable(item),false,item.id);
  }
  for (const exit of pinavia.exits) {
    assert.equal(exit.enabled,false);
    const near = {x:exit.x*.98,z:exit.z*.98};
    assert.deepEqual(navigation.route(spawn,near)?.at(-1), near, exit.name);
  }
});

test('A travessia de Pinávia passa pela ponte entre os trechos do córrego', () => {
  const {navigation} = loadRegion(pinavia,radius);
  assert.equal(navigation.isWalkable({x:29.5,z:0}),false);
  assert.equal(navigation.isWalkable({x:29.5,z:14}),false);
  assert.deepEqual(navigation.route({x:26,z:10},{x:34,z:10}),[{x:34,z:10}]);
});

test('a taiga é reproduzível, com troncos sólidos e longe das estradas', () => {
  const {trees, navigation} = loadRegion(pinavia,radius);
  assert.ok(trees.length > 500);
  assert.deepEqual(loadRegion(pinavia,radius).trees,trees);
  for (const tree of trees) {
    assert.equal(navigation.isWalkable(tree),false);
    assert.notEqual(pinavia.terrain[Math.floor(tree.z+64)]![Math.floor(tree.x+64)],'r');
  }
  assert.throws(()=>loadRegion({...pinavia,forest:{...pinavia.forest,spacing:0}},radius),/floresta/);
});

test('sentinela alcança as três passagens por clique, inclusive cruzando a ponte', () => {
  const region = loadRegion(pinavia,radius);
  const session = new GameSession(region);
  for(const exit of pinavia.exits){
    assert.ok(session.moveTo(exit));
    for(let i=0;session.destination() && i<1500;i++){
      const position=session.step({x:0,z:0});
      assert.ok(region.navigation.isWalkable(position));
    }
    assert.equal(session.destination(),null);
    assert.equal(nearbyExit(pinavia.exits,session.snapshot()),exit);
  }
});
