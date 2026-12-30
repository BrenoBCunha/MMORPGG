import { cliffs } from './catalog.ts';
import type { ForgeSource } from './region.ts';

export const elevation = { min:-6, max:18, step:3 } as const;
export const levels = Array.from({length:1+(elevation.max-elevation.min)/elevation.step},
  (_,i)=>elevation.min+i*elevation.step);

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
export const cellIndex = (v:number,size:number) => Math.floor((v+size/2)/4);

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

export function rampAt(source: ForgeSource, p: Point) {
  return source.ramps.find(r => Math.abs(r.x-p.x) <= (r.axis === 'x' ? 3 : 2) &&
    Math.abs(r.z-p.z) <= (r.axis === 'z' ? 3 : 2));
}

export function materialAt(s:ForgeSource,mode:Surface,p:Point,walls=wallsOf(s)) {
  if(mode==='ground') return s.ground[cellIndex(p.z,s.size)]?.[cellIndex(p.x,s.size)];
  if(mode==='ramp') {
    const ramp=rampAt(s,p);
    return ramp ? ramp.material ?? 'earth' : undefined;
  }
  const wall=wallAt(walls,p);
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
    pixels[k]=floors.indexOf(s.ground[j>>2]![i>>2]!);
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
    const w=r.axis==='x'?3:2,d=r.axis==='x'?2:3;
    for(let z=r.z-d;z<r.z+d;z++) for(let x=r.x-w;x<r.x+w;x++)
      pixels[((z+s.size/2)*s.size+x+s.size/2)*4+2]=1+palettes.ramp.indexOf(r.material??'earth');
  }
  return pixels;
}
