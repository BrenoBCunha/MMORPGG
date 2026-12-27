import type { RegionData, RegionObject } from './region.ts';

export type Forest = {
  borderWidth?: number;
  seed: number;
  spacing: number;
  forestChance: number;
  meadowChance: number;
  minHeight: number;
  maxHeight: number;
  grassChance: number;
  bushChance: number;
};

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// As árvores da planta são âncoras. A expansão ocorre uma vez, antes de criar
// as colisões. A mesma lista alimenta a simulação e a renderização.
export function forestTrees(data: RegionData): RegionObject[] {
  const { forest, terrain, halfSize } = data;
  if (!forest) return [];
  const { spacing, seed, forestChance, meadowChance, minHeight, maxHeight, grassChance, bushChance } =
    forest;
  if (
    !terrain ||
    !Number.isInteger(forest.borderWidth ?? 0) ||
    (forest.borderWidth ?? 0) < 0 ||
    (forest.borderWidth ?? 0) > 64 ||
    !Number.isInteger(seed) ||
    !Number.isFinite(spacing) ||
    spacing < 2 ||
    !(minHeight > 0 && maxHeight >= minHeight && Number.isFinite(maxHeight)) ||
    ![forestChance, meadowChance, grassChance, bushChance].every(
      (p) => Number.isFinite(p) && p >= 0 && p <= 1,
    )
  )
    throw new Error('Configuração de floresta inválida.');
  const random = randomSequence(seed);
  const trees: RegionObject[] = [];
  const reserved = [...data.objects, ...data.exits];
  if (data.bridge) reserved.push(data.bridge);
  for (let row = 1; row < 2 * halfSize - 1; row++) {
    for (let col = 1; col < 2 * halfSize - 1; col++) {
      const ground = terrain[row]![col];
      if (random() >= (ground === 'f' ? forestChance : ground === 'g' ? meadowChance : 0)) continue;
      const x = col - halfSize + 0.5,
        z = row - halfSize + 0.5;
      if (
        data.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < 4) ||
        terrain.slice(row - 1, row + 2).some((line) => line.slice(col - 1, col + 2).includes('r')) ||
        reserved.some(
          (o) => Math.abs(o.x - x) < o.width / 2 + 2 && Math.abs(o.z - z) < o.depth / 2 + 2,
        ) ||
        trees.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < spacing ** 2)
      )
        continue;
      const height = minHeight + random() * (maxHeight - minHeight);
      trees.push({
        id: 'taiga-' + trees.length,
        kind: 'tree',
        x,
        z,
        width: 0.6,
        depth: 0.6,
        height,
        variant: Math.floor(random() * 3),
      });
    }
  }
  return trees;
}
