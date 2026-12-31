import type { Edge } from './terrain.ts';
import type { ForgeSource } from './region.ts';

// Sem down, o ponto salvo é o centro da pista de 6 m da R3.1.
// Com down, o ponto é a borda superior e o sinal indica o sentido da descida.
export type RampAnchor=Edge & {down?:1|-1};
export const run=5;
export const maxSlope=35;

export function rampBox(r:RampAnchor){
  const length=r.down ? run : 6;
  const offset=(r.down??0)*length/2;
  return r.axis==='x' ?
    {x:r.x+offset,z:r.z,width:length,depth:4} :
    {x:r.x,z:r.z+offset,width:4,depth:length};
}

export function rampBounds(r:RampAnchor){
  const {x,z,width,depth}=rampBox(r);
  return {left:x-width/2,top:z-depth/2,width,depth};
}

export function anchorRamp(source:ForgeSource,edge:Edge):RampAnchor {
  const i=Math.floor((edge.x+source.size/2)/4);
  const j=Math.floor((edge.z+source.size/2)/4);
  const before=edge.axis==='x'?source.levels[j]?.[i-1]:source.levels[j-1]?.[i];
  const after=source.levels[j]?.[i];
  return {...edge,down:(before??0)>(after??0)?1:-1};
}

export function rampProfile(r:RampAnchor,level:(x:number,z:number)=>number,step:number) {
  const {x,z,width,depth}=rampBox(r);
  const dx=r.axis==='x'?width/2:0;
  const dz=r.axis==='z'?depth/2:0;
  const sample=(d:number)=>level(r.x+(dx?d:0),r.z+(dz?d:0));
  const from=sample(-.5),to=sample(.5);
  if(Math.abs(to-from)!==step) throw Error('Desnível inválido. A rampa exige exatamente '+step+' m.');
  if(r.down){
    if(Math.sign(from-to)!==r.down) throw Error('Desnível invertido na rampa. Reposicione a pista.');
    const lower=Math.min(from,to);
    for(let d=.5;d<run;d++){
      if(sample(d*r.down)!==lower) throw Error('Falta espaço para '+run+' m de rampa no terreno inferior.');
    }
  }
  return {x,z,dx,dz,from,to};
}

export type Taper={left:number;right:number};
export function spanAt(t:Taper,distance:number) {
  const remaining=1-distance/run;
  return {min:-2+t.left*remaining,max:2-t.right*remaining};
}

export function onLane(r:RampAnchor,t:Taper,x:number,z:number) {
  if(!r.down){
    const b=rampBounds(r);
    return x>=b.left && x<b.left+b.width && z>=b.top && z<b.top+b.depth;
  }
  const across=r.axis==='x'?z-r.z:x-r.x;
  const along=r.axis==='x'?x-r.x:z-r.z;
  const d=along*r.down;
  if(d<0 || d>=run) return false;
  const {min,max}=spanAt(t,d);
  return across>=min && across<max;
}

export function rampPoint(r:RampAnchor,d:number,u:number) {
  const along=r.down?d*r.down:d-3;
  return r.axis==='x'?{x:r.x+along,z:r.z+u}:{x:r.x+u,z:r.z+along};
}
