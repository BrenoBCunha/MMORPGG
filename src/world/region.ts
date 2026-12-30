import { forestTrees, type Forest } from './forest.ts';
import { NavigationMap } from '../simulation/navigation.ts';
import type { ObstacleFootprint, PositionXZ } from '../simulation/navigation.ts';

export type Spawn = PositionXZ & { id: string; headingDegrees: number };
export type RegionObject = ObstacleFootprint & { id: string; height: number; kind?: string; variant?: number };
export type RegionExit = RegionObject & { name: string; enabled: boolean };

export type RegionData = {
  schemaVersion: number;
  id: string;
  name: string;
  halfSize: number;
  bridge?: RegionObject;
  terrain?: string[];
  forest?: Forest;
  start: string;
  spawns: Spawn[];
  objects: RegionObject[];
  exits: RegionExit[];
};

function requireValue(valid: boolean, message: string): asserts valid {
  if (!valid) throw new Error(message);
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function loadRegion(data: RegionData, radius: number, barriers: ObstacleFootprint[] = []) {
  requireValue(data?.schemaVersion === 1, 'Versão de região incompatível.');
  requireValue(hasText(data.id) && hasText(data.name), 'Informe id e nome da região.');
  const { halfSize, spawns, objects, exits } = data;
  requireValue(Number.isFinite(halfSize) && halfSize > radius, 'Limite halfSize inválido.');
  requireValue(Array.isArray(spawns) && Array.isArray(objects) && Array.isArray(exits),
    'A região exige as listas spawns, objects e exits.');

  if (data.terrain !== undefined) {
    const side = halfSize * 2;
    requireValue(Array.isArray(data.terrain) && [32, 64, 128].includes(side)
      && data.terrain.length === side && data.terrain.every(row =>
        typeof row === 'string' && row.length === side && /^[.gfr]+$/.test(row)),
      'Grade de terreno inválida.');
  }
  const ids = new Set<string>();
  for (const item of [...spawns, ...objects, ...exits]) {
    requireValue(hasText(item?.id), 'Há um elemento sem id.');
    requireValue(!ids.has(item.id), `ID repetido: ${item.id}.`);
    ids.add(item.id);
    requireValue(Number.isFinite(item.x) && Number.isFinite(item.z), `Posição inválida em ${item.id}.`);
  }

  for (const exit of exits) {
    requireValue(hasText(exit.name), `Informe o nome da saída ${exit.id}.`);
    requireValue(exit.enabled === false, `A saída ${exit.id} deve usar enabled: false nesta versão.`);
  }
  const solids = [...objects, ...exits];
  if (data.bridge) {
    const {x,z,width,depth} = data.bridge;
    requireValue([x,z,width,depth].every(Number.isFinite) && width > 0 && depth > 0 && Number.isFinite(data.bridge.height) && data.bridge.height > 0
      && Math.abs(x)+width/2 <= halfSize && Math.abs(z)+depth/2 <= halfSize, 'Ponte inválida.');
  }
  for (const item of solids) {
    const { width, depth, height, x, z } = item;
    requireValue([width, depth, height].every(n => Number.isFinite(n) && n > 0),
      `Dimensões inválidas em ${item.id}.`);
    requireValue(Math.abs(x) + width / 2 <= halfSize && Math.abs(z) + depth / 2 <= halfSize,
      `${item.id} ultrapassa os limites da região.`);
  }

  const trees = forestTrees(data);
  for (const tree of trees) requireValue(!ids.has(tree.id), `ID repetido: ${tree.id}.`);
  const navigation = new NavigationMap(halfSize, radius, [...solids, ...trees, ...barriers]);
  for (const spawn of spawns) {
    requireValue(Number.isFinite(spawn.headingDegrees), `Direção inválida em ${spawn.id}.`);
    requireValue(navigation.isWalkable(spawn), `Ponto de início bloqueado ou fora da região: ${spawn.id}.`);
  }
  const spawn = spawns.find(point => point.id === data.start);
  requireValue(spawn !== undefined, 'O campo start precisa indicar um ponto de início existente.');

  return { data, spawn, navigation, trees };
}

export type Region = ReturnType<typeof loadRegion>;

export function nearbyExit(exits: readonly RegionExit[], point: PositionXZ): RegionExit | undefined {
  return exits.find(exit => {
    const dx = Math.max(0, Math.abs(point.x - exit.x) - exit.width / 2);
    const dz = Math.max(0, Math.abs(point.z - exit.z) - exit.depth / 2);
    return Math.hypot(dx, dz) <= 2;
  });
}
