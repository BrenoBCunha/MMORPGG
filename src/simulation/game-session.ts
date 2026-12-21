import prototype from '../data/prototype.json' with { type: 'json' };

export type DirectionXZ = Readonly<{ x: number; z: number }>;

export type PlayerSnapshot = Readonly<{
  x: number;
  z: number;
  heading: number;
  moving: boolean;
}>;

export const STEP_SECONDS = 1 / prototype.simulationHz;

const { radius, speed, spawn } = prototype.player;
const playableLimit = prototype.ground.halfSize - radius;
const distancePerTick = speed * STEP_SECONDS;

export class GameSession {
  #player: PlayerSnapshot = {
    x: spawn.x,
    z: spawn.z,
    heading: (spawn.headingDegrees * Math.PI) / 180,
    moving: false,
  };

  snapshot(): PlayerSnapshot {
    return this.#player;
  }

  step(direction: DirectionXZ): PlayerSnapshot {
    const length = Math.hypot(direction.x, direction.z);
    const distance = distancePerTick / Math.max(1, length);
    const previous = this.#player;
    const x = keepOnGround(previous.x + direction.x * distance);
    const z = keepOnGround(previous.z + direction.z * distance);

    this.#player = {
      x,
      z,
      heading: length > 0 ? Math.atan2(direction.x, direction.z) : previous.heading,
      moving: x !== previous.x || z !== previous.z,
    };
    return this.#player;
  }
}

function keepOnGround(coordinate: number): number {
  return Math.max(-playableLimit, Math.min(playableLimit, coordinate));
}
