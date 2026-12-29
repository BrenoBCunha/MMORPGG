import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hybrid, placements, stations } from '../src/data/regions/hybrid.ts';
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { GameSession } from '../src/simulation/game-session.ts';
import { loadRegion } from '../src/world/region.ts';

const region = loadRegion(hybrid, prototype.player.radius);

test('laboratório separa os 48 sprites dos volumes físicos', () => {
  assert.equal(hybrid.halfSize, 16);
  assert.deepEqual(Object.values(placements).map(list => list.length), [1, 1, 5, 5, 12, 24]);
  assert.equal(region.data.objects.length, 12);
  for (const item of region.data.objects) {
    assert.equal(region.navigation.isWalkable(item), false, item.id);
    const start = { x: item.x, z: item.z + item.depth / 2 + 1 };
    assert.ok(region.navigation.isWalkable(start));
    assert.ok(region.navigation.move(start, item).z >= item.z + item.depth / 2 + prototype.player.radius - 1e-5);
  }
  for (const [x, z] of [...placements.Fern, ...placements.Grass]) {
    assert.ok(region.navigation.isWalkable({ x, z }), [x, z].join(','));
  }
});

test('A* percorre os doze pontos e contorna as casas sem entrar nos volumes', () => {
  const session = new GameSession(region);
  assert.equal(stations.length, 12);
  for (const p of [...stations, stations[1]!, stations[3]!, stations[6]!, stations[8]!]) {
    assert.ok(session.moveTo(p));
    for (let tick = 0; tick < 500 && session.destination(); tick++) {
      assert.ok(region.navigation.isWalkable(session.step({ x: 0, z: 0 })));
    }
    assert.equal(session.snapshot().x, p.x);
    assert.equal(session.snapshot().z, p.z);
  }
});
