import prototype from '../data/prototype.json' with { type: 'json' };
import type { NavigationMap } from './navigation.ts';
import type { Region } from '../world/region.ts';
import type { PositionXZ } from './navigation.ts';

export type DirectionXZ = PositionXZ;

export type PlayerSnapshot = Readonly<{
  x: number;
  z: number;
  heading: number;
  moving: boolean;
}>;

export const STEP_SECONDS = 1 / prototype.simulationHz;

const { speed } = prototype.player;
const distancePerTick = speed * STEP_SECONDS;

export class GameSession {
  readonly #navigation: NavigationMap;
  #route: PositionXZ[] = [];
  #player: PlayerSnapshot;

  constructor({ navigation, spawn }: Pick<Region, 'navigation' | 'spawn'>) {
    this.#navigation = navigation;
    this.#player = {
      x: spawn.x,
      z: spawn.z,
      heading: (spawn.headingDegrees * Math.PI) / 180,
      moving: false,
    };
  }

  snapshot(): PlayerSnapshot {
    return this.#player;
  }

  destination(): PositionXZ | null {
    return this.#route.at(-1) ?? null;
  }

  moveTo(position: PositionXZ): boolean {
    const route = this.#navigation.route(this.#player, position);
    this.#route = route ?? [];
    return route !== null;
  }

  cancelDestination(): void {
    this.#route.length = 0;
  }

  step(direction: DirectionXZ): PlayerSnapshot {
    if (direction.x !== 0 || direction.z !== 0) {
      this.cancelDestination();
    }

    const previous = this.#player;
    const waypoint = this.#route[0];
    // Expressa o deslocamento restante em frações da distância de um passo.
    const desiredDirection = waypoint
      ? {
          x: (waypoint.x - previous.x) / distancePerTick,
          z: (waypoint.z - previous.z) / distancePerTick,
        }
      : direction;
    const length = Math.hypot(desiredDirection.x, desiredDirection.z);
    const distance = distancePerTick / Math.max(1, length);
    const target = waypoint && length <= 1 ? waypoint : {
      x: previous.x + desiredDirection.x * distance,
      z: previous.z + desiredDirection.z * distance,
    };
    const { x, z } = this.#navigation.move(previous, target);

    this.#player = {
      x,
      z,
      heading: length > 0 ? Math.atan2(desiredDirection.x, desiredDirection.z) : previous.heading,
      moving: x !== previous.x || z !== previous.z,
    };
    if (waypoint && x === waypoint.x && z === waypoint.z) this.#route.shift();
    return this.#player;
  }
}
