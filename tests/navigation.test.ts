import { field as region } from './field.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { GameSession, STEP_SECONDS } from '../src/simulation/game-session.ts';
import { NavigationMap } from '../src/simulation/navigation.ts';

const { halfSize } = region.data;
const { radius, speed } = prototype.player;
const wall = { x: 0, z: -4, width: 5, depth: 1.5 };
const field = new NavigationMap(halfSize, radius, [wall]);
const idle = { x: 0, z: 0 };

test('um deslocamento longo para antes da parede e considera o raio do avatar', () => {
  const contact = field.move({ x: 0, z: 0 }, { x: 0, z: -10 });
  const nearEdge = wall.z + wall.depth / 2 + radius;
  assert.equal(contact.x, 0);
  assert.ok(contact.z >= nearEdge && contact.z < nearEdge + 0.00001);

  const reverse = field.move({ x: 0, z: -10 }, { x: 0, z: 0 });
  const farEdge = wall.z - wall.depth / 2 - radius;
  assert.ok(reverse.z <= farEdge && reverse.z > farEdge - 0.00001);
});

test('na quina encostada, a diagonal conserva a componente paralela à parede', () => {
  const contact = field.move({ x: 0, z: 0 }, { x: 0, z: -4 });
  const slide = field.move(contact, { x: 0.15, z: contact.z - 0.15 });
  assert.equal(slide.x, 0.15);
  assert.equal(slide.z, contact.z);
});

test('em campo livre o clique vai direto ao ponto escolhido', () => {
  assert.deepEqual(field.route({ x: 0, z: 0 }, { x: 2, z: 1 }), [{ x: 2, z: 1 }]);
});

test('escolhe o desvio mais curto entre as quinas livres da parede', () => {
  const start = { x: 1.8, z: 0 };
  const end = { x: 1.8, z: -8 };
  const route = field.route(start, end);
  assert.ok(route && route.length > 1);
  assert.deepEqual(route.at(-1), end);
  assert.ok(route.slice(0, -1).every(({ x }) => x >= wall.width / 2 + radius));

  let previous = start;
  for (const point of route) {
    assert.deepEqual(field.move(previous, point), point);
    previous = point;
  }
});

test('a sessão contorna o obstáculo e chega sem atravessá-lo ou ultrapassar a velocidade', () => {
  const session = new GameSession(region);
  const destination = { x: 0, z: -7 };
  assert.equal(session.moveTo(destination), true);
  let passedCorner = false;

  for (let step = 0; step < 120 && session.destination(); step++) {
    const previous = session.snapshot();
    const current = session.step(idle);
    const { x, z } = current;
    assert.ok(Math.hypot(x - previous.x, z - previous.z) <= speed * STEP_SECONDS + 1e-9);

    if (z < wall.z + wall.depth / 2 + radius && z > wall.z - wall.depth / 2 - radius) {
      assert.ok(Math.abs(x) >= wall.width / 2 + radius);
      passedCorner = true;
    }
  }

  assert.equal(passedCorner, true);
  assert.equal(session.snapshot().x, destination.x);
  assert.equal(session.snapshot().z, destination.z);
  assert.equal(session.destination(), null);
});

test('clique na parede ou além dela alcança a face acessível e para', () => {
  const barrier = new NavigationMap(halfSize, radius, [{ ...wall, width: halfSize * 2 }]);
  for (const z of [-4, -7, -100]) {
    const session = new GameSession({ navigation: barrier, spawn: region.spawn });
    assert.equal(session.moveTo({ x: 2, z }), true);
    const target = { x: 2, z: wall.z + wall.depth / 2 + radius };
    assert.deepEqual(session.destination(), target);
    for (let i = 0; i < 60; i++) session.step(idle);
    assert.equal(session.destination(), null);
    assert.equal(session.snapshot().z, target.z);
    assert.equal(session.snapshot().moving, false);
  }
});

test('o lado mais próximo do clique pode exigir contornar a parede', () => {
  const route = field.route(idle, { x: 1, z: -4.7 });
  assert.deepEqual(route?.at(-1), { x: 1, z: wall.z - wall.depth / 2 - radius });
  assert.ok(route && route.length > 1);
});
