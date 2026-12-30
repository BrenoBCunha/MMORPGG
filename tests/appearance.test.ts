import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AnimationMixer, Box3, Group, SkinnedMesh, Vector3 } from 'three';
import { races } from '../src/rendering/avatar.ts';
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

// Durante o apoio, o recuo do mesmo vértice da sola deve compensar o avanço do jogador.
function checkFootSpeed(scene: Group, mixer: AnimationMixer, duration: number, scale: number, cadence: number) {
  const mesh = scene.getObjectByProperty('isSkinnedMesh', true);
  assert.ok(mesh instanceof SkinnedMesh);
  const vertices = mesh.geometry.getAttribute('position');
  const previous = new Map<number, Vector3>();
  const point = new Vector3();
  let total = 0;
  let contacts = 0;
  const frames = Math.round(duration * 120);
  const step = duration / frames;
  for (let frame = 0; frame <= frames; frame++) {
    mixer.setTime(frame * step);
    scene.updateMatrixWorld(true);
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) > 0.2) continue;
      mesh.getVertexPosition(i, point);
      const last = previous.get(i);
      if (last && last.y < 0.006 && point.y < 0.006) {
        const speed = (point.z - last.z) * scale * cadence / step;
        total += Math.abs(prototype.player.speed + speed);
        contacts++;
      }
      if (last) last.copy(point);
      else previous.set(i, point.clone());
    }
  }
  assert.ok(contacts > 0);
  assert.ok(total / contacts < prototype.player.speed * 0.25, 'Deslizamento: ' + total / contacts);
}

for (const race of ['dwarf', 'human', 'elf'] as const) {
  const url = new URL('../public/characters/' + race + '.glb', import.meta.url);
  test(race + ' preserva textura, apoio, ciclos e movimento horizontal da simulação', async () => {
    const bytes = readFileSync(url);
    const end = 20 + bytes.readUInt32LE(12);
    const data = JSON.parse(bytes.toString('utf8', 20, end));
    assert.deepEqual(data.animations.map((a: { name: string }) => a.name), ['Idle', 'Run']);
    assert.equal(data.images.length, 1);
    assert.equal(data.images[0].mimeType, 'image/png');
    assert.deepEqual(
      data.animations.map((clip: { channels: { target: { path: string; node: number } }[] }) =>
        clip.channels.filter(c => c.target.path === 'translation').map(c => data.nodes[c.target.node].name)),
      [['mixamorig:Hips'], ['mixamorig:Hips']],
    );
    const png = end + 8 + data.bufferViews[data.images[0].bufferView].byteOffset;
    assert.equal(bytes.readUInt32BE(png + 16), 256);
    assert.equal(bytes.readUInt32BE(png + 20), 256);
    // O teste Node usa a malha real sem precisar de um decodificador de PNG.
    delete data.meshes[0].primitives[0].material;
    const json = Buffer.from(JSON.stringify(data).padEnd(end - 20, ' '));
    json.copy(bytes, 20);
    const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    const mixer = new AnimationMixer(scene);
    let scale = 1;
    for (const name of ['Idle', 'Run']) {
      const clip = animations.find((c) => c.name === name)!;
      assert.ok(clip);
      const action = mixer.clipAction(clip).play();
      const pelvis = scene.getObjectByName('mixamorigHips')!;
      assert.ok(pelvis);
      const bases: number[] = [];
      mixer.setTime(0);
      const start = pelvis.position.clone();
      if (name === 'Idle') {
        const bounds = new Box3().setFromObject(scene, true);
        scale = races[race].height / (bounds.max.y - bounds.min.y);
      } else if (race !== 'dwarf') {
        checkFootSpeed(scene, mixer, clip.duration, scale, races[race].cadence);
      }
      for (let i = 0; i <= Math.round(clip.duration * 60); i++) {
        mixer.setTime(i / 60);
        const box = new Box3().setFromObject(scene, true);
        bases.push(box.min.y);
        assert.ok(
          Math.abs(pelvis.position.x - start.x) < 1e-5 && Math.abs(pelvis.position.z - start.z) < 1e-5,
        );
      }
      // A corrida tem fase aérea. O repouso deve manter contato contínuo.
      const clearance = name === 'Idle' ? 0.005 : 0.12;
      assert.ok(
        Math.min(...bases) > -0.005 && Math.max(...bases) < clearance,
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
}
