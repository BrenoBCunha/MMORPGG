import { BufferGeometry, Float32BufferAttribute } from 'three';
import { randomSequence } from '../world/forest.ts';

// Ramos em leque, dobrados na nervura central. A luz incide em duas
// faces inclinadas e o recorte alfa desenha as agulhas nas extremidades.
export function pineCrown(variant: number) {
  const random = randomSequence(519 + variant);
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const tiers = 7;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const count = 10 - Math.round(4 * t);
    const base = 0.16 + t * 0.61;
    const radius = (0.32 - 0.035 * variant) * (1 - 0.73 * t);
    for (let branch = 0; branch < count; branch++) {
      const a = (2 * Math.PI * (branch + random() * 0.22)) / count + tier * 2.4;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const length = radius * (0.74 + random() * 0.42);
      const width = length * 0.4;
      const low = base + random() * 0.055;
      const high = Math.min(1, base + 0.165 + t * 0.065 + random() * 0.04);
      const light = (0.7 + 0.65 * t) * (0.82 + 0.32 * random());
      const start = positions.length / 3;
      function vertex(out: number, side: number, y: number, u: number, v: number, value: number) {
        positions.push(dx * out - dz * side, y, dz * out + dx * side);
        uv.push(u, v);
        colors.push(value * light, value * light, value * light * (1.1 - 0.25 * t));
      }
      vertex(0, 0, high, 0.5, 0.7, 0.64);
      vertex(length * 0.65, -width, low + 0.025, 0.14, 0.2, 0.85);
      vertex(length, 0, low, 0.5, 0.09, 1.05);
      vertex(length * 0.65, width, low + 0.025, 0.86, 0.2, 0.85);
      vertex(length * 0.55, 0, low + (high - low) * 0.57, 0.5, 0.43, 1.25);
      for (const [i, j] of [
        [1, 0],
        [2, 1],
        [3, 2],
        [0, 3],
      ] as const)
        indices.push(start + 4, start + i, start + j);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
