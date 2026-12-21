import assert from 'node:assert/strict';
import { test } from 'node:test';
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { toWorldDirection } from '../src/input/movement.ts';
import { GameSession, STEP_SECONDS } from '../src/simulation/game-session.ts';

const { speed, radius, spawn } = prototype.player;
const limit = prototype.ground.halfSize - radius;
const azimuth = (prototype.camera.azimuthDegrees * Math.PI) / 180;

function closeTo(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `Esperado ${expected}, obtido ${actual}`);
}

test('nasce no ponto configurado e permanece parado sem entrada', () => {
  const session = new GameSession();
  const initial = session.snapshot();
  const idle = session.step({ x: 0, z: 0 });

  assert.equal(initial.x, spawn.x);
  assert.equal(initial.z, spawn.z);
  assert.equal(initial.moving, false);
  assert.deepEqual(idle, initial);
});

test('percorre a distância configurada em um segundo de simulação', () => {
  const session = new GameSession();
  for (let tick = 0; tick < prototype.simulationHz; tick++) {
    session.step({ x: 1, z: 0 });
  }

  const player = session.snapshot();
  closeTo(player.x - spawn.x, speed);
  closeTo(player.z - spawn.z, 0);
  closeTo(player.heading, Math.PI / 2);
  assert.equal(player.moving, true);
});

test('movimento diagonal mantém a mesma velocidade que o axial', () => {
  const player = new GameSession().step(toWorldDirection(1, 1, azimuth));
  closeTo(Math.hypot(player.x - spawn.x, player.z - spawn.z), speed * STEP_SECONDS);
});

test('mantém o avatar dentro do chão nos quatro limites', () => {
  for (const sign of [-1, 1]) {
    const session = new GameSession();

    for (let tick = 0; tick < 200; tick++) {
      session.step({ x: sign, z: sign });
    }

    assert.equal(session.snapshot().x, sign * limit);
    assert.equal(session.snapshot().z, sign * limit);
    assert.equal(session.snapshot().moving, false);
  }
});

test('desliza paralelamente à borda quando apenas um eixo está bloqueado', () => {
  const session = new GameSession();
  for (let tick = 0; tick < 200; tick++) {
    session.step({ x: 1, z: 0 });
  }

  const previous = session.snapshot();
  const player = session.step({ x: 1, z: 1 });
  assert.equal(player.x, previous.x);
  assert.ok(player.z > previous.z);
  assert.equal(player.moving, true);
});

test('publica um snapshot por passo e preserva a direção após soltar as teclas', () => {
  const session = new GameSession();
  const initial = session.snapshot();
  const moved = session.step({ x: 0, z: -1 });
  const stopped = session.step({ x: 0, z: 0 });

  assert.equal(initial.z, spawn.z);
  assert.ok(moved.z < initial.z);
  assert.equal(stopped.z, moved.z);
  assert.equal(stopped.heading, moved.heading);
  assert.equal(stopped.moving, false);
});

test('W e D correspondem a cima e direita na câmera isométrica', () => {
  const forward = toWorldDirection(0, 1, azimuth);
  const right = toWorldDirection(1, 0, azimuth);
  const backward = toWorldDirection(0, -1, azimuth);
  const left = toWorldDirection(-1, 0, azimuth);

  closeTo(forward.x, -Math.SQRT1_2);
  closeTo(forward.z, -Math.SQRT1_2);
  closeTo(right.x, Math.SQRT1_2);
  closeTo(right.z, -Math.SQRT1_2);
  closeTo(backward.x, -forward.x);
  closeTo(backward.z, -forward.z);
  closeTo(left.x, -right.x);
  closeTo(left.z, -right.z);
});
