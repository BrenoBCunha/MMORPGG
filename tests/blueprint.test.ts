import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertPlan } from '../tools/blueprint.ts';

function plan() {
  const pixels = new Uint8ClampedArray(32 * 32 * 4).fill(255);
  const paint = (x: number, y: number, rgb: number[]) => pixels.set(rgb, (y * 32 + x) * 4);
  paint(16, 16, [0, 0, 255]);
  return { pixels, paint };
}

test('converte a planta em coordenadas centradas, unindo pixels em caixas e saídas', () => {
  const { pixels, paint } = plan();
  for (let y = 10; y < 12; y++) {
    for (let x = 13; x < 19; x++) paint(x, y, [255, 0, 0]);
  }
  paint(15, 0, [255, 255, 0]);
  const region = convertPlan(32, pixels, 0.38);
  assert.deepEqual(region.objects, [{ id: 'bloco-1', x: 0, z: -5, width: 6, depth: 2, height: 1.5 }]);
  assert.equal(region.spawns[0]?.x, 0.5);
  assert.equal(region.exits[0]?.z, -15.5);
  assert.equal(region.exits[0]?.enabled, false);
});

test('rejeita plantas ambíguas, transparências e tamanhos inválidos', () => {
  const { pixels, paint } = plan();
  assert.throws(() => convertPlan(30, pixels, 0.38), /quadrada/);
  paint(16, 16, [255, 255, 255]);
  assert.throws(() => convertPlan(32, pixels, 0.38), /azul/);
  paint(16, 16, [0, 0, 255]);
  paint(10, 10, [0, 0, 255]);
  assert.throws(() => convertPlan(32, pixels, 0.38), /azul/);
  paint(10, 10, [1, 2, 3]);
  assert.throws(() => convertPlan(32, pixels, 0.38), /coluna 11, linha 11/);
  paint(10, 10, [255, 255, 255, 0]);
  assert.throws(() => convertPlan(32, pixels, 0.38), /transparência/);
});

test('rejeita blocos em L com o recuo de qualquer lado', () => {
  for (const x of [10, 11]) {
    const { pixels, paint } = plan();
    paint(10, 10, [255, 0, 0]);
    paint(11, 10, [255, 0, 0]);
    paint(x, 11, [255, 0, 0]);
    assert.throws(() => convertPlan(32, pixels, 0.38), /retângulos/);
  }
});

import { drawPilot } from '../tools/pilot.ts';
import { palette } from '../tools/blueprint.ts';
import { loadRegion } from '../src/world/region.ts';

test('piloto permite cruzar a passagem e chegar à ruína, bloqueando rio e casas', () => {
  const pixels = new Uint8ClampedArray(64 * 64 * 4);
  drawPilot((kind, x, y, w, h) => {
    const rgb = parseInt(palette[kind].slice(1), 16);
    for (let row = y; row < y + h; row++) {
      for (let col = x; col < x + w; col++) {
        pixels.set([rgb >> 16, rgb >> 8 & 255, rgb & 255, 255], (row * 64 + col) * 4);
      }
    }
  });
  const data = convertPlan(64, pixels, 0.38);
  const { navigation, spawn } = loadRegion(data, 0.38);
  assert.equal(data.terrain?.[20]?.[10], 'f');
  assert.equal(navigation.isWalkable({ x: -10, z: 2 }), false);
  assert.equal(navigation.isWalkable({ x: -18, z: 9 }), false);
  assert.ok(navigation.route(spawn, { x: 18, z: -21 }));
  assert.throws(() => loadRegion({ ...data, terrain: ['?'] }, 0.38), /Grade/);
});
