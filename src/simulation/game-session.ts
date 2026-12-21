import prototype from '../data/prototype.json' with { type: 'json' };

export type PositionXZ = Readonly<{ x: number; z: number }>;
export type DirectionXZ = PositionXZ;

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
  #destination: PositionXZ | null = null;
  #player: PlayerSnapshot = {
    x: spawn.x,
    z: spawn.z,
    heading: (spawn.headingDegrees * Math.PI) / 180,
    moving: false,
  };

  snapshot(): PlayerSnapshot {
    return this.#player;
  }

  destination(): PositionXZ | null {
    return this.#destination;
  }

  moveTo(position: PositionXZ): void {
    this.#destination = {
      x: keepOnGround(position.x),
      z: keepOnGround(position.z),
    };
  }

  cancelDestination(): void {
    this.#destination = null;
  }

  step(direction: DirectionXZ): PlayerSnapshot {
    if (direction.x !== 0 || direction.z !== 0) {
      this.cancelDestination();
    }

    const previous = this.#player;
    const destination = this.#destination;
    // Expressa o deslocamento restante em frações da distância de um passo.
    const desiredDirection = destination
      ? {
          x: (destination.x - previous.x) / distancePerTick,
          z: (destination.z - previous.z) / distancePerTick,
        }
      : direction;
    const length = Math.hypot(desiredDirection.x, desiredDirection.z);
    const distance = distancePerTick / Math.max(1, length);
    const arrived = destination !== null && length <= 1;
    const x = arrived ? destination.x : keepOnGround(previous.x + desiredDirection.x * distance);
    const z = arrived ? destination.z : keepOnGround(previous.z + desiredDirection.z * distance);

    this.#player = {
      x,
      z,
      heading: length > 0 ? Math.atan2(desiredDirection.x, desiredDirection.z) : previous.heading,
      moving: x !== previous.x || z !== previous.z,
    };
    if (arrived) {
      this.cancelDestination();
    }
    return this.#player;
  }
}

function keepOnGround(coordinate: number): number {
  return Math.max(-playableLimit, Math.min(playableLimit, coordinate));
}
