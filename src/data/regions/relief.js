import { heightfield } from '../../simulation/heightfield.js';
import { layout, trailDistance } from './village.js';
import plan from './village-plan.json' with { type: 'json' };
import base from './pinavia.json' with { type: 'json' };
import files from './village.json' with { type: 'json' };

function fade(d, width) {
  const t = Math.min(1, Math.max(0, d / width));
  return t * t * (3 - 2 * t);
}

const pads = [
  ...layout.map(([, x, z, w, d]) => [x, z, w + 3, d + 3]),
  ...files.access.map(({ x, z }) => [x, z, 4, 4]),
  ...plan.plots,
  ...files.items.map(({ x, z, width, depth }) => [x, z, width + 1, depth + 1]),
];

// Keep the existing water datum. A future bed profile can be sampled here.
function elevation(x, z) {
  const bank = fade(Math.abs(x - base.bridge.x) - 3.5, 11);
  let distance = Infinity;
  for (const [a, b, w, d] of pads)
    distance = Math.min(distance, Math.max(Math.abs(a - x) - w / 2, Math.abs(b - z) - d / 2));
  const corridor = fade(trailDistance(x, z) - 2, 10);
  const u = x + 4 * Math.sin(z / 13), v = z + 5 * Math.sin(x / 17);
  const hills = Math.sin(u / 11 + v / 23) * Math.cos(v / 15) + .45 * Math.sin(v / 8 - u / 19);
  const ridge = Math.tanh((u - 48 + 4 * Math.cos(v / 6)) / 1.8) * Math.exp(-((v + 30) ** 2) / 220);
  return bank * fade(distance, 9) * (hills * (.32 + .68 * corridor) + .85 * ridge * corridor);
}

export function villageRelief(mode, limit) {
  const edge = base.halfSize;
  const field = heightfield(edge, edge + plan.forest.borderWidth, { O: 0, A: 3, B: 6, C: 10 }[mode], elevation);
  return { ...field, mode, limit, blocks: field.barriers(limit) };
}
