import type { RegionData } from '../../world/region.ts';

// Disposição provisória para aferição, até receber a planta de referência.
export const placements = {
  Mosswood: [[-5, -3]],
  Timberstone: [[4, -5]],
  PineA: [[-11, -7], [-9, 1], [-5, 7], [10, -6], [9, 6]],
  PineB: [[-7, -10], [-11, 6], [1, 10], [11, -1], [6, 8]],
  Fern: [[-10, -6], [-8, 2], [-6, 6], [-11, 5], [-6, -9], [-2, -4],
    [1, 9], [5, 7], [9, -5], [9, 5], [10, -1], [0.65, -6]],
  Grass: [[-12, -6], [-10, -8], [-7, -8], [-5, -9], [-9, -2], [-8, 1],
    [-10, 3], [-12, 5], [-10, 7], [-8, 6], [-4, 7], [-3, 8],
    [-1, 10], [2, 9], [5, 8], [6, 7], [8, 7], [9, 4],
    [11, 3], [10, 0], [8, -4], [7, -8], [1, -8], [-2, -6]],
} as const;
export type Species = keyof typeof placements;
export const species = Object.keys(placements) as Species[];
export const stations = [
  [-2, -1.5], [-5, 0], [-8, -3], [-5, -6], [-1, -3], [0, -7],
  [4, -9], [8, -5], [4, -1], [9, 7], [1, 8], [-6, 6],
].map(([x, z], i) => ({ id: 'P' + String(i + 1).padStart(2, '0'), x: x!, z: z!, headingDegrees: 45 }));

// Os volumes são dados físicos. Trocar a imagem ou sua resolução não muda a navegação.
const footprints = {
  Mosswood: [0, -0.2, 4.5, 3.52, 5.81],
  Timberstone: [0.17, 0, 5.92, 4.94, 5.81],
  PineA: [0, 0, 0.47, 0.49, 8.4],
  PineB: [0, 0, 0.54, 0.56, 6.6],
} as const;

export const hybrid: RegionData = {
  schemaVersion: 1, id: 'hybrid', name: 'Laboratório Híbrido', halfSize: 16,
  start: 'P01', spawns: stations, exits: [],
  objects: (Object.keys(footprints) as (keyof typeof footprints)[]).flatMap(key => {
    const [dx, dz, width, depth, height] = footprints[key];
    return placements[key].map(([x, z], i) => ({
      id: key + i, kind: key.startsWith('Pine') ? 'tree' : 'house',
      x: x + dx, z: z + dz, width, depth, height,
    }));
  }),
  terrain: Array.from({ length: 32 }, (_, row) => Array.from({ length: 32 }, (_, col) => {
    const x = col - 15.5, z = row - 15.5;
    return Math.abs(x) < 1 || (Math.abs(z - 1) < 1 && x < 0) ||
      (Math.abs(z + 1) < 1 && x > 0) ? 'r' : 'g';
  }).join('')),
};
