import {
  Color,
  DataTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  NearestMipmapLinearFilter,
  PlaneGeometry,
  RepeatWrapping,
} from 'three';
import type { RegionData } from '../world/region.ts';
import { randomSequence } from '../world/forest.ts';

// Textura original, repetível, com variação em três escalas e pigmentos agrupados.
export function grain(width: number, depth: number, water = false) {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const random = randomSequence(water ? 79 : 3021);
  const noise = Array.from({ length: size * size }, () => random() - 0.5);
  const sample = (x: number, y: number) => noise[(x & 127) + (y & 127) * size]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fleck = sample(x, y);
      const group = sample(x >> 1, (y + Math.round(fleck)) >> 1);
      const patch = sample((x >> 3) + 50, (y >> 3) + 50);
      const shade = water
        ? 199 + sample(x >> 1, y) * 50 + sample(x >> 3, y) * 45
        : 193 + patch * 33 + group * 46 + fleck * 34;
      const tone = Math.round(shade / 8) * 8;
      pixels.set(
        [tone, tone, Math.min(255, tone + (water ? 14 : Math.round(group * 22))), 255],
        (x + y * size) * 4,
      );
    }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = NearestFilter;
  map.minFilter = NearestMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(width / 8, depth / 8);
  map.needsUpdate = true;
  return map;
}

export function terrainMesh({ halfSize, terrain }: RegionData) {
  const side = halfSize * 2;
  const segments = terrain ? side : 1;
  const geometry = new PlaneGeometry(side, side, segments, segments);
  const material = new MeshStandardMaterial({ color: 0x697268, roughness: 1 });
  if (terrain) {
    const colors = new Map([
      ['.', new Color(0x697268)],
      ['g', new Color(0x93a563)],
      ['f', new Color(0x557458)],
      ['r', new Color(0xdaab70)],
    ]);
    const values: number[] = [];
    for (let y = 0; y <= side; y++)
      for (let x = 0; x <= side; x++) {
        const color = new Color(0);
        let count = 0;
        for (const row of [y - 1, y])
          for (const col of [x - 1, x]) {
            const cell = terrain[row]?.[col];
            if (cell) {
              color.add(colors.get(cell)!);
              count++;
            }
          }
        color.multiplyScalar(1 / count);
        values.push(color.r, color.g, color.b);
      }
    geometry.setAttribute('color', new Float32BufferAttribute(values, 3));
    material.color.set(0xffffff);
    material.vertexColors = true;
    material.map = grain(side, side);
  }
  const mesh = new Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}
