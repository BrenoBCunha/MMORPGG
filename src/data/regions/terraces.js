import { heightfield } from '../../simulation/heightfield.js';

// Centros das rampas na grade de edição de 4 m.
const halfRun = 3;
/** @type {[number,number,string][]} */
const centers = [
  [-24, 10, 'x'], [-8, -30, 'x'], [-38, 24, 'z'],
  [-46, -32, 'z'], [-58, -44, 'z'], [14, 44, 'z'], [44, 18, 'x'],
];
export const ramps = resolveRamps(centers, level);

/**
 * @param {[number,number,string][]} centers
 * @param {(x:number,z:number) => number} level
 */
export function resolveRamps(centers, level) {
  return centers.map(([x, z, axis]) => {
    const dx = axis === 'x' ? halfRun : 0, dz = axis === 'z' ? halfRun : 0;
    const from = level(x - dx, z - dz), to = level(x + dx, z + dz);
    return { x, z, dx, dz, from, to };
  });
}

function level(x, z) {
  if (x < -48 && z < -44) return 9;
  if (x < -32 && z < -32) return 6;
  if ((x < -24 && z < 24) || (x < -8 && z < -12) || x >= 44) return 3;
  return x < 20 && z >= 44 ? -3 : 0;
}

export function terraces() {
  return terraceField(64, level, ramps, 12);
}

/** @param {import('../../forge/contours.ts').WallMap} [contours] */
export function terraceField(edge, level, ramps, amplitude = null, contours = undefined) {
  function rampAt(x, z, margin = 0) {
    return ramps.find(r => Math.abs(x-r.x) <= (r.dx || 2)+margin && Math.abs(z-r.z) <= (r.dz || 2)+margin);
  }

  // Uma fileira de vértices irregulares entre os lábios de cada escarpa.
  function vertex(x, z) {
    const r = rampAt(x, z);
    if (r) return r.from + (r.to-r.from) * (0.5 + ((x-r.x)*r.dx + (z-r.z)*r.dz)/(2*(r.dx*r.dx+r.dz*r.dz)));
    const adjusted=contours?.height(x,z);
    if(adjusted!==undefined) return adjusted;
    const a = level(x-.5,z-.5), b = level(x+.5,z-.5), c = level(x-.5,z+.5), d = level(x+.5,z+.5);
    if (a === b && a === c && a === d) return a;
    return (a+b+c+d)/4 + .42*Math.sin(x*12.3+z*7.9);
  }

  // Reserva a pista inteira e prolonga a transição nos ombros até o piso plano.
  function rampMask(x,z) {
    const r = rampAt(x,z) ?? rampAt(x,z,1);
    if (!r) return 0;
    const along = Math.abs(r.dx ? x-r.x : z-r.z);
    const across = Math.abs(r.dx ? z-r.z : x-r.x);
    if (across <= 2) return 1;
    return Math.min(1, along/((r.dx||r.dz)-1));
  }

  // A máscara contínua cobre cotas intermediárias de uma parede alta.
  function highWall(x,z) {
    if (amplitude != null || rampAt(x,z)) return 0;
    const a=level(x-.5,z-.5), b=level(x+.5,z-.5), c=level(x-.5,z+.5), d=level(x+.5,z+.5);
    return Math.max(a,b,c,d)-Math.min(a,b,c,d)>3 ? 1 : 0;
  }

  const field = heightfield(edge, edge + 48, amplitude, vertex, contours?.diagonal);
  // Fora das rampas até o ombro quase plano de uma escarpa fica bloqueado.
  const blocks = field.barriers(0, (x,z) => !!rampAt(x+.5,z+.5) &&
    field.maxSlope(x,z) <= 35);
  function unstable(x,z,radius) {
    const pad = radius+.3;
    if (Math.max(Math.abs(x),Math.abs(z)) > edge && field.slope(x,z) > 0) return true;
    return !!rampAt(x,z,pad+1) || blocks.some(b =>
      Math.abs(x-b.x)<pad+b.width/2 && Math.abs(z-b.z)<pad+.5);
  }
  const paths = ramps.map(({ x, z, dx, dz }) => [[x-dx, z-dz], [x+dx, z+dz]]);
  return { ...field, projection:contours?.projection, terrain:field.height, blocks, unstable, paths, rampMask, highWall };
}
