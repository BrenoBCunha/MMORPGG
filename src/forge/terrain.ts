import { cliffs } from './catalog.ts';
import type { ForgeSource } from './region.ts';

export const elevation = { min:-6, max:18, step:3 } as const;
export const levels = Array.from({length:1+(elevation.max-elevation.min)/elevation.step},
  (_,i)=>elevation.min+i*elevation.step);

export type Transitions = { softness:number; irregularity:number };
export const defaultTransitions:Readonly<Transitions> = {softness:50,irregularity:65};

export function validTransitions(value:unknown): value is Transitions {
  const t=value as Transitions | null;
  return !!t && [t.softness,t.irregularity].every(n=>Number.isInteger(n) && n>=0 && n<=100);
}

export type Surface = 'ground' | 'cliff' | 'ramp';
export type Point = { x:number; z:number };
export type Edge = Point & { axis:'x'|'z' };
export type Wall = Edge & { material:string };

export const floors = ['grass','earth','stone'];
export const rocks = cliffs.map(([id])=>String(id));
export const palettes = { ground:floors, cliff:rocks, ramp:[...floors,...rocks] };
export const names: Record<string,string> = {
  grass:'Grama',earth:'Terra',stone:'Pedra',...Object.fromEntries(cliffs),
};
export const edgeKey = (e:Edge) => [e.axis,e.x,e.z].join('/');

// O eixo atravessa a divisa. A coordenada transversal identifica o segmento de 4 m.
export function wallsOf(s:ForgeSource) {
  const walls = new Map<string,Edge>();
  const add = (e:Edge) => walls.set(edgeKey(e),e);
  const half=s.size/2;
  for (const [j,row] of s.levels.entries()) for (const [i,h] of row.entries()) {
    const x=i*4-half+2,z=j*4-half+2;
    if(i && row[i-1]!==h) add({x:x-2,z,axis:'x'});
    if(j && s.levels[j-1]![i]!==h) add({x,z:z-2,axis:'z'});
  }
  // Ombros ao lado da pista também podem expor rocha.
  for(const r of s.ramps) for(const a of [-2,2]) for(const b of [-2,2]) {
    const x=r.x+a,z=r.z+b;
    if(Math.max(Math.abs(x),Math.abs(z))<half) add({x,z,axis:r.axis==='x'?'z':'x'});
  }
  for(const r of s.ramps) walls.delete(edgeKey(r));
  return walls;
}

export function wallAt(walls:Map<string,Edge>,p:Point) {
  const x=Math.floor(p.x/4)*4,z=Math.floor(p.z/4)*4;
  for(const axis of ['x','z'] as const) for(const offset of [0,4]) {
    const e=walls.get(edgeKey({x:x+(axis==='x'?offset:2),z:z+(axis==='z'?offset:2),axis}));
    if(!e) continue;
    const d=Math.abs(p[axis]-e[axis]);
    if(d<=1) return e;
  }
}

export function rampBounds(r:Edge) {
  const width=r.axis==='x'?6:4, depth=10-width;
  return {left:r.x-width/2,top:r.z-depth/2,width,depth};
}

// A borda final pertence ao próximo metro, como na textura de controle.
export function rampAt(source:ForgeSource,p:Point) {
  return source.ramps.find(r=>{
    const {left,top,width,depth}=rampBounds(r);
    return p.x>=left && p.x<left+width && p.z>=top && p.z<top+depth;
  });
}

// Os índices de palettes.ramp são códigos persistentes do formato v1.
// Ponto e sufixo ausente herdam o material anterior à pintura métrica.
function codeAt(line:string|undefined,index:number,base:number) {
  const c=line?.[index];
  return !c || c==='.' ? base : Number(c);
}

function groundCode(s:ForgeSource,i:number,j:number) {
  return codeAt(s.groundPaint?.[j],i,floors.indexOf(s.ground[j>>2]![i>>2]!));
}

function rampCode(r:ForgeSource['ramps'][number],index:number) {
  return codeAt(r.paint,index,palettes.ramp.indexOf(r.material??'earth'));
}

export function materialAt(s:ForgeSource,mode:Surface,p:Point,walls?:Map<string,Edge>) {
  const half=s.size/2;
  if(p.x < -half || p.z < -half || p.x >= half || p.z >= half) return;
  const x=Math.floor(p.x),z=Math.floor(p.z);
  if(mode==='ground') return floors[groundCode(s,x+s.size/2,z+s.size/2)];
  if(mode==='ramp') {
    const ramp=rampAt(s,p);
    if(!ramp) return;
    const {left,top,width}=rampBounds(ramp);
    return palettes.ramp[rampCode(ramp,(z-top)*width+x-left)];
  }
  const wall=wallAt(walls??wallsOf(s),p);
  return wall && (s.walls?.find(w=>edgeKey(w)===edgeKey(wall))?.material ?? s.cliff);
}

// Um texel por metro. R piso, G rocha, B pista (zero fora dela), A eixo da parede.
export function surfacePixels(s:ForgeSource) {
  const pixels=new Uint8Array(s.size*s.size*4);
  const walls=wallsOf(s);
  const painted=new Map(s.walls?.map(w=>[edgeKey(w),w.material]));
  const fallback=rocks.indexOf(s.cliff);
  for(let j=0;j<s.size;j++) for(let i=0;i<s.size;i++) {
    const k=(j*s.size+i)*4;
    pixels[k]=groundCode(s,i,j);
    pixels[k+1]=fallback;
  }
  // A faixa de cada divisa cobre os dois lábios de 1 m. No canto X tem prioridade.
  for(const axis of ['z','x']) for(const wall of walls.values()) {
    if(wall.axis!==axis) continue;
    const layer=rocks.indexOf(painted.get(edgeKey(wall)) ?? s.cliff);
    const w=axis==='x'?1:2,d=axis==='x'?2:1;
    for(let z=wall.z-d;z<wall.z+d;z++) for(let x=wall.x-w;x<wall.x+w;x++) {
      const k=((z+s.size/2)*s.size+x+s.size/2)*4;
      pixels[k+1]=layer;
      pixels[k+3]=axis==='x'?1:2;
    }
  }
  for(const r of s.ramps) {
    const {left,top,width,depth}=rampBounds(r);
    for(let j=0;j<depth;j++) for(let i=0;i<width;i++)
      pixels[((top+j+s.size/2)*s.size+left+i+s.size/2)*4+2]=1+rampCode(r,j*width+i);
  }
  return pixels;
}
