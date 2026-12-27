import { randomSequence } from '../world/forest.ts';
import type { RegionData, RegionObject } from '../world/region.ts';

type Pine = Pick<RegionObject, 'x' | 'z' | 'height' | 'variant'>;

// O mapa e seus volumes físicos permanecem intactos. Só o renderizador
// conhece a continuação do terreno, do rio e das estradas.
export function landscape(region: RegionData) {
  const { halfSize: edge, forest, terrain, objects, exits } = region;
  const pad = forest?.borderWidth ?? 0;
  const pines: Pine[] = [];
  if (!forest || !terrain || !pad) return { ground: region, objects, pines };

  const halfSize = edge + pad;
  const random = randomSequence(forest.seed + 87);
  const spans = objects.map((o) => {
    if (o.kind !== 'water') return o;
    const left = o.x - o.width / 2 <= -edge ? pad : 0;
    const right = o.x + o.width / 2 >= edge ? pad : 0;
    const north = o.z - o.depth / 2 <= -edge ? pad : 0;
    const south = o.z + o.depth / 2 >= edge ? pad : 0;
    return {
      ...o,
      x: o.x + (right - left) / 2,
      z: o.z + (south - north) / 2,
      width: o.width + left + right,
      depth: o.depth + north + south,
    };
  });
  const water = spans.filter((o) => o.kind === 'water');
  function surface(x: number, z: number, margin = 0) {
    const cell = terrain?.[Math.floor(z) + edge]?.[Math.floor(x) + edge];
    if (cell) return cell;
    if (
      water.some(
        (o) =>
          Math.abs(x - o.x) < o.width / 2 + margin + 0.5 &&
          Math.abs(z - o.z) < o.depth / 2 + margin + 0.5,
      )
    )
      return 'g';
    for (const exit of exits) {
      const horizontal = Math.abs(exit.x) > Math.abs(exit.z);
      const along = horizontal ? x : z;
      const center = horizontal ? exit.x : exit.z;
      const distance = Math.sign(center) * along - edge;
      if (distance < 0) continue;
      const offset = horizontal ? z - exit.z : x - exit.x;
      const bend = Math.sign(center) * 3.5 * Math.sin(distance * 0.17);
      if (Math.abs(offset - bend) < 1.65 + margin) return 'r';
    }
    return 'f';
  }
  const rows: string[] = [];
  for (let z = -halfSize; z < halfSize; z++) {
    let line = '';
    for (let x = -halfSize; x < halfSize; x++) line += surface(x + 0.5, z + 0.5);
    rows.push(line);
  }
  // Grade irregular com sequência independente das colisões.
  const step = forest.spacing * 1.35;
  for (let row = -halfSize; row < halfSize; row += step) {
    for (let col = -halfSize; col < halfSize; col += step) {
      const x = col + step * (0.15 + random() * 0.7),
        z = row + step * (0.15 + random() * 0.7);
      const distance = Math.max(Math.abs(x), Math.abs(z)) - edge;
      if (distance < 1.25 || distance > pad || surface(x, z, 1.1) !== 'f') continue;
      pines.push({
        x,
        z,
        height: forest.minHeight + random() * (forest.maxHeight - forest.minHeight),
        variant: Math.floor(random() * 3),
      });
    }
  }
  return { ground: { halfSize, terrain: rows }, objects: spans, pines };
}
