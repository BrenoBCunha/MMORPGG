import assert from 'node:assert/strict';
import test from 'node:test';
import { villageData, villageNavigation } from '../src/data/regions/village.js';
import plan from '../src/data/regions/village-plan.json' with { type: 'json' };
import placements from '../src/data/regions/village.json' with { type: 'json' };
import { loadRegion } from '../src/world/region.ts';
import prototype from '../src/data/prototype.json' with { type: 'json' };

test('Pinávia preserva a implantação e as entradas de M2.5.11', () => {
  const region = loadRegion(villageData(), prototype.player.radius);
  assert.equal(plan.plots.length, 6);
  assert.equal(placements.arch.length, 8);
  assert.equal(region.data.objects.filter((o) => o.id.startsWith('prop-')).length, 32);
  assert.equal(placements.access.length, 11);
  const { nav } = villageNavigation(region.data, []);
  for (const door of placements.access) assert.ok(nav.isWalkable(door), door.id);
  assert.ok(nav.isWalkable({ x: 17, z: 28.62 }));
  assert.deepEqual(region.data, villageData());
});
test('As árvores após o ajuste dos corredores definem a colisão', () => {
  const data = villageData();
  const { nav, trunks } = villageNavigation(data, [
    { x: 0, z: 0 },
    { x: 65, z: 0 },
  ]);
  assert.equal(trunks.length, 1);
  assert.equal(nav.isWalkable({ x: 0, z: 0 }), false);
});
