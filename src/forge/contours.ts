import { rampBox, type RampAnchor, type Junction } from './ramp.ts';
import type { ForgeSource } from './region.ts';
import type { Edge } from './terrain.ts';

type Cut={x:number;z:number;sx:number;sz:number;inside:number;outside:number};
type Face={edge:Edge;projection:number};
export const cellKey=(x:number,z:number)=>z*1024+x;

export class WallMap extends Map<string,Edge>{
  joins:Junction[]=[];
  lips:(RampAnchor & {from:number;to:number;edge:Edge})[]=[];
  cells=new Map<number,Face>();
  heights=new Map<number,number>();
  splits=new Set<number>();
  projection=(x:number,z:number)=>{
    let direction=0;
    for(let i=x-1;i<=x;i++) for(let j=z-1;j<=z;j++){
      const axis=this.cells.get(cellKey(i,j))?.projection;
      if(axis===3) direction-=.25;
      if(axis===4) direction+=.25;
    }
    return direction;
  };
  diagonal=(x:number,z:number)=>this.splits.has(cellKey(x,z));
  height=(x:number,z:number)=>this.heights.get(cellKey(x,z));
}

// Casos binários de Marching Squares em torno de um nó da grade de 4 m.
// Só corta uma curva que continua na mesma direção no nó vizinho.
function candidates(s:ForgeSource) {
  const nodes=new Map<number,Cut[]>();
  const half=s.size/2;
  const lanes=s.ramps.map(rampBox);
  for(let j=1;j<s.levels.length;j++) for(let i=1;i<s.levels.length;i++){
    const x=i*4-half,z=j*4-half;
    if(lanes.some(r=>Math.abs(x-r.x)<=r.width/2+2 &&
      Math.abs(z-r.z)<=r.depth/2+2)) continue;
    const h=[s.levels[j-1]![i-1]!,s.levels[j-1]![i]!,s.levels[j]![i-1]!,s.levels[j]![i]!];
    if(new Set(h).size!==2) continue;
    const cuts:Cut[]=[];
    const saddle=h[0]===h[3] && h[1]===h[2];
    // No caso ambíguo, conserva o fundo dominante ao redor da cadeia.
    let background=h[0]!;
    if(saddle){
      let count=0;
      for(let row=j-2;row<=j+1;row++) for(let col=i-2;col<=i+1;col++){
        const v=s.levels[row]?.[col];
        if(v===h[0]) count++;
        if(v===h[1]) count--;
      }
      background=count===0?Math.min(h[0]!,h[1]!):count>0?h[0]!:h[1]!;
    }
    for(let k=0;k<4;k++){
      if(h[k]===h[k^1] || h[k]===h[k^2] || (saddle && h[k]!==background)) continue;
      cuts.push({x,z,sx:k%2?1:-1,sz:k>=2?1:-1,inside:h[k]!,outside:h[k^1]!});
    }
    if(cuts.length) nodes.set(cellKey(x,z),cuts);
  }
  return nodes;
}

export function traceContours(s:ForgeSource,walls:WallMap){
  const half=s.size/2;
  // A faixa inclui os cantos finais. O interior de um segmento vence a extensão do vizinho.
  for(const edge of walls.values()){
    const w=edge.axis==='x'?1:2,d=edge.axis==='x'?2:1;
    for(let j=-d;j<d;j++) for(let i=-w;i<w;i++){
      const key=cellKey(edge.x+i,edge.z+j);
      if(edge.axis==='x'||!walls.cells.has(key))
        walls.cells.set(key,{edge,projection:edge.axis==='x'?1:2});
    }
  }
  for(const edge of walls.values()){
    for(const end of [-2,2]){
      const x=edge.x+(edge.axis==='z'?end:0),z=edge.z+(edge.axis==='x'?end:0);
      for(const i of [x-1,x]) for(const j of [z-1,z]){
        if(i< -half || i>=half || j< -half || j>=half) continue;
        const key=cellKey(i,j);
        if(!walls.cells.has(key)) walls.cells.set(key,{edge,projection:edge.axis==='x'?1:2});
      }
    }
  }
  if(s.contours!=='diagonal') return;
  const nodes=candidates(s);
  for(const cuts of nodes.values()) for(const {x,z,sx,sz,inside,outside} of cuts){
    const continues=(dx:number,dz:number)=>nodes.get(cellKey(x+dx,z+dz))?.some(c=>
      c.sx===-sx && c.sz===-sz && c.inside===outside && c.outside===inside);
    if(cuts.length===1 && !continues(4*sx,0) && !continues(0,4*sz)) continue;
    const vertical=walls.get(['x',x,z+2*sz].join('/'));
    const horizontal=walls.get(['z',x+2*sx,z].join('/'));
    if(!vertical || !horizontal) continue;
    // O centro da faixa irregular fica a meio passo da fileira plana.
    const sign=inside<outside?1:-1;
    const down=sx*sign as 1|-1,downZ=sz*sign as 1|-1;
    for(const side of [-1,1]){
      walls.lips.push({axis:'x',down,downZ,x:x+sx+down*(side-1)/2,z:z+sz-downZ*(side+1)/2,
        from:Math.max(inside,outside),to:Math.min(inside,outside),edge:side===1?horizontal:vertical});
    }
    // O perímetro já contém os pontos médios interpolados. Só o miolo muda.
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
      if(cuts.length===2 && i*sx+j*sz<0) continue;
      const h=i*sx+j*sz===2 ? (inside+outside)/2+.42*Math.sin((x+i)*12.3+(z+j)*7.9) : outside;
      walls.heights.set(cellKey(x+i,z+j),h);
    }
    for(let i=-2;i<2;i++) for(let j=-2;j<2;j++){
      const u=(i+.5)*sx,v=(j+.5)*sz;
      const key=cellKey(x+i,z+j);
      if(sx!==sz) walls.splits.add(key);
      if(u+v<1) continue;
      const edge=u>v?horizontal:vertical;
      walls.cells.set(key,{edge,projection:sx===sz?3:4});
    }
  }
}
