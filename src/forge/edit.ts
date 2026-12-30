import { compileRegion, type ForgeSource, type CompiledRegion } from './region.ts';

import { elevation, edgeKey, palettes, rampAt, rampBounds, wallsOf, wallAt, type Point, type Surface } from './terrain.ts';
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

export const brushMeters = [1,2,3,4,8,16];

// Ímpares centrados no metro, pares na interseção mais próxima.
export function paintBox(p:Point,side:number) {
  const snap=(v:number)=>Math.floor(v-side/2+.5)+side/2;
  return {x:snap(p.x),z:snap(p.z),width:side,depth:side};
}

function writeCode(line:string,index:number,code:string) {
  if((line[index]??'.')===code) return line;
  const next=line.slice(0,index).padEnd(index,'.')+code+line.slice(index+1);
  if(code!=='.' || index<line.length-1) return next;
  let end=next.length;
  while(end && next[end-1]==='.') end--;
  return next.slice(0,end);
}

// Percorre cada divisa cruzada. No empate, a ordem é reversível e mantém
// conexão por lado mesmo nos arrastes diagonais de 1 m.
function trace(from:Point,to:Point,stamp:(x:number,z:number)=>void) {
  const dx=to.x-from.x,dz=to.z-from.z;
  const nx=Math.abs(dx),nz=Math.abs(dz);
  let i=0,j=0;
  stamp(from.x,from.z);
  while(i<nx || j<nz) {
    const delta=(2*i+1)*nz-(2*j+1)*nx;
    if(delta<0 || (delta===0 && dx>0)) i++;
    else j++;
    stamp(from.x+i*Math.sign(dx),from.z+j*Math.sign(dz));
  }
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
    this.draft = { ...source, ramps:source.ramps.map(r=>({...r})) };
    if(source.groundPaint) this.draft.groundPaint=[...source.groundPaint];
    if(source.walls) this.draft.walls=source.walls.map(w=>({...w}));
  }
  color(p:Point, mode:Surface, material:string, diameter:number) {
    const s=this.draft;
    const a=this.previous ?? p;
    let painted=false;
    if(mode==='cliff') {
      const steps=Math.max(1,Math.ceil(Math.hypot(a.x-p.x,a.z-p.z)/2));
      const radius=(diameter-1)/2;
      for(let k=1;k<=steps;k++) for(let j=-radius;j<=radius;j++) for(let i=-radius;i<=radius;i++) {
        const q={x:a.x+(p.x-a.x)*k/steps+i*4,z:a.z+(p.z-a.z)*k/steps+j*4};
        const wall=wallAt(this.walls,q);
        if(!wall) continue;
        const list=s.walls??=[];
        const index=list.findIndex(w=>edgeKey(w)===edgeKey(wall));
        if((list[index]?.material??s.cliff)===material) continue;
        if(material===s.cliff) list.splice(index,1);
        else list[index<0?list.length:index]={...wall,material};
        painted=true;
      }
    } else {
      if(!brushMeters.includes(diameter) || !palettes[mode].includes(material))
        throw Error('Pincel ou material inválido.');
      const code=String(palettes[mode].indexOf(material));
      const half=s.size/2;
      trace(paintBox(a,diameter),paintBox(p,diameter),(cx,cz)=>{
        const left=cx-diameter/2,top=cz-diameter/2;
        if(mode==='ground') {
          for(let z=Math.max(-half,top);z<Math.min(half,top+diameter);z++) {
            const j=z+half;
            const old=s.groundPaint?.[j]??'';
            let row=old;
            for(let x=Math.max(-half,left);x<Math.min(half,left+diameter);x++) {
              const i=x+half;
              row=writeCode(row,i,s.ground[j>>2]![i>>2]===material?'.':code);
            }
            if(old===row) continue;
            s.groundPaint??=Array<string>(s.size).fill('');
            s.groundPaint[j]=row;
            painted=true;
          }
        } else {
          for(const r of s.ramps) {
            const box=rampBounds(r);
            const ink=(r.material??'earth')===material?'.':code;
            let line=r.paint??'';
            for(let z=Math.max(top,box.top);z<Math.min(top+diameter,box.top+box.depth);z++)
              for(let x=Math.max(left,box.left);x<Math.min(left+diameter,box.left+box.width);x++)
                line=writeCode(line,(z-box.top)*box.width+x-box.left,ink);
            if(line===(r.paint??'')) continue;
            if(line) r.paint=line;
            else delete r.paint;
            painted=true;
          }
        }
      });
      if(s.groundPaint && !s.groundPaint.some(Boolean)) delete s.groundPaint;
    }
    this.changed ||= painted;
    this.previous=p;
    return painted;
  }
  apply(p: Point, tool: 'raise' | 'lower' | 'paint', diameter: number, altitude: number) {
    const { size, levels } = this.source;
    if(this.draft.levels===levels) this.draft.levels=levels.map(row=>[...row]);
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
