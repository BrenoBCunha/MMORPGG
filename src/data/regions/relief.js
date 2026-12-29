import { heightfield } from '../../simulation/heightfield.js';
import { layout, trailDistance } from './village.js';
import plan from './village-plan.json' with { type: 'json' };
import base from './pinavia.json' with { type: 'json' };
import files from './village.json' with { type: 'json' };

const { bridge, halfSize: edge } = base;
const extent = edge + plan.forest.borderWidth;
const mix = (a, b, t) => a + (b - a) * t;
function fade(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

export function channel(z) {
  const free = fade((Math.abs(z - bridge.z) - 3) / 4);
  return bridge.x + free * (0.64 * Math.sin(z * 0.43) + 0.24 * Math.sin(z * 1.13));
}

// Heights in metres before normalizing to the selected vertical range.
function hills(x, z) {
  const u = x + 1.4 * Math.sin(z / 6),
    v = z + 1.2 * Math.sin(x / 7);
  const mound = (a, b, w, d) => Math.exp(-(((u - a) / w) ** 2 + ((v - b) / d) ** 2));
  const west =
    5.3 +
    1.4 * Math.cos(v / 6) +
    1.5 * Math.sin((u - v) / 9) +
    9 * mound(-37, -30, 10, 9) +
    6 * mound(-43, -12, 6, 8) +
    5 * mound(-21, 0, 9, 11) +
    5 * mound(1, 26, 11, 9) +
    4 * mound(7, 6, 7, 7) -
    3 * mound(-15, -13, 8, 7) +
    1.1 * Math.sin(u / 4) * Math.cos(v / 5);
  const east =
    7 +
    3 * Math.sin(v / 9) +
    6 * Math.tanh((u - 48) / 3) * mound(52, -30, 18, 16) +
    6 * mound(45, 20, 10, 13);
  const d = Math.abs(x - bridge.x);
  return mix(1.1, x < bridge.x ? west : east, fade((d - 2) / 19));
}

function sculpt() {
  const pads = layout.map(([id, x, z, w, d]) => {
    const anchor = files.arch.find((m) => m.id === id) ?? { x: 13.6, z: 5.3 };
    return [x, z, w, d, hills(anchor.x, anchor.z), id];
  });
  for (const [x, z, w, d] of plan.plots) pads.push([x, z, w, d, hills(x, z)]);
  const props = files.items.map(({ x, z, width, depth }, i) => [x, z, width, depth, 'prop' + i]);
  const grid = new Map(),
    key = (x, z) => (z + extent) * (2 * extent + 1) + x + extent;
  const nodes = [],
    groups = new Map();
  for (let z = -extent; z <= extent; z++) {
    for (let x = -extent; x <= extent; x++) {
      const d = Math.abs(x - channel(z));
      const crossing = Math.abs(z - bridge.z) <= 4;
      let h = hills(x, z),
        fixed = false,
        group;
      if (d < 2.5 && !(crossing && Math.abs(x - bridge.x) >= 2.5)) {
        const width = 2 + 0.34 * Math.sin(z * 0.87) + 0.17 * Math.sin(z * 2.7);
        h = mix(-1.45, 1.1, fade((d - 0.52) / width));
        fixed = true;
      } else if (crossing && d <= 3.5) {
        h = 1.1;
        fixed = true;
      } else {
        let nearest = 4;
        for (const [a, b, w, depth, y, id] of pads) {
          const gap = Math.max(Math.abs(x - a) - w / 2, Math.abs(z - b) - depth / 2);
          if (gap >= nearest || (group && !id)) continue;
          nearest = gap;
          h = mix(y, hills(x, z), fade((gap - 0.85) / 3));
          group = gap < 1 ? id : undefined;
        }
      }
      if (!group && !fixed) {
        for (const [a, b, w, d, id] of props) {
          if (Math.abs(a - x) < w / 2 + 0.58 && Math.abs(b - z) < d / 2 + 0.58) {
            group = id;
            break;
          }
        }
      }
      const node = { h, fixed, trail: trailDistance(x, z) < 2.25, x, z };
      grid.set(key(x, z), node);
      nodes.push(node);
      if (group) {
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(node);
      }
    }
  }
  // Constrain gradients along paths without forcing the paths to a common datum.
  const edges = [];
  for (const a of nodes) {
    if (Math.abs(a.x) >= extent || Math.abs(a.z) >= extent || Math.abs(a.x - channel(a.z)) < 2) continue;
    for (const b of [grid.get(key(a.x + 1, a.z)), grid.get(key(a.x, a.z + 1))]) {
      if ((a.fixed && b.fixed) || Math.abs(b.x - channel(b.z)) < 2) continue;
      const limit = a.trail || b.trail ? 0.29 : 0.84;
      edges.push({ a, b, limit });
    }
  }
  for (let pass = 0; pass < 1250; pass++) {
    for (const { a, b, limit } of edges) {
      const delta = b.h - a.h;
      if (Math.abs(delta) <= limit) continue;
      const correction = (delta - Math.sign(delta) * limit) / (a.fixed || b.fixed ? 1 : 2);
      if (!a.fixed) a.h += correction;
      if (!b.fixed) b.h -= correction;
    }
    for (const group of groups.values()) {
      const y = group.reduce((sum, n) => sum + n.h, 0) / group.length;
      for (const n of group) n.h = y;
    }
  }
  // A weathered shoulder inside the fork. Its compact support stops before
  // either walking corridor, so the path solver cannot smooth out the crest.
  return (x, z) => {
    const n = grid.get(key(x, z));
    const radius = Math.hypot((x + 35.6 + 0.4 * Math.sin(z)) / 4.1, (z + 21.8) / 3.7);
    return n.h + (n.trail ? 0 : 4.1 * fade(1 - radius));
  };
}

export function villageRelief(mode, limit) {
  const amplitude = { O: 0, A: 6, B: 12, C: 20 }[mode];
  const field = heightfield(edge, extent, amplitude, amplitude ? sculpt() : () => 0);
  const deck = field.height(27, 10);
  const onBridge = (x, z) => Math.abs(x - bridge.x) <= 2.5 && Math.abs(z - bridge.z) <= 3;
  const height = (x, z) => (onBridge(x, z) ? deck : field.height(x, z));
  const slope = (x, z) => (onBridge(x, z) ? 0 : field.slope(x, z));
  const blocks = field.barriers(limit, (x, z) => onBridge(x + 0.5, z + 0.5));
  if (amplitude) {
    for (let z = -edge; z < edge; z++) {
      if (onBridge(bridge.x, z + 0.5)) continue;
      // Bound both ends of each linear shoreline segment.
      let left = 33,
        right = 26;
      for (let x = 26; x <= 33; x++) {
        for (const row of [z, z + 1]) {
          const h = field.height(x, row);
          if (h >= 0) continue;
          const a = field.height(x - 1, row),
            b = field.height(x + 1, row);
          if (a >= 0) left = Math.min(left, x + h / (a - h));
          if (b >= 0) right = Math.max(right, x - h / (b - h));
        }
      }
      blocks.push({ x: (left + right) / 2, z: z + 0.5, width: right - left, depth: 1 });
    }
  }
  return { ...field, height, slope, deck, terrain: field.height, mode, limit, blocks };
}
