import bounds from '../data/regions/rock-bounds.json' with {type:'json'};
import {published} from './catalog.ts';
import type {Placement} from './placement.ts';
import type {Matrix4} from 'three';

export type Surface={size:number;height:(x:number,z:number)=>number};
export const maxOffset=64;
const clearance=1.85; // Altura do maior avatar atual. A navegação é compartilhada.

// Base ortogonal YXZ em coordenadas do mundo, com escala uniforme.
// O giro é em torno do centro da malha. A origem dos GLBs está na base.
function approximate(w:number,h:number,d:number){
  const r=Math.min(w,h,d)/2;
  const axis=(size:number)=>{
    const count=Math.min(4,Math.ceil(size/(2*r)));
    return Array.from({length:count},(_,i)=>count===1?0:(size-2*r)*(i/(count-1)-.5));
  };
  return axis(w).flatMap(x=>axis(h).flatMap(y=>axis(d).map(z=>[x,y,z,r])));
}
export function rockPose(p:Placement,ground=0){
  const m=published.get(p.asset)!;
  const {yaw,pitch=0,roll=0,scale:s}=p;
  const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw),d=Math.sin(yaw);
  const e=Math.cos(roll),f=Math.sin(roll);
  const xx=(c*e+d*b*f)*s,xy=(d*b*e-c*f)*s,xz=d*a*s;
  const yx=a*f*s,yy=a*e*s,yz=-b*s;
  const zx=(c*b*f-d*e)*s,zy=(c*b*e+d*f)*s,zz=c*a*s;
  const [w,h,l]=m.xyz as [number,number,number];
  const span=(u:number,v:number,t:number)=>Math.abs(u)*w+Math.abs(v)*h+Math.abs(t)*l;
  const area={x:p.x,z:p.z,width:span(xx,xy,xz),depth:span(zx,zy,zz)};
  const y=ground+(h/2-m.sink)*s+(p.offset??0);
  function matrix(out:Matrix4){
    return out.set(xx,xy,xz,p.x-xy*h/2, yx,yy,yz,y-yy*h/2, zx,zy,zz,p.z-zy*h/2, 0,0,0,1);
  }
  function balls(){
    const rows=bounds[p.asset as keyof typeof bounds]??approximate(w,h,l);
    return rows.map(row=>{
      const [u,v,t,r]=row as [number,number,number,number];
      return {x:p.x+xx*u+xy*v+xz*t,y:y+yx*u+yy*v+yz*t,z:p.z+zx*u+zy*v+zz*t,r:r*s};
    });
  }
  return {matrix,balls,area,height:span(yx,yy,yz)};
}

// Aproximação interna gerada no Blender. Recorta cada esfera à faixa do
// personagem e ao mapa antes de entregar retângulos ao NavigationMap.
export function rockBoxes(p:Placement,surface?:Surface){
  if(p.decorative) return [];
  const edge=(surface?.size??Infinity)/2;
  const clamp=(n:number)=>Math.min(edge,Math.max(-edge,n));
  const height=surface?.height??(()=>0);
  const result=[];
  for(const {x,y,z,r} of rockPose(p,height(p.x,p.z)).balls()){
    const floor=height(clamp(x),clamp(z));
    const gap=Math.max(0,floor-y,y-floor-clearance);
    if(gap>=r) continue;
    const dx=x-clamp(x),dz=z-clamp(z);
    const radius2=r*r-gap*gap;
    if(dx*dx+dz*dz>=radius2) continue;
    const rx=Math.sqrt(radius2-dz*dz),rz=Math.sqrt(radius2-dx*dx);
    const x0=clamp(x-rx),x1=clamp(x+rx),z0=clamp(z-rz),z1=clamp(z+rz);
    if(x1-x0<1e-5 || z1-z0<1e-5) continue;
    result.push({x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,depth:z1-z0,height:y+r-floor});
  }
  return result;
}
