// Uso offline com os GLBs indicados em docs/PIPELINE_3D.md. O arquivo de
// saída preserva a malha, o skin, o atlas e os outros clipes do F14.
import { readFileSync, writeFileSync } from 'node:fs';
import { Box3, Quaternion } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// O FileLoader do Three usa ProgressEvent também ao abrir URIs locais no Node.
globalThis.ProgressEvent ??= class extends Event {};
const [, , sourcePath, targetPath, resultPath] = process.argv;
async function rig(path) {
  const bytes = readFileSync(path);
  const end = 20 + bytes.readUInt32LE(12);
  const data = JSON.parse(bytes.toString('utf8', 20, end));
  const binary = bytes.subarray(end + 8);
  // Para o cálculo do apoio basta a geometria. O GLB de saída mantém os materiais.
  const sceneData = structuredClone(data);
  for (const mesh of sceneData.meshes) for (const part of mesh.primitives) delete part.material;
  sceneData.buffers[0].uri = 'data:application/octet-stream;base64,' + binary.toString('base64');
  const { scene } = await new GLTFLoader().parseAsync(JSON.stringify(sceneData), '');
  const bones = data.nodes.map((n) => scene.getObjectByName(n.name.replaceAll('.', '')));
  const tracks = (name) => {
    const clip = data.animations.find((a) => a.name === name);
    return clip.channels.map(({ target, sampler }) => {
      const accessor = data.accessors[clip.samplers[sampler].output];
      const view = data.bufferViews[accessor.bufferView];
      if (view.byteStride || accessor.componentType !== 5126) throw Error('Esperados floats contíguos');
      const width = target.path === 'rotation' ? 4 : 3;
      const values = new Float32Array(
        bytes.buffer,
        binary.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0),
        accessor.count * width,
      );
      const property = { translation: 'position', rotation: 'quaternion', scale: 'scale' }[target.path];
      return { bone: bones[target.node], property, values, width, count: accessor.count };
    });
  };
  function frame(tracks, i) {
    for (const { bone, property, width, values } of tracks) bone[property].fromArray(values, i * width);
    scene.updateMatrixWorld(true);
  }
  return { scene, bytes, tracks, frame };
}
const source = await rig(sourcePath),
  target = await rig(targetPath);
const mapping = { hips: 'pelvis', spine: 'spine', chest: 'chest', head: 'head' };
for (const side of ['l', 'r']) {
  for (const [from, to] of Object.entries({
    upperarm: 'upper_arm',
    lowerarm: 'forearm',
    hand: 'hand',
    upperleg: 'thigh',
    lowerleg: 'shin',
    foot: 'foot',
    toes: 'toes',
  })) {
    mapping[from + side] = to + side.toUpperCase();
  }
}
const rotation = (bone) => bone.getWorldQuaternion(new Quaternion());
const idle = target.tracks('Idle').map((t) => ({ ...t, values: t.values.slice() }));
// Para a corrida, use as pernas da pose neutra, pois o repouso já tem um pé avançado.
const legs = new Map();
for (const [from, to] of Object.entries(mapping)) {
  if (!/leg|toes|foot/.test(from)) continue;
  const a = source.scene.getObjectByName(from),
    b = target.scene.getObjectByName(to);
  legs.set(b, rotation(a).invert().multiply(rotation(b)));
}
target.frame(idle, 0);
source.frame(source.tracks('Idle'), 0);
// Transfere deltas no espaço do modelo. As poses de referência têm aberturas
// diferentes nos braços e eixos locais diferentes em cada osso.
const corrections = new Map(
  Object.entries(mapping).map(([from, to]) => {
    const a = source.scene.getObjectByName(from),
      b = target.scene.getObjectByName(to);
    return [b, { a, offset: rotation(a).invert().multiply(rotation(b)) }];
  }),
);
const pelvis = target.scene.getObjectByName('pelvis');
const hips = source.scene.getObjectByName('hips');
const rest = pelvis.position.clone();
for (const name of ['Run', 'Idle']) {
  const src = source.tracks(name),
    dst = target.tracks(name).filter((t) => t.count > 2);
  const frames = src[0].count;
  if ([...src, ...dst].some((t) => t.count !== frames)) throw Error('Amostragens incompatíveis');
  const floor = [];
  for (let i = 0; i < frames; i++) {
    source.frame(src, i);
    target.frame(idle, 0);
    target.scene.traverse((b) => {
      const link = corrections.get(b);
      if (link)
        b.quaternion.copy(
          rotation(b.parent)
            .invert()
            .multiply(rotation(link.a))
            .multiply(name === 'Run' ? (legs.get(b) ?? link.offset) : link.offset),
        );
    });
    pelvis.position.copy(rest);
    target.scene.updateMatrixWorld(true);
    floor.push(-new Box3().setFromObject(target.scene, true).min.y);
    for (const { bone, property, width, values } of dst) {
      if (property !== 'quaternion') continue;
      const q = bone.quaternion.clone();
      if (i && q.dot(new Quaternion().fromArray(values, (i - 1) * width)) < 0)
        q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(values, i * width);
    }
  }
  const motion = src.find((t) => t.bone === hips && t.property === 'position').values;
  const vertical = dst.find((t) => t.bone === pelvis && t.property === 'position').values;
  for (let i = 0; i < frames; i++) {
    // O eixo local Z da pelve aponta para cima. Mantém o apoio da passada
    // e uma fase aérea curta, sem transferir o deslocamento horizontal.
    const lift = name === 'Run' ? Math.max(0, (motion[i * 3 + 1] - motion[1]) * 0.28) : 0;
    const offset = floor[i] + lift;
    rest
      .clone()
      .setZ(rest.z + offset)
      .toArray(vertical, i * 3);
  }
  for (const { values, width } of dst) values.set(values.slice(0, width), (frames - 1) * width);
}
writeFileSync(resultPath, target.bytes);
