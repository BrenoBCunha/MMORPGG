import type { DirectionXZ } from '../simulation/game-session.ts';

export function toWorldDirection(
  right: number,
  forward: number,
  cameraAzimuth: number,
): DirectionXZ {
  const sin = Math.sin(cameraAzimuth);
  const cos = Math.cos(cameraAzimuth);

  return {
    x: right * cos - forward * sin,
    z: -right * sin - forward * cos,
  };
}
