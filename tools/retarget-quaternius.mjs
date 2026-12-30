// Retarget offline da biblioteca Quaternius para personagens Mixamo.
import { readFileSync, writeFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { retargetMixamo } from './retarget-mixamo.mjs';

globalThis.ProgressEvent ??= class extends Event {};
const [, , sourcePath, targetPath, resultPath] = process.argv;
async function rig(path, stripAnimations = false) {
  const bytes = readFileSync(path);
  const end = 20 + bytes.readUInt32LE(12);
  const data = JSON.parse(bytes.toString('utf8', 20, end));
  const binary = bytes.subarray(end + 8);
  // Para o cálculo do apoio basta a geometria. O GLB de saída mantém os materiais.
  const sceneData = structuredClone(data);
  if (stripAnimations) delete sceneData.animations;
  for (const mesh of sceneData.meshes ?? []) for (const part of mesh.primitives) delete part.material;
  sceneData.buffers[0].uri = 'data:application/octet-stream;base64,' + binary.toString('base64');
  const { scene, animations, parser } = await new GLTFLoader().parseAsync(JSON.stringify(sceneData), '');
  const bones = [];
  scene.traverse((node) => {
    const index = parser.associations.get(node)?.nodes;
    if (index !== undefined) bones[index] = node;
  });
  return { scene, data, binary, bones, animations };
}

const source = await rig(sourcePath);
const target = await rig(targetPath, true);
if (!target.data.nodes.some(node => /^mixamorig:?Hips$/.test(node.name))) {
  throw Error('Esperado esqueleto Mixamo com Hips.');
}
writeFileSync(resultPath, retargetMixamo(source, target));
