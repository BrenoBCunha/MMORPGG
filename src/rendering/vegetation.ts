import { pineCrown } from './pine.ts';
import { ContactMap } from './contact.ts';
import { grain } from './terrain.ts';
import {
  CylinderGeometry,
  Color,
  Float32BufferAttribute,
  DoubleSide,
  InstancedMesh,
  MeshLambertMaterial,
  NearestFilter,
  NearestMipmapLinearFilter,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  type Scene,
  type Vector3,
} from 'three';
import { randomSequence } from '../world/forest.ts';
import type { RegionData } from '../world/region.ts';
import pineA from '../assets/environment/pinavia/tree056.png';
import pineB from '../assets/environment/pinavia/tree061.png';
import pineC from '../assets/environment/pinavia/tree066.png';
import bushA from '../assets/environment/pinavia/bush2_summer.png';
import bushB from '../assets/environment/pinavia/bush5_summer.png';
import grass from '../assets/environment/pinavia/grass_bush_summer.png';

type Plant = { x: number; z: number; height: number; variant?: number };
const pines = [pineA, pineB, pineC];

// Cada pinheiro é uma instância inteira. Atenua a copa apenas quando seu
// eixo está entre a câmera ortográfica e o personagem, mantendo a sombra.
function canopy(material: MeshLambertMaterial, player: Vector3) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.focusPoint = { value: player };
    shader.vertexShader =
      `uniform vec3 focusPoint;
      varying float cover;
      ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 base = (viewMatrix * (instanceMatrix[3] - vec4(focusPoint,1.))).xyz;
      vec3 axis = mat3(viewMatrix) * instanceMatrix[1].xyz;
      float t = clamp(-base.y / axis.y,0.,1.);
      vec3 nearPoint = base + t*axis;
      float width = length(instanceMatrix[0].xyz) * 0.26;
      cover = smoothstep(0.04,0.14,position.y) * smoothstep(0.0,0.65,nearPoint.z)
        * (1.0-smoothstep(width,width+0.55,abs(nearPoint.x)))
        * (1.0-smoothstep(0.55,1.15,abs(nearPoint.y)));
    `,
      );
    shader.fragmentShader =
      'varying float cover;\n' +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
      #include <alphatest_fragment>
      if (cover > 0.0) {
        vec2 pixel = floor(gl_FragCoord.xy);
        float threshold = fract(dot(pixel,vec2(0.75487766,0.56984029)));
        if (threshold < cover) discard;
      }
    `,
      );
  };
}

export function vegetation(
  scene: Scene,
  region: RegionData,
  trees: Plant[],
  player: Vector3,
  groundHalfSize: number,
) {
  const { terrain, forest, halfSize } = region;
  const contact = new ContactMap(groundHalfSize);
  for (const o of region.objects) {
    if (['house', 'shed', 'well', 'limit', 'ruin', 'barrel'].includes(o.kind ?? ''))
      contact.shade(o.x, o.z, 0.85, 0.36, o.width, o.depth);
  }
  const random = randomSequence(forest?.seed ?? 1);
  const batches = new Map<string, Plant[]>();
  function include(url: string, plant: Plant) {
    const { x, z, height } = plant;
    if (pines.includes(url)) {
      contact.shade(x, z, height * 0.34, 0.16);
      contact.shade(x, z, 0.65, 0.42);
    } else {
      contact.shade(x, z, url === grass ? height * 0.95 : height * 1.05, url === grass ? 0.26 : 0.34);
    }
    if (!batches.has(url)) batches.set(url, []);
    batches.get(url)!.push(plant);
  }
  trees.forEach((tree, i) => include(pines[(tree.variant ?? i) % pines.length]!, tree));
  if (forest && terrain) {
    const reserved = [...region.objects, ...region.exits];
    if (region.bridge) reserved.push(region.bridge);
    terrain.forEach((line, row) => {
      for (let col = 0; col < line.length; col++) {
        if (line[col] !== 'g' && line[col] !== 'f') continue;
        const x = col - halfSize + random(),
          z = row - halfSize + random();
        const chance = random();
        const bush = chance < forest.bushChance * (line[col] === 'f' ? 1.7 : 0.55);
        if (!bush && chance > forest.grassChance + forest.bushChance) continue;
        const margin = bush ? 0.55 : 0.1;
        if (region.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < 1.35)) continue;
        if (
          reserved.some(
            (o) => Math.abs(o.x - x) < o.width / 2 + margin && Math.abs(o.z - z) < o.depth / 2 + margin,
          )
        )
          continue;
        include(bush ? (random() < 0.5 ? bushA : bushB) : grass, {
          x,
          z,
          height: bush ? 0.48 + random() * 0.52 : 0.18 + random() * 0.24,
        });
      }
    });
  }
  // O tronco afunila dentro da copa e compartilha a mesma oclusão.
  // O alargamento junto ao solo evita uma base cilíndrica cortada.
  if (trees.length) {
    const bark = grain(1.3, 6);
    const wood = new MeshLambertMaterial({ map: bark, color: 0x604731, flatShading: true });
    canopy(wood, player);
    const shape = new CylinderGeometry(0.005, 0.031, 0.78, 7, 5).translate(0, 0.39, 0);
    const vertices = shape.attributes.position!;
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i);
      const flare = y < 0.01 ? 1.35 : 1;
      vertices.setXYZ(i, vertices.getX(i) * flare + 0.009 * y, y, vertices.getZ(i) * flare);
    }
    shape.computeVertexNormals();
    for (const sector of sectorsOf(trees)) {
      const trunks = new InstancedMesh(shape, wood, sector.length);
      const trunk = new Object3D();
      sector.forEach(({ x, z, height }, i) => {
        trunk.position.set(x, 0, z);
        trunk.scale.set(height * 1.08, height, height * 1.08);
        trunk.rotation.y = i * 2.4;
        trunk.updateMatrix();
        trunks.setMatrixAt(i, trunk.matrix);
      });
      trunks.castShadow = trunks.receiveShadow = true;
      scene.add(trunks);
    }
  }
  const loader = new TextureLoader();
  for (const [url, plants] of batches) {
    const tree = pines.includes(url);
    const tuft = url === grass;
    const map = loader.load(url);
    map.colorSpace = SRGBColorSpace;
    map.magFilter = NearestFilter;
    map.minFilter = NearestMipmapLinearFilter;
    if (!tree) {
      // Os atlas do Retro Nature têm duas metades ou um único tufo no topo.
      map.repeat.set(tuft ? 69 / 128 : 0.5, tuft ? 36 / 128 : 66 / 128);
      map.offset.set(0, tuft ? 92 / 128 : 62 / 128);
    }
    const material = new MeshLambertMaterial({
      map,
      side: DoubleSide,
      alphaTest: 0.4,
      vertexColors: true,
      emissive: tuft ? 0x5e702f : tree ? 0x14231e : 0x465c21,
      flatShading: tree,
      color: tree ? [0x8fceba, 0xbccdda, 0x82acf2][pines.indexOf(url)]! : 0xebedae,
    });
    material.shadowSide = DoubleSide;
    material.color.multiplyScalar(tree ? 2.65 : 2.1);
    if (tree) canopy(material, player);
    else
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n totalEmissiveRadiance *= vColor.rgb;',
        );
      };
    const geometry = tree ? pineCrown(pines.indexOf(url)) : undergrowth();
    for (const sector of sectorsOf(plants)) {
      const faces = tree ? 1 : 2;
      const mesh = new InstancedMesh(geometry, material, sector.length * faces);
      const transform = new Object3D();
      sector.forEach(({ x, z, height }, i) => {
        const yaw = Math.PI / 4 + (random() - 0.5) * 0.95;
        transform.position.set(x, 0, z);
        const width = height * (tuft ? 2 : tree ? 1.08 : 1.48);
        transform.scale.set(width, height, width);
        for (let face = 0; face < faces; face++) {
          transform.rotation.y = tree ? random() * Math.PI * 2 : yaw + (face * Math.PI) / 2;
          transform.updateMatrix();
          mesh.setMatrixAt(i * faces + face, transform.matrix);
          const shade = (tree ? 1.12 : 0.82) + 0.22 * Math.sin(x * 28 + z * 21);
          mesh.setColorAt(i * faces + face, new Color(shade, shade * 0.98, shade * 0.85));
        }
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  return contact.texture;
}

function sectorsOf(plants: Plant[]) {
  const sectors = new Map<string, Plant[]>();
  for (const plant of plants) {
    const key = Math.floor(plant.x / 16) + ',' + Math.floor(plant.z / 16);
    if (!sectors.has(key)) sectors.set(key, []);
    sectors.get(key)!.push(plant);
  }
  return sectors.values();
}

function undergrowth() {
  const geometry = new PlaneGeometry(1, 1, 1, 2).translate(0, 0.5, 0);
  const tint: number[] = [];
  const base = new Color(0x343415),
    tip = new Color(0xfff5b5);
  const positions = geometry.attributes.position!;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const c = base.clone().lerp(tip, y);
    tint.push(c.r, c.g, c.b);
    positions.setZ(i, 0.16 * y * y);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(tint, 3));
  return geometry;
}
