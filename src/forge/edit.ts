import { compileRegion, type ForgeSource, type CompiledRegion } from './region.ts';

import { elevation, cellIndex, edgeKey, rampAt, wallsOf, wallAt, type Point, type Surface } from './terrain.ts';
export { rampAt, type Point };
export type Tool = 'select' | 'raise' | 'lower' | 'paint' | 'ramp' | 'remove' | 'material';
export type Ramp = ForgeSource['ramps'][number];

export function cell(p: Point): Point {
  return { x: Math.floor(p.x/4)*4+2, z: Math.floor(p.z/4)*4+2 };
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
  walls: ReturnType<typeof wallsOf>;
  constructor(source: ForgeSource) {
    this.walls=wallsOf(source);
    this.source = source;
    this.draft = { ...source, levels: source.levels.map(row => [...row]),
      ground:source.ground.map(row=>[...row]),ramps:source.ramps.map(r=>({...r})) };
    if(source.walls) this.draft.walls=source.walls.map(w=>({...w}));
  }
  color(p:Point, mode:Surface, material:string, diameter:number) {
    const s=this.draft;
    const a=this.previous ?? p;
    const steps=Math.max(1,Math.ceil(Math.hypot(a.x-p.x,a.z-p.z)/2));
    let painted=false;
    const radius=(diameter-1)/2;
    for(let k=1;k<=steps;k++) for(let j=-radius;j<=radius;j++) for(let i=-radius;i<=radius;i++) {
      const q={x:a.x+(p.x-a.x)*k/steps+i*4,z:a.z+(p.z-a.z)*k/steps+j*4};
      if(Math.max(Math.abs(q.x),Math.abs(q.z))>=s.size/2) continue;
      if(mode==='ground') {
        const row=s.ground[cellIndex(q.z,s.size)]!,col=cellIndex(q.x,s.size);
        if(row[col]===material) continue;
        row[col]=material;
      } else if(mode==='ramp') {
        const r=rampAt(s,q);
        if(!r || (r.material??'earth')===material) continue;
        r.material=material;
      } else {
        const wall=wallAt(this.walls,q);
        if(!wall) continue;
        const list=s.walls??=[];
        const index=list.findIndex(w=>edgeKey(w)===edgeKey(wall));
        if((list[index]?.material??s.cliff)===material) continue;
        if(material===s.cliff) list.splice(index,1);
        else list[index<0?list.length:index]={...wall,material};
      }
      painted=this.changed=true;
    }
    this.previous=p;
    return painted;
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
        const value = tool === 'paint' ? altitude : old+(tool === 'raise' ? elevation.step : -elevation.step);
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
    if(source.walls?.length) {
      const active=wallsOf(source);
      source={...source,walls:source.walls.filter(w=>active.has(edgeKey(w)))};
    }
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
