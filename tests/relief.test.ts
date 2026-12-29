import assert from 'node:assert/strict';
import test from 'node:test';
import { heightfield } from '../src/simulation/heightfield.js';
import { villageRelief } from '../src/data/regions/relief.js';
import { layout, villageData, villageNavigation, villageStart } from '../src/data/regions/village.js';
import placements from '../src/data/regions/village.json' with { type: 'json' };

test('Amostras seguem os dois triângulos, inclusive a diagonal e a borda', () => {
  const field = heightfield(1, 1, 1, (x: number, z: number) => (x === 1 && z === 1 ? 1 : 0));
  assert.equal(field.height(0.25, 0.25), 0);
  assert.equal(field.height(0.75, 0.25), 0);
  assert.equal(field.height(0.75, 0.75), 0.5);
  assert.equal(field.height(1, 1), 1);
  assert.equal(field.slope(0.1, 0.2), 0);
  assert.ok(field.slope(0.8, 0.7) > 54);
  assert.deepEqual(field.barriers(35), [{ x: 0.5, z: 0.5, width: 1, depth: 1 }]);
});

for (const [mode, range] of Object.entries({ O: 0, A: 6, B: 12, C: 20 })) {
  test('Pinávia ' + mode + ' preserva patamares e rotas', () => {
    const field = villageRelief(mode, 35);
    assert.ok(Math.abs(field.max - field.min - range) < 1e-5);
    const data = villageData();
    const land = range ? { ...data, objects: data.objects.filter((o) => o.kind !== 'water') } : data;
    const { nav } = villageNavigation(land, [], field.blocks);
    for (let z = -63; z <= 63; z++) if (Math.abs(z - 10) > 3) assert.ok(!nav.isWalkable({ x: 29.5, z }));
    for (const { x, z } of placements.arch) assert.equal(field.height(x, z), field.height(x + 0.2, z + 0.2));
    for (const [id, x, z, w, d] of layout as [string, number, number, number, number, number][]) {
      const center = placements.arch.find((m) => m.id === id) ?? { x: 13.6, z: 5.3 };
      const y = field.height(center.x, center.z);
      for (const sign of [-1, 1])
        for (const side of [-1, 1])
          assert.ok(Math.abs(y - field.height(x + (sign * w) / 2, z + (side * d) / 2)) < 0.001, id);
    }
    if (range) {
      assert.ok(field.height(-40, -27) > field.height(-40, -20));
      assert.equal(field.slope(29.5, 10), 0);
      assert.ok(field.blocks.every(({ width }: { width: number }) => width > 0));
      assert.ok(field.terrain(29.5, 10) < 0 && field.height(29.5, 10) > 0);
      for (let z = -112; z <= 112; z++) {
        assert.ok(field.terrain(29.5, z) < 0);
        assert.ok(field.terrain(26, z) > 0 && field.terrain(33, z) > 0);
      }
    }
    for (const point of [...placements.access, data.bridge, { x: 34, z: 10 }]) {
      assert.ok(nav.isWalkable(point));
      const end = nav.route(villageStart, point)?.at(-1);
      assert.ok(end && Math.hypot(end.x - point.x, end.z - point.z) < 1e-5);
    }
    if (mode === 'B') {
      const block = field.blocks.find((b) => b.x < 23 && Math.abs(b.z) < 55)!;
      assert.ok(block && !nav.isWalkable(block));
      const end = nav.route(villageStart, block)?.at(-1);
      assert.ok(end && nav.isWalkable(end));
      assert.deepEqual(field.blocks, villageRelief(mode, 35).blocks);
      assert.ok(field.barriers(15).length > field.blocks.length);
    }
  });
}
