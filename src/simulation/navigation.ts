export type PositionXZ = Readonly<{ x: number; z: number }>;

export type ObstacleFootprint = Readonly<{
  x: number;
  z: number;
  width: number;
  depth: number;
}>;

type Block = { minX: number; maxX: number; minZ: number; maxZ: number };

type Cell = Block & { neighbors: Cell[] };

type RouteNode = {
  cell: Cell;
  position: PositionXZ;
  cost: number;
  previous: RouteNode | null;
};

const CONTACT_MARGIN = 1e-6;
const distance = (a: PositionXZ, b: PositionXZ) => Math.hypot(a.x - b.x, a.z - b.z);
const constrain = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function project({ x, z }: PositionXZ, cell: Block) {
  return { x: constrain(x, cell.minX, cell.maxX), z: constrain(z, cell.minZ, cell.maxZ) };
}

// Divide o chão nas bordas dos obstáculos já ampliados pelo raio do personagem.
// Une faixas vizinhas iguais e guarda apenas as passagens entre retângulos livres.
function partition(limit: number, blocks: Block[]): Cell[] {
  const edges = new Set([-limit, limit]);
  for (const { minX, maxX } of blocks) {
    if (minX > -limit) edges.add(minX);
    if (maxX < limit) edges.add(maxX);
  }
  const cells: Cell[] = [];
  let left: Cell[] = [];
  let minX = -limit;
  for (const maxX of [...edges].sort((a, b) => a - b).slice(1)) {
    const strip: Cell[] = [];
    function free(minZ: number, maxZ: number) {
      if (minZ >= maxZ) return;
      const same = left.find((cell) => cell.minZ === minZ && cell.maxZ === maxZ);
      if (same) {
        same.maxX = maxX;
        strip.push(same);
        return;
      }
      const neighbors = left.filter((cell) => cell.minZ < maxZ && cell.maxZ > minZ);
      const cell = { minX, maxX, minZ, maxZ, neighbors };
      for (const other of neighbors) other.neighbors.push(cell);
      strip.push(cell);
      cells.push(cell);
    }
    let z = -limit;
    for (const block of blocks
      .filter((b) => b.minX < maxX && b.maxX > minX)
      .sort((a, b) => a.minZ - b.minZ)) {
      free(z, block.minZ);
      z = Math.max(z, block.maxZ);
    }
    free(z, limit);
    left = strip;
    minX = maxX;
  }
  return cells;
}

function passage(from: Cell, to: Cell, z: number): PositionXZ {
  return {
    x: Math.max(from.minX, to.minX),
    z: constrain(z, Math.max(from.minZ, to.minZ), Math.min(from.maxZ, to.maxZ)),
  };
}

// Teste de passagem local para prévias, sem construir a partição navegável.
export function blocksSegment(box:ObstacleFootprint,radius:number,a:PositionXZ,b:PositionXZ){
  const w=box.width/2+radius,d=box.depth/2+radius;
  const x=insideInterval(a.x,b.x-a.x,box.x-w,box.x+w);
  const z=insideInterval(a.z,b.z-a.z,box.z-d,box.z+d);
  return !!x && !!z && Math.max(0,x.enter,z.enter)<Math.min(1,x.leave,z.leave);
}

export class NavigationMap {
  readonly #limit: number;
  readonly #blocks: Block[];
  readonly #cells: Cell[];

  constructor(halfSize: number, radius: number, obstacles: readonly ObstacleFootprint[]) {
    this.#limit = halfSize - radius;
    this.#blocks = obstacles.map(({ x, z, width, depth }) => ({
      minX: x - width / 2 - radius,
      maxX: x + width / 2 + radius,
      minZ: z - depth / 2 - radius,
      maxZ: z + depth / 2 + radius,
    }));
    this.#cells = partition(this.#limit, this.#blocks);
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
    if (![requested.x, requested.z].every(Number.isFinite)) return null;
    const end = this.clamp(requested);
    if (this.#clearFraction(start, end) === 1) return [end];

    // Busca A* pelas passagens. Se o clique estiver isolado, a busca termina
    // com a projeção mais próxima dentre todas as células alcançáveis.
    const pending = new Map<Cell, RouteNode>();
    const closed = new Set<Cell>();
    let lowerBound = Infinity;
    for (const cell of this.#cells) {
      lowerBound = Math.min(lowerBound, distance(project(end, cell), requested));
      if (start.x >= cell.minX && start.x <= cell.maxX && start.z >= cell.minZ && start.z <= cell.maxZ)
        pending.set(cell, { cell, position: start, cost: 0, previous: null });
    }
    let best: RouteNode | null = null;
    let gap = Infinity;
    while (pending.size) {
      let current: RouteNode | undefined;
      let score = Infinity;
      for (const node of pending.values()) {
        const estimate = node.cost + distance(node.position, end);
        if (estimate < score) {
          score = estimate;
          current = node;
        }
      }
      if (!current) break;
      const { cell, position, cost } = current;
      pending.delete(cell);
      closed.add(cell);
      const point = project(end, cell);
      const remaining = distance(point, requested);
      const total = cost + distance(position, point);
      if (remaining < gap || (remaining === gap && total < (best?.cost ?? Infinity))) {
        best = { cell, position: point, cost: total, previous: current };
        gap = remaining;
      }
      // A menor distância geométrica só é uma solução após provar o acesso.
      if (remaining === lowerBound) break;
      for (const next of cell.neighbors) {
        if (closed.has(next)) continue;
        const entry = passage(cell, next, position.z);
        const travel = cost + distance(position, entry);
        if (travel < (pending.get(next)?.cost ?? Infinity)) {
          pending.set(next, { cell: next, position: entry, cost: travel, previous: current });
        }
      }
    }
    if (!best) return null;
    // Elimina passagens intermediárias sempre que há linha livre até a próxima.
    const reverse: PositionXZ[] = [best.position];
    for (let node = best.previous; node?.previous; node = node.previous) {
      if (this.#clearFraction(node.previous.position, reverse.at(-1)!) < 1) reverse.push(node.position);
    }
    return reverse.reverse();
  }

  isWalkable(point: PositionXZ): boolean {
    return (
      Math.abs(point.x) <= this.#limit &&
      Math.abs(point.z) <= this.#limit &&
      !this.#blocks.some(
        ({ minX, maxX, minZ, maxZ }) =>
          point.x > minX && point.x < maxX && point.z > minZ && point.z < maxZ,
      )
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
