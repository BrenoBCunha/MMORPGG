import base from './pinavia.json' with { type: 'json' };
import files from './village.json' with { type: 'json' };
import plan from './village-plan.json' with { type: 'json' };
import { NavigationMap } from '../../simulation/navigation.ts';
import prototype from '../prototype.json' with { type: 'json' };

export const villageStart = { id: 'timberstone', x: 11.4, z: 8.8, headingDegrees: 45 };
export const layout = files.arch.flatMap((m) =>
  m.boxes.map(([u, v, w, d]) => [m.id, m.x + u, m.z + v, w, d, m.height]),
);
layout.push(['Cottage', 13.6, 5.3, 6.9, 4.65, 9.3]);

export function trailDistance(x, z) {
  let best = Infinity;
  for (const trail of plan.trails)
    for (let i = 1; i < trail.length; i++) {
      const [ax, az] = trail[i - 1],
        dx = trail[i][0] - ax,
        dz = trail[i][1] - az;
      const u = x - ax,
        v = z - az,
        t = Math.min(1, Math.max(0, (u * dx + v * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, (u - t * dx) ** 2 + (v - t * dz) ** 2);
    }
  return Math.sqrt(best);
}
export function inPlot(x, z, pad = 0) {
  return plan.plots.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + pad && Math.abs(z - b) < d / 2 + pad);
}
export function villageData() {
  const objects = base.objects.filter((o) => o.kind === 'water');
  layout.forEach(([model, x, z, width, depth, height], i) =>
    objects.push({ id: model + i, model, x, z, width, depth, height, kind: 'house' }),
  );
  files.items.forEach((q, i) =>
    objects.push({ ...q, kind: q.id === 'Well' ? 'well' : 'prop', id: 'prop-' + i }),
  );
  function add(kind, x, z, width, depth, height, variant = 0) {
    objects.push({ id: kind + '-' + objects.length, kind, x, z, width, depth, height, variant });
  }
  for (const [x, z, w, d] of plan.fences) add('fence', x, z, w, d, 1.05);
  for (const [x, z, h, v] of plan.groves) add('tree', x, z, 0.54, 0.54, h, v);
  const terrain = base.terrain.map((row, j) =>
    Array.from(row, (cell, i) => {
      const x = i + 0.5 - base.halfSize,
        z = j + 0.5 - base.halfSize,
        d = trailDistance(x, z);
      if (d < 1.52) return 'r';
      if (inPlot(x, z, 0.7) || Math.abs(x - base.bridge.x) < 2.6 || Math.hypot(x, z) < 12) return '.';
      const radius = Math.hypot(x * 0.96, z * 1.1) + 4 * Math.sin(x * 0.31 + z * 0.18) + 3 * Math.cos(z * 0.4);
      return radius > 33 || cell === 'f' || (d > 5.5 && radius > 20) ? 'f' : 'g';
    }).join(''),
  );
  const { id, name, forest, spawns } = plan;
  return { ...base, id, name, forest, spawns, objects, terrain };
}

// Use final positions after the trail corridors have been cleared.
export function villageNavigation(data, trees, slopes = []) {
  const objects = data.objects.filter((o) => o.kind !== 'tree');
  const trunks = trees
    .filter((t) => Math.max(Math.abs(t.x), Math.abs(t.z)) < data.halfSize)
    .map(({ x, z, width, depth }) => ({ x, z, width: width || 0.6, depth: depth || 0.6 }));
  const nav = new NavigationMap(data.halfSize, prototype.player.radius, [...objects, ...data.exits, ...trunks, ...slopes]);
  return { objects, trunks, nav };
}
