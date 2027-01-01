import type { Edge } from './terrain.ts';
import type { ForgeSource } from './region.ts';

// Sem down, o ponto salvo é o centro da pista de 6 m da R3.1.
// Com down, o ponto é a borda superior e o sinal indica o sentido da descida.
export type RampAnchor=Edge & {down?:1|-1;downZ?:1|-1};
export const run=5;
export const maxSlope=35;

export function rampBox(r:RampAnchor){
  // A diagonal guarda os dois sinais da descida. A caixa inteira indexa a tinta.
  if(r.downZ) return {x:r.x+2*(r.down??0),z:r.z+2*r.downZ,width:8,depth:8};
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
  if(r.downZ){
    const {d,u}=localPoint(r,x,z);
    const {min,max}=spanAt(t,d);
    return d>=-1e-5 && d<=run+1e-5 && u>=min-1e-5 && u<=max+1e-5;
  }
  const across=r.axis==='x'?z-r.z:x-r.x;
  const along=r.axis==='x'?x-r.x:z-r.z;
  const d=along*r.down;
  if(d<0 || d>=run) return false;
  const {min,max}=spanAt(t,d);
  return across>=min && across<max;
}

export function rampPoint(r:RampAnchor,d:number,u:number) {
  if(r.downZ && r.down) return {x:r.x+(d+u)*r.down*Math.SQRT1_2,z:r.z+(d-u)*r.downZ*Math.SQRT1_2};
  const along=r.down?d*r.down:d-3;
  return r.axis==='x'?{x:r.x+along,z:r.z+u}:{x:r.x+u,z:r.z+along};
}

// Separação nos eixos do trapézio e nos dois eixos do texel de 1 m.
export function touchesMeter(r:RampAnchor,t:Taper,x:number,z:number){
  const {d,u}=localPoint(r,x+.5,z+.5);
  const h=Math.SQRT1_2;
  const {min,max}=spanAt(t,d);
  if(d<=-h || d>=run+h || u<=min-h || u>=max+h) return false;
  const a=rampPoint(r,0,-2+t.left),b=rampPoint(r,0,2-t.right);
  const c=rampPoint(r,run,-2),e=rampPoint(r,run,2);
  return x<Math.max(a.x,b.x,c.x,e.x) && x+1>Math.min(a.x,b.x,c.x,e.x) &&
    z<Math.max(a.z,b.z,c.z,e.z) && z+1>Math.min(a.z,b.z,c.z,e.z);
}

export function localPoint(r:RampAnchor,x:number,z:number){
  const a=(x-r.x)*r.down!,b=(z-r.z)*r.downZ!;
  return {d:(a+b)*Math.SQRT1_2,u:(a-b)*Math.SQRT1_2};
}

// Shared lip endpoint. Equal signs face the same lower quadrant (inside turn).
export function junctions<T extends RampAnchor>(ramps:T[]){
  const result=[];
  const horizontal=new Map(ramps.filter(b=>b.axis==='z').map(b=>[b.x+b.z*1024,b]));
  for(const a of ramps){
    if(a.axis!=='x' || !a.down || a.downZ) continue;
    for(const dx of [-2,2]) for(const dz of [-2,2]){
      const b=horizontal.get(a.x+dx+(a.z+dz)*1024);
      if(!b?.down) continue;
      const sx=a.down,sz=b.down,x=a.x,z=b.z;
      const side=(b.x-x)*sx;
      if(Math.abs(side)!==2 || (a.z-z)*sz!==side) continue;
      const inner=side>0;
      const left=x+Math.min(0,sx*run),top=z+Math.min(0,sz*run);
      const area={left,top,width:run,depth:run};
      // Inside turns already have paint storage on both lanes except the last metre.
      const extra=inner?{left:left+(sx>0?run-1:0),top:top+(sz>0?run-1:0),width:1,depth:1}:area;
      const exits=inner?[{...extra,left:extra.left+sx},{...extra,top:extra.top+sz}]:[];
      result.push({a,b,x,z,sx,sz,inner,area,extras:[extra,...exits],boxes:[area,...exits],limitX:4,limitZ:4});
    }
  }
  return result.sort((p,q)=>p.x-q.x || p.z-q.z || p.sx-q.sx || p.sz-q.sz);
}
export type Junction=ReturnType<typeof junctions>[number];

export function contains(box:Junction['area'],x:number,z:number){
  return x>=box.left && x<box.left+box.width && z>=box.top && z<box.top+box.depth;
}

export function owner<T extends RampAnchor>(j:Junction & {a:T;b:T},x:number,z:number):T{
  const dx=(x-j.x)*j.sx,dz=(z-j.z)*j.sz;
  if(j.inner && Math.max(dx,dz)>4) return dx>dz?j.a:j.b;
  return (j.inner?dx<=dz:dx>=dz)?j.a:j.b;
}
