import prototype from '../src/data/prototype.json' with { type: 'json' };
import { loadRegion } from '../src/world/region.ts';

// As rotas de regressão usam uma parede fixa, mesmo quando o mapa é redesenhado.
export const field = loadRegion({
  schemaVersion: 1,
  id: 'teste',
  name: 'Campo de regressão',
  halfSize: 16,
  start: 'centro',
  spawns: [{ id: 'centro', x: 0, z: 0, headingDegrees: 20 }],
  objects: [{ id: 'muro', x: 0, z: -4, width: 5, depth: 1.5, height: 1.45 }],
  exits: [],
}, prototype.player.radius);
