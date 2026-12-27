import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AnimationMixer, Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import pinavia from '../src/data/regions/pinavia.json' with { type: 'json' };
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { loadRegion } from '../src/world/region.ts';
import { ContactMap } from '../src/rendering/contact.ts';
import { roofRepeats } from '../src/rendering/roof.ts';

test('os seis barris ficam fora das casas, livres das portas e sólidos', () => {
  const barrels = pinavia.objects.filter((o) => o.kind === 'barrel');
  const { navigation } = loadRegion(pinavia, prototype.player.radius);
  assert.equal(barrels.length, 6);
  for (const b of barrels) {
    assert.equal(navigation.isWalkable(b), false);
    const house = pinavia.objects.find((o) => 'barril-' + o.id === b.id)!;
    assert.ok(b.z - b.depth / 2 > house.z + house.depth / 2 + 0.1);
    assert.ok(Math.abs(house.x - b.x) > b.width / 2 + 1);
    for (const o of pinavia.objects.filter((o) => o !== b)) {
      assert.ok(
        Math.abs(o.x - b.x) >= (o.width + b.width) / 2 || Math.abs(o.z - b.z) >= (o.depth + b.depth) / 2,
      );
    }
  }
});

test('densidade das telhas se mantém quando a cobertura dobra de tamanho', () => {
  const a = roofRepeats(8, 1.5, 6),
    b = roofRepeats(16, 3, 12);
  assert.equal((a.x * 23) / 8, 24);
  assert.ok(b.equals(a.multiplyScalar(2)));
});

test('contato escurece a base no quadrante correto e preserva o terreno distante', () => {
  const map = new ContactMap(4);
  map.shade(1, -2, 0.8, 0.9);
  const { data, width } = map.texture.image;
  assert.ok(data);
  assert.ok(data[48 * width + 40]! < 60);
  assert.equal(data[16 * width + 40], 255);
  assert.equal(data[48 * width + 24], 255);
});

test('anão mantém apoio no chão, ciclos fechados e deslocamento horizontal a cargo da simulação', async () => {
  const bytes = readFileSync(new URL('../src/assets/dwarf.glb', import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const data = JSON.parse(bytes.toString('utf8', 20, end));
  // O teste Node usa a malha real sem precisar de um decodificador de PNG.
  delete data.meshes[0].primitives[0].material;
  const json = Buffer.from(JSON.stringify(data).padEnd(end - 20, ' '));
  json.copy(bytes, 20);
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const mixer = new AnimationMixer(scene);
  for (const name of ['Idle', 'Run']) {
    const clip = animations.find((c) => c.name === name)!;
    assert.ok(clip);
    const action = mixer.clipAction(clip).play();
    const pelvis = scene.getObjectByName('pelvis')!;
    const bases: number[] = [];
    mixer.setTime(0);
    const start = pelvis.position.clone();
    for (let i = 0; i <= Math.round(clip.duration * 30); i++) {
      mixer.setTime(i / 30);
      const box = new Box3().setFromObject(scene, true);
      bases.push(box.min.y);
      assert.ok(
        Math.abs(pelvis.position.x - start.x) < 1e-5 && Math.abs(pelvis.position.y - start.y) < 1e-5,
      );
    }
    assert.ok(
      Math.min(...bases) > -0.002 && Math.max(...bases) < 0.04,
      name + ' ' + [Math.min(...bases), Math.max(...bases)],
    );
    if (name === 'Run') assert.ok(Math.max(...bases) > 0.01);
    for (const track of clip.tracks) {
      const size = track.getValueSize();
      for (let i = 0; i < size; i++)
        assert.ok(
          Math.abs(track.values[i]! - track.values[track.values.length - size + i]!) < 0.001,
          track.name,
        );
    }
    action.stop();
  }
});
