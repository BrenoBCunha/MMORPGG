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
  paint(10, 10, [0, 0, 0]);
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
