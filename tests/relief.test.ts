import assert from 'node:assert/strict';
import test from 'node:test';
import { heightfield } from '../src/simulation/heightfield.js';
import { villageRelief } from '../src/data/regions/relief.js';
import { villageData, villageNavigation, villageStart } from '../src/data/regions/village.js';
import placements from '../src/data/regions/village.json' with { type: 'json' };

test('Amostras seguem os dois triângulos, inclusive a diagonal e a borda', () => {
  const field = heightfield(1, 1, 1, (x: number, z: number) => x === 1 && z === 1 ? 1 : 0);
  assert.equal(field.height(.25, .25), 0);
  assert.equal(field.height(.75, .25), 0);
  assert.equal(field.height(.75, .75), .5);
  assert.equal(field.height(1, 1), 1);
  assert.equal(field.slope(.1, .2), 0);
  assert.ok(field.slope(.8, .7) > 54);
  assert.deepEqual(field.barriers(35), [{ x: .5, z: .5, width: 1, depth: 1 }]);
});

for (const [mode, range] of Object.entries({ O: 0, A: 3, B: 6, C: 10 })) {
  test('Pinávia ' + mode + ' preserva patamares e rotas', () => {
    const field = villageRelief(mode, 35);
    assert.ok(Math.abs(field.max - field.min - range) < 1e-5);
    const data = villageData();
    const { nav } = villageNavigation(data, [], field.blocks);
    for (const building of placements.arch) assert.equal(field.height(building.x, building.z), 0);
    for (const point of [...placements.access, data.bridge, { x: 34, z: 10 }]) {
      assert.ok(nav.isWalkable(point));
      const end = nav.route(villageStart, point)?.at(-1);
      assert.ok(end && Math.hypot(end.x - point.x, end.z - point.z) < 1e-5);
    }
    if (mode === 'B') {
      const block = field.blocks[0]!;
      assert.ok(block && !nav.isWalkable(block));
      const end = nav.route(villageStart, block)?.at(-1);
      assert.ok(end && nav.isWalkable(end));
      assert.deepEqual(field.blocks, villageRelief(mode, 35).blocks);
      assert.ok(field.barriers(15).length > field.blocks.length);
    }
  });
}
