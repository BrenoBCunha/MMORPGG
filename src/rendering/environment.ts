import { tileRoof } from './roof.ts';
import { grain } from './terrain.ts';
import {
  Box3,
  BoxGeometry,
  ConeGeometry,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  Vector3,
  type Scene,
  type Material,
} from 'three';
import type { Occlusion } from './occlusion.ts';
import type { RegionObject } from '../world/region.ts';

const files = import.meta.glob<string>('../assets/environment/pinavia/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
});

// O GLB de Rob pode ser usado no desenvolvimento local, sem entrar no bundle público.
if (import.meta.env.DEV && import.meta.env.HAS_LOCAL_ROCK) {
  files['SM_RP2_Rock_2m_0.glb'] = '/local-assets/pinavia/SM_RP2_Rock_2m_0.glb';
}

if (import.meta.env.DEV && import.meta.env.HAS_LOCAL_STONE) {
  files['Stone_1.glb'] = '/local-assets/pinavia/Stone_1.glb';
}

export async function populate(
  scene: Scene,
  objects: RegionObject[],
  occlusion: Occlusion,
  bridge?: RegionObject,
) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const parts = new Map<string, Group>();

  await Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const name = path.split('/').pop()!.slice(0, -4);
      try {
        const { scene: part } = await loader.loadAsync(url);
        const bounds = new Box3().setFromObject(part);
        part.position.sub(bounds.getCenter(new Vector3()));
        part.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          for (const material of [node.material].flat()) {
            if (material.map) material.map.magFilter = NearestFilter;
            if (material.map) material.alphaTest = 0.4;
          }
        });
        const unit = new Group();
        unit.add(part);
        unit.scale.setScalar(1).divide(bounds.getSize(new Vector3()));
        parts.set(name, unit);
      } catch (error) {
        console.warn('Peça indisponível', name, error);
      }
    }),
  );

  const cube = new BoxGeometry();
  const surface = grain(4, 4);
  const materials = new Set<Material>();
  const stone = new DodecahedronGeometry(0.55);
  const roof = new ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
  const batches = new Map<number, Mesh[]>();
  const timber = 0x603925;
  const slate = 0x777471;

  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    name = '',
    geometry: import('three').BufferGeometry = cube,
  ) {
    const part = parts.get(name);
    if (part) {
      const copy = part.clone();
      copy.scale.multiply(new Vector3(w, h, d));
      copy.position.set(x, y, z);
      copy.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.castShadow = node.receiveShadow = true;
        const prepare = (material: Material) => {
          const copy = material.clone();
          if (name === 'roof_red' || name === 'roof_straw')
            tileRoof(copy, name === 'roof_straw', w, h, d);
          materials.add(copy);
          return copy;
        };
        node.material = Array.isArray(node.material)
          ? node.material.map(prepare)
          : prepare(node.material);
      });
      scene.add(copy);
      return;
    }
    const key = geometry.id * 0x1000000 + color;
    const batch = batches.get(key) ?? [];
    const mesh = new Mesh(
      geometry,
      batch[0]?.material ?? new MeshStandardMaterial({ color, map: surface, flatShading: true }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.updateMatrix();
    batch.push(mesh);
    batches.set(key, batch);
  }

  if (bridge) {
    const { x, z, width, depth } = bridge;
    for (let i = 0; i < 12; i++) {
      add(
        x + width * ((i + 0.5) / 12 - 0.5),
        bridge.height / 2,
        z,
        width / 12 - 0.018,
        bridge.height,
        depth,
        i % 2 ? 0x885638 : 0xa87042,
      );
    }
  }
  flush();
  objects.forEach(({ x, z, width: w, depth: d, height: h, kind }, i) => {
    switch (kind) {
      case 'barrel':
        add(x,h/2,z,w,h,d,timber,'barrel');
        break;
      case 'limit':
        add(
          x,
          h * 0.4,
          z,
          w,
          h,
          d,
          slate,
          parts.has('Stone_1') && (i % 2 || !parts.has('SM_RP2_Rock_2m_0'))
            ? 'Stone_1'
            : 'SM_RP2_Rock_2m_0',
          stone,
        );
        break;
      case 'tower':
      case 'well': {
        const tower = kind === 'tower';
        const floor = tower ? h * 0.55 : 0.9;
        if (tower) {
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              add(x + a * w * 0.4, floor / 2, z + b * d * 0.4, 0.54, floor, 0.54, timber);
          for (const y of [0.55, floor - 0.5]) {
            for (const a of [-1, 1]) {
              add(x, y, z + a * d * 0.4, w * 0.86, 0.32, 0.36, 0x975933);
              add(x + a * w * 0.4, y, z, 0.36, 0.32, d * 0.86, 0x975933);
            }
          }
        } else add(x, floor / 2, z, w * 0.8, floor, d * 0.8, slate);
        add(x, floor, z, w, 0.3, d, 0x975933);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            add(x + a * w * 0.42, floor + 1, z + b * d * 0.42, 0.24, 2, 0.24, timber);
        add(x, floor + 2.6, z, w * 1.12, 1.4, d * 1.12, 0x873d25, tower ? 'roof_straw' : '', roof);
        break;
      }
      case 'house':
      case 'shed': {
        const small = kind === 'shed';
        const wall = small ? 1.7 : 3.2;
        const top = small ? 1.2 : 2.7;
        const front = z + d / 2;
        add(x, wall / 2, z, w, wall, d, small ? 0x996438 : 0xe1be89);
        add(x, 0.27, z, w + 0.1, 0.54, d + 0.1, slate);
        add(x, wall - 0.19, z, w + 0.15, 0.22, d + 0.15, timber);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            add(x + a * (w / 2 - 0.1), wall / 2, z + b * (d / 2 - 0.1), 0.38, wall, 0.38, timber);
        add(
          x,
          wall + top / 2 - 0.09,
          z,
          w + 1,
          top,
          d + 1,
          i % 2 ? 0xa84e35 : 0xb28b4e,
          i % 2 ? 'roof_red' : 'roof_straw',
          roof,
        );
        add(x, wall * 0.37, front, 1.45, wall * 0.74, 0.36, timber, 'door_wood');
        if (!small) {
          for (const a of [-1, 1]) {
            add(x + a * w * 0.29, 1.65, front + 0.07, 1.45, 1.35, 0.24, 0x394342, 'window_square');
            const side = z + a * d * 0.25;
            add(x + w / 2, 1.65, side, 0.14, 1.3, 1.2, 0x394342);
            add(x + w / 2 + 0.1, 1.65, side, 0.12, 1.4, 0.1, timber);
            for (const y of [0.98, 1.65, 2.32]) add(x + w / 2 + 0.1, y, side, 0.16, 0.12, 1.42, timber);
          }
          add(x + w * 0.31, wall + 1, z - 0.9, 1, 4, 1, slate, 'chimney');
        }
        break;
      }
      default:
        return;
    }
    flush(objects[i]);
  });

  function flush(object?: RegionObject) {
    for (const group of batches.values()) {
      const first = group[0]!;
      [first.material].flat().forEach((m) => materials.add(m));
      const instances = new InstancedMesh(first.geometry, first.material, group.length);
      group.forEach((mesh, i) => instances.setMatrixAt(i, mesh.matrix));
      instances.castShadow = instances.receiveShadow = true;
      scene.add(instances);
    }
    if (object) occlusion.register(object, materials);
    materials.clear();
    batches.clear();
  }
}
