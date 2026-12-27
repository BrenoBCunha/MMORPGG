import { test } from 'node:test';
import assert from 'node:assert/strict';
import pinavia from '../src/data/regions/pinavia.json' with { type: 'json' };
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { landscape } from '../src/rendering/landscape.ts';
import { pineCrown } from '../src/rendering/pine.ts';
import { ContactMap } from '../src/rendering/contact.ts';
import { loadRegion } from '../src/world/region.ts';

test('a sombra mais forte prevalece sem somar manchas sob plantas vizinhas', () => {
  const contact = new ContactMap(2);
  contact.shade(0, 0, 1, 0.42);
  const first = Array.from(contact.texture.image.data!);
  for (let i = 0; i < 10; i++) contact.shade(0, 0, 1, 0.35);
  assert.deepEqual(Array.from(contact.texture.image.data!), first);
  assert.ok(Math.min(...first) >= 147);
});

test('as três copas têm relevo radial, alturas normalizadas e normais orientadas para cima', () => {
  for (const variant of [0, 1, 2]) {
    const crown = pineCrown(variant);
    crown.computeBoundingBox();
    const { min, max } = crown.boundingBox!;
    assert.ok(min.x < -0.16 && min.z < -0.16 && max.x > 0.16 && max.z > 0.16);
    assert.ok(min.y > 0.1 && max.y === 1);
    const normal = crown.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0);
  }
});

test('a faixa externa cobre os cantos em 32:9 no zoom mínimo sem alterar a navegação', () => {
  const copy = structuredClone(pinavia);
  const scenery = landscape(copy);
  assert.deepEqual(copy, pinavia);
  const { viewHeight, minZoom, elevationDegrees } = prototype.camera;
  const span =
    ((viewHeight / (2 * minZoom)) * (32 / 9 + 1 / Math.sin((elevationDegrees * Math.PI) / 180))) /
    Math.SQRT2;
  const pad = scenery.ground.halfSize - pinavia.halfSize;
  assert.ok(pad > span + 1);
  assert.deepEqual(
    scenery.ground.terrain!.slice(pad, -pad).map((row) => row.slice(pad, -pad)),
    pinavia.terrain,
  );
  assert.deepEqual(scenery.pines, landscape(copy).pines);
  const { navigation, trees } = loadRegion(copy, prototype.player.radius);
  copy.forest.borderWidth = 0;
  assert.deepEqual(trees, loadRegion(copy, prototype.player.radius).trees);
  assert.equal(landscape(copy).ground, copy);
  assert.equal(navigation.isWalkable({ x: -65, z: -28 }), false);
  assert.ok(scenery.pines.length > 0);
  for (const tree of scenery.pines) {
    assert.ok(Math.max(Math.abs(tree.x), Math.abs(tree.z)) > pinavia.halfSize);
    assert.equal(
      scenery.ground.terrain![Math.floor(tree.z) + scenery.ground.halfSize]![
        Math.floor(tree.x) + scenery.ground.halfSize
      ],
      'f',
    );
  }
});

test('rio e três vias continuam além das saídas bloqueadas', () => {
  const { ground, objects } = landscape(pinavia);
  const water = objects.filter((o) => o.kind === 'water');
  assert.equal(water[0]!.z - water[0]!.depth / 2, -ground.halfSize);
  assert.equal(water[1]!.z + water[1]!.depth / 2, ground.halfSize);
  for (const { x, z, enabled } of pinavia.exits) {
    assert.equal(enabled, false);
    const column = Math.floor(x) + ground.halfSize + (Math.abs(x) > 63 ? Math.sign(x) : 0);
    const row = Math.floor(z) + ground.halfSize + (Math.abs(z) > 63 ? Math.sign(z) : 0);
    assert.equal(ground.terrain![row]![column], 'r');
  }
});
