import { alphabet, compact } from './custom.ts';
import { compileRegion, type ForgeSource, type CompiledRegion } from './region.ts';

import { junctions, touchesMeter, onLane, spanAt } from './ramp.ts';
import { measureTop, packRow, unpackRow, fineScale, groundCode, rampCode, elevation, edgeKey, palettes, rampAt, rampBounds, wallsOf, wallAt, type Point, type Surface } from './terrain.ts';
export { rampAt, type Point };
export type Tool = 'catalog' | 'select' | 'raise' | 'lower' | 'paint' | 'ramp' | 'remove' | 'material';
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
export type BrushShape='square'|'circle';
type Layer={fine?:string[]};

// O quadrado retoma o controle de todos os subtexels do metro.
function clearFine(layer:Layer,x:number,z:number) {
  if(!layer.fine) return false;
  let changed=false;
  const start=x*fineScale;
  for(let j=z*fineScale;j<(z+1)*fineScale;j++){
    if(!layer.fine[j]) continue;
    const row=unpackRow(layer.fine[j]!);
    if(!/[^.]/.test(row.slice(start,start+fineScale))) continue;
    layer.fine[j]=packRow(row.slice(0,start)+'.'.repeat(fineScale)+row.slice(start+fineScale));
    changed=true;
  }
  return changed;
}

// Distância ao segmento entre eventos. O centro do pincel nunca sofre snap.
function sweep(layer:Layer,box:{left:number;top:number;width:number;depth:number},
  a:Point,b:Point,radius:number,code:string,base:(i:number,j:number)=>number,eligible?:(x:number,z:number)=>boolean) {
  const {left,top,width,depth}=box;
  const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
  const minX=Math.max(0,Math.floor((Math.min(a.x,b.x)-radius-left)*fineScale));
  const maxX=Math.min(width*fineScale,Math.ceil((Math.max(a.x,b.x)+radius-left)*fineScale));
  const minZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-radius-top)*fineScale));
  const maxZ=Math.min(depth*fineScale,Math.ceil((Math.max(a.z,b.z)+radius-top)*fineScale));
  let changed=false;
  for(let j=minZ;j<maxZ;j++){
    const z=top+(j+.5)/fineScale-a.z;
    const old=unpackRow(layer.fine?.[j]??'');
    let row=old;
    for(let i=minX;i<maxX;i++){
      const x=left+(i+.5)/fineScale-a.x;
      const t=len2 ? Math.max(0,Math.min(1,(x*dx+z*dz)/len2)) : 0;
      if((x-t*dx)**2+(z-t*dz)**2>radius**2) continue;
      if(eligible && !eligible(x+a.x,z+a.z)) continue;
      const inherited=base(Math.floor(i/fineScale),Math.floor(j/fineScale));
      row=writeCode(row,i,inherited===alphabet.indexOf(code)?'.':code);
    }
    if(old===row) continue;
    layer.fine??=Array<string>(depth*fineScale).fill('');
    layer.fine[j]=packRow(row);
    changed=true;
  }
  return changed;
}

export class Stroke {
  source: ForgeSource;
  draft: ForgeSource;
  previous?: Point;
  changed = false;
  private readonly tapers;
  walls: ReturnType<typeof wallsOf>;
  constructor(source: ForgeSource) {
    const base=source.ramps.some(r=>r.down)?wallsOf({...source,ramps:[]}):undefined;
    this.walls=wallsOf(source,base);
    this.tapers=source.ramps.map(r=>measureTop(source,r,base));
    this.source = source;
    this.draft = { ...source, ramps:source.ramps.map(r=>({...r})) };
    if(source.joins) this.draft.joins=structuredClone(source.joins);
    if(source.fine) this.draft.fine=[...source.fine];
    for(const r of this.draft.ramps) if(r.fine) r.fine=[...r.fine];
    if(source.groundPaint) this.draft.groundPaint=[...source.groundPaint];
    if(source.walls) this.draft.walls=source.walls.map(w=>({...w}));
  }
  color(p:Point, mode:Surface, material:string, diameter:number, shape:BrushShape='square') {
    const s=this.draft;
    const a=this.previous ?? p;
    let painted=false;
    if(mode==='cliff') {
      const steps=Math.max(1,Math.ceil(Math.hypot(a.x-p.x,a.z-p.z)*2));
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
      const ids=palettes[mode].concat(s.custom?.map(m=>m.id)??[]);
      if(!brushMeters.includes(diameter) || !ids.includes(material))
        throw Error('Pincel ou material inválido.');
      const code=alphabet[ids.indexOf(material)]!;
      const half=s.size/2;
      if(shape==='circle'){
        if(mode==='ground'){
          painted=sweep(s,{left:-half,top:-half,width:s.size,depth:s.size},a,p,diameter/2,code,
            (i,j)=>groundCode(s,i,j));
        } else for(const [k,r] of s.ramps.entries()){
          const box=rampBounds(r);
          if(sweep(r,box,a,p,diameter/2,code,(i,j)=>rampCode(s,r,j*box.width+i),
            (x,z)=>onLane(r,this.tapers[k]!,x,z))) painted=true;
        }
      } else trace(paintBox(a,diameter),paintBox(p,diameter),(cx,cz)=>{
        const left=cx-diameter/2,top=cz-diameter/2;
        if(mode==='ground') {
          for(let z=Math.max(-half,top);z<Math.min(half,top+diameter);z++) {
            const j=z+half;
            const old=s.groundPaint?.[j]??'';
            let row=old;
            for(let x=Math.max(-half,left);x<Math.min(half,left+diameter);x++) {
              const i=x+half;
              if(clearFine(s,i,j)) painted=true;
              row=writeCode(row,i,s.ground[j>>2]![i>>2]===material?'.':code);
            }
            if(old===row) continue;
            s.groundPaint??=Array<string>(s.size).fill('');
            s.groundPaint[j]=row;
            painted=true;
          }
        } else {
          for(const [k,r] of s.ramps.entries()) {
            const box=rampBounds(r);
            const ink=(r.material??'earth')===material?'.':code;
            let line=r.paint??'';
            for(let z=Math.max(top,box.top);z<Math.min(top+diameter,box.top+box.depth);z++)
              for(let x=Math.max(left,box.left);x<Math.min(left+diameter,box.left+box.width);x++){
                // O pincel quadrado pinta o metro inteiro quando a pista cruza o texel.
                if(r.downZ && !touchesMeter(r,this.tapers[k]!,x,z)) continue;
                const across=r.axis==='x'?z-r.z:x-r.x;
                const far=r.down===1?1:0;
                const d=((r.axis==='x'?x-r.x:z-r.z)+far)*(r.down??0);
                const span=spanAt(this.tapers[k]!,d);
                if(!r.downZ && (across+1<=span.min || across>=span.max)) continue;
                if(clearFine(r,x-box.left,z-box.top)) painted=true;
                line=writeCode(line,(z-box.top)*box.width+x-box.left,ink);
              }
            if(line===(r.paint??'')) continue;
            if(line) r.paint=line;
            else delete r.paint;
            painted=true;
          }
        }
      });
      if(mode==='ramp') for(const {extras} of this.walls.joins) for(const box of extras){
        const {left,top,width,depth}=box;
        const layer:NonNullable<ForgeSource['joins']>[number]=s.joins?.find(p=>p.x===left && p.z===top)??{x:left,z:top};
        let dirty=false;
        if(shape==='circle'){
          dirty=sweep(layer,box,a,p,diameter/2,code,(i,j)=>alphabet.indexOf(layer.paint?.[j*width+i]??'.'));
        }else trace(paintBox(a,diameter),paintBox(p,diameter),(cx,cz)=>{
          for(let z=0;z<depth;z++) for(let x=0;x<width;x++){
            if(Math.abs(left+x+.5-cx)>=diameter/2 || Math.abs(top+z+.5-cz)>=diameter/2) continue;
            const line=writeCode(layer.paint??'',z*width+x,code);
            if(clearFine(layer,x,z) || line!==layer.paint) dirty=true;
            layer.paint=line;
          }
        });
        if(!dirty) continue;
        if(!layer.fine?.some(Boolean)) delete layer.fine;
        if(!s.joins?.includes(layer)) (s.joins??=[]).push(layer);
        painted=true;
      }
      if(s.fine && !s.fine.some(Boolean)) delete s.fine;
      for(const r of s.ramps) if(r.fine && !r.fine.some(Boolean)) delete r.fine;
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

  prepare(source: ForgeSource) {
    if(source.joins){
      const active=junctions(source.ramps);
      const joins=source.joins.filter(p=>active.some(j=>j.extras.some(b=>b.left===p.x && b.top===p.z)));
      source={...source,joins:joins.length?joins:undefined};
    }
    if(source.walls?.length) {
      const active=wallsOf(source);
      source={...source,walls:source.walls.filter(w=>active.has(edgeKey(w)))};
    }
    let next:CompiledRegion;
    try {next=compileRegion(compact(source));}
    catch(reason){
      if(source.ramps.length>this.map.source.ramps.length && reason instanceof Error &&
        reason.message.includes('Ponto de início bloqueado'))
        throw Error('A rampa bloquearia o ponto de nascimento. Defina outro início ou escolha outra borda.');
      throw reason;
    }
    return next;
  }

  commit(source:ForgeSource){
    const next=this.prepare(source);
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
