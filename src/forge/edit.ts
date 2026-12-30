import { compileRegion, type ForgeSource, type CompiledRegion } from './region.ts';

export type Point = { x: number; z: number };
export type Tool = 'select' | 'raise' | 'lower' | 'paint' | 'ramp' | 'remove';
export type Ramp = ForgeSource['ramps'][number];

export function cell(p: Point): Point {
  return { x: Math.floor(p.x/4)*4+2, z: Math.floor(p.z/4)*4+2 };
}

export function rampAt(source: ForgeSource, p: Point) {
  return source.ramps.find(r => Math.abs(r.x-p.x) <= (r.axis === 'x' ? 3 : 2) &&
    Math.abs(r.z-p.z) <= (r.axis === 'z' ? 3 : 2));
}

export function snapRamp(p: Point, axis: Ramp['axis']): Ramp {
  return { ...cell(p), [axis]: Math.round(p[axis]/4)*4 || 0, axis };
}

export function withRamp(source: ForgeSource, ramp: Ramp, remove: boolean): ForgeSource {
  const ramps = remove ? source.ramps.filter(r => r !== ramp) : [...source.ramps,ramp];
  return { ...source, ramps };
}

// Cada célula usa a cota original do gesto, mesmo se o ponteiro voltar sobre ela.
export class Stroke {
  source: ForgeSource;
  draft: ForgeSource;
  previous?: Point;
  changed = false;
  constructor(source: ForgeSource) {
    this.source = source;
    this.draft = { ...source, levels: source.levels.map(row => [...row]) };
  }
  apply(p: Point, tool: 'raise' | 'lower' | 'paint', diameter: number, altitude: number) {
    const { size, levels } = this.source;
    const a = this.previous ?? p;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(p.x-a.x),Math.abs(p.z-a.z))/4));
    const radius = (diameter-1)/2;
    const touched: Point[] = [];
    for (let k=1;k<=steps;k++) {
      const col = Math.floor((a.x+(p.x-a.x)*k/steps+size/2)/4);
      const row = Math.floor((a.z+(p.z-a.z)*k/steps+size/2)/4);
      for (let j=row-radius;j<=row+radius;j++) for (let i=col-radius;i<=col+radius;i++) {
        const old = levels[j]?.[i];
        if (old === undefined) continue;
        const value = tool === 'paint' ? altitude : old+(tool === 'raise' ? 3 : -3);
        if (this.draft.levels[j]![i] === value) continue;
        this.draft.levels[j]![i] = value;
        this.changed = true;
        touched.push({x:i*4-size/2+2,z:j*4-size/2+2});
      }
    }
    this.previous = p;
    return touched;
  }
}

export class Editor {
  map: CompiledRegion;
  saved: ForgeSource;
  undoStack: ForgeSource[] = [];
  redoStack: ForgeSource[] = [];

  constructor(map: CompiledRegion) {
    this.map = map;
    this.saved = map.source;
  }
  get dirty() { return this.saved !== this.map.source; }

  commit(source: ForgeSource) {
    const next = compileRegion(source);
    this.undoStack.push(this.map.source);
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack.length = 0;
    this.map = next;
  }

  history(redo: boolean) {
    const [from,to] = redo ? [this.redoStack,this.undoStack] : [this.undoStack,this.redoStack];
    const source = from.at(-1);
    if (!source) return;
    const next = compileRegion(source);
    from.pop();
    to.push(this.map.source);
    this.map = next;
  }
}
