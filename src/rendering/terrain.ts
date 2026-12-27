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
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const random = randomSequence(water ? 79 : 3021);
  const noise = Array.from({ length: size * size }, () => random() - 0.5);
  const sample = (x: number, y: number) => noise[(x & 255) + (y & 255) * size]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fleck = sample(x, y);
      const group = sample(x >> 1, (y + Math.round(fleck)) >> 1);
      const patch = sample((x >> 3) + 50, (y >> 3) + 50);
      const shade = water
        ? 199 + sample(x >> 1, y) * 50 + sample(x >> 3, y) * 45
        : 181 +
          patch * 32 +
          group * 67 +
          fleck * 64 +
          sample((x + Math.round(group * 4)) >> 2, (y + Math.round(fleck * 5)) >> 2) * 48;
      const tone = Math.min(255, Math.round(shade / 8) * 8);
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
  map.repeat.set(width / 12, depth / 12);
  map.needsUpdate = true;
  return map;
}

export function terrainMesh({ halfSize, terrain }: Pick<RegionData, 'halfSize' | 'terrain'>) {
  const side = halfSize * 2;
  const segments = terrain ? side : 1;
  const geometry = new PlaneGeometry(side, side, segments, segments);
  const material = new MeshStandardMaterial({ color: 0x697268, roughness: 1 });
  if (terrain) {
    const colors = new Map([
      ['.', new Color(0x697268)],
      ['g', new Color(0x657c45)],
      ['f', new Color(0x425735)],
      ['r', new Color(0xbe9968)],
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
        const variation = Math.sin(x * 0.53 + y * 0.31) * Math.sin(y * 0.78 - x * 0.19);
        color.multiplyScalar((0.96 + variation * 0.23) / count);
        color.r *= 1 + variation * 0.11;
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
