export type PositionXZ = Readonly<{ x: number; z: number }>;

export type ObstacleFootprint = Readonly<{
  x: number;
  z: number;
  width: number;
  depth: number;
}>;

type Block = Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;

type RouteNode = {
  position: PositionXZ;
  cost: number;
  previous: RouteNode | null;
};

const CONTACT_MARGIN = 1e-6;
const CORNER_CLEARANCE = 0.02;

export class NavigationMap {
  readonly #limit: number;
  readonly #blocks: Block[];

  constructor(halfSize: number, radius: number, obstacles: readonly ObstacleFootprint[]) {
    this.#limit = halfSize - radius;
    this.#blocks = obstacles.map(({ x, z, width, depth }) => ({
      minX: x - width / 2 - radius,
      maxX: x + width / 2 + radius,
      minZ: z - depth / 2 - radius,
      maxZ: z + depth / 2 + radius,
    }));
  }

  clamp({ x, z }: PositionXZ): PositionXZ {
    return {
      x: Math.max(-this.#limit, Math.min(this.#limit, x)),
      z: Math.max(-this.#limit, Math.min(this.#limit, z)),
    };
  }

  move(start: PositionXZ, requested: PositionXZ): PositionXZ {
    const end = this.clamp(requested);
    const fraction = this.#clearFraction(start, end);
    if (fraction === 1) return end;

    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = Math.hypot(dx, dz);
    const travel = fraction * length - CONTACT_MARGIN;
    if (travel > CONTACT_MARGIN) {
      return { x: start.x + dx * (travel / length), z: start.z + dz * (travel / length) };
    }

    // No contato, conserva a componente tangencial que estiver livre.
    const alongX = { x: end.x, z: start.z };
    const alongZ = { x: start.x, z: end.z };
    const xClear = Math.abs(dx) > CONTACT_MARGIN && this.#clearFraction(start, alongX) === 1;
    const zClear = Math.abs(dz) > CONTACT_MARGIN && this.#clearFraction(start, alongZ) === 1;
    if (xClear && (!zClear || Math.abs(dx) >= Math.abs(dz))) return alongX;
    return zClear ? alongZ : start;
  }

  route(start: PositionXZ, requested: PositionXZ): PositionXZ[] | null {
    const end = this.clamp(requested);
    if (!this.#isWalkable(end)) return null;
    if (this.#clearFraction(start, end) === 1) return [end];

    const corners = this.#blocks.flatMap(({ minX, maxX, minZ, maxZ }) => [
      { x: minX - CORNER_CLEARANCE, z: minZ - CORNER_CLEARANCE },
      { x: maxX + CORNER_CLEARANCE, z: minZ - CORNER_CLEARANCE },
      { x: minX - CORNER_CLEARANCE, z: maxZ + CORNER_CLEARANCE },
      { x: maxX + CORNER_CLEARANCE, z: maxZ + CORNER_CLEARANCE },
    ]).filter((point) => this.#isWalkable(point));

    // Há poucas caixas estáticas no protótipo. Arestas ligam pontos com passagem livre.
    const goal: RouteNode = { position: end, cost: Infinity, previous: null };
    const pending = new Set<RouteNode>([
      { position: start, cost: 0, previous: null },
      goal,
      ...corners.map((position) => ({ position, cost: Infinity, previous: null })),
    ]);

    while (pending.size > 0) {
      let current: RouteNode | null = null;
      for (const node of pending) {
        if (node.cost < (current?.cost ?? Infinity)) current = node;
      }
      if (!current) break;
      if (current === goal) {
        const route: PositionXZ[] = [];
        for (let node = goal; node.previous; node = node.previous) route.push(node.position);
        return route.reverse();
      }

      pending.delete(current);
      for (const next of pending) {
        const cost = current.cost + Math.hypot(
          current.position.x - next.position.x,
          current.position.z - next.position.z,
        );
        if (cost < next.cost && this.#clearFraction(current.position, next.position) === 1) {
          next.cost = cost;
          next.previous = current;
        }
      }
    }

    return null;
  }

  #isWalkable(point: PositionXZ): boolean {
    return Math.abs(point.x) <= this.#limit && Math.abs(point.z) <= this.#limit
      && !this.#blocks.some(({ minX, maxX, minZ, maxZ }) =>
        point.x > minX && point.x < maxX && point.z > minZ && point.z < maxZ,
      );
  }

  #clearFraction(start: PositionXZ, end: PositionXZ): number {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    let fraction = 1;
    for (const { minX, maxX, minZ, maxZ } of this.#blocks) {
      const x = insideInterval(start.x, dx, minX, maxX);
      const z = insideInterval(start.z, dz, minZ, maxZ);
      if (!x || !z) continue;
      const enter = Math.max(0, x.enter, z.enter);
      const leave = Math.min(fraction, x.leave, z.leave);
      if (enter < leave) fraction = enter;
    }
    return fraction;
  }
}

function insideInterval(origin: number, delta: number, min: number, max: number) {
  if (delta === 0) {
    return origin > min && origin < max ? { enter: -Infinity, leave: Infinity } : null;
  }

  const first = (min - origin) / delta;
  const last = (max - origin) / delta;
  return { enter: Math.min(first, last), leave: Math.max(first, last) };
}
