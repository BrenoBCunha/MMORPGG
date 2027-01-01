import { onLane, maxSlope, rampPoint, run, spanAt } from '../../forge/ramp.ts';
import { heightfield } from '../../simulation/heightfield.js';

// Centros das rampas na grade de edição de 4 m.
const halfRun = 3;
/** @type {[number,number,string][]} */
const centers = [
  [-24, 10, 'x'], [-8, -30, 'x'], [-38, 24, 'z'],
  [-46, -32, 'z'], [-58, -44, 'z'], [14, 44, 'z'], [44, 18, 'x'],
];
export const ramps = resolveRamps(centers, level);

/**
 * @param {[number,number,string][]} centers
 * @param {(x:number,z:number) => number} level
 */
export function resolveRamps(centers, level) {
  return centers.map(([x, z, axis]) => {
    const dx = axis === 'x' ? halfRun : 0, dz = axis === 'z' ? halfRun : 0;
    const from = level(x - dx, z - dz), to = level(x + dx, z + dz);
    return { x, z, dx, dz, from, to };
  });
}

function level(x, z) {
  if (x < -48 && z < -44) return 9;
  if (x < -32 && z < -32) return 6;
  if ((x < -24 && z < 24) || (x < -8 && z < -12) || x >= 44) return 3;
  return x < 20 && z >= 44 ? -3 : 0;
}

export function terraces() {
  return terraceField(64, level, ramps, 12);
}

/** @param {import('../../forge/contours.ts').WallMap} [contours] */
export function terraceField(edge, level, ramps, amplitude = null, contours = undefined) {
  // Both planes meet on a grid diagonal, never on two superimposed meshes.
  const joins=contours?.joins??[];
  const rotated=ramps.filter(r=>r.anchor?.downZ);
  const straight=ramps.filter(r=>!r.anchor?.downZ);
  const corners=new Map(),surface=new Set(),passages=new Set();
  const key=(x,z)=>z*1024+x;
  for(const j of joins) for(const box of j.boxes){
    const {left,top,width,depth}=box;
    for(let x=left;x<=left+width;x++) for(let z=top;z<=top+depth;z++){
      surface.add(key(x,z));
      if(box===j.area) corners.set(key(x,z),j);
      if(x<left+width && z<top+depth) passages.add(key(x,z));
    }
  }
  // Na grade girada, fileiras pares têm três pontos e ímpares têm dois.
  // Os oito intervalos projetados medem juntos 5 m na direção da descida.
  const moved=new Map(),border=new Set();
  for(const lane of rotated){
    const r=lane.anchor;
    for(let row=0;row<=8;row++) for(let col=-2;col<=2;col++){
      if((row+col)%2) continue;
      const x=r.x+r.down*(row+col)/2,z=r.z+r.downZ*(row-col)/2;
      const d=run*row/8,{min,max}=spanAt(lane,d);
      const p=rampPoint(r,d,min+(col+2)*(max-min)/4);
      moved.set(key(x,z),{x,z,p,h:lane.from+(lane.to-lane.from)*row/8});
      for(let i=x-2;i<=x+1;i++) for(let j=z-2;j<=z+1;j++) border.add(key(i,j));
    }
  }
  const diagonalAt=(x,z)=>rotated.some(l=>onLane(l.anchor,l,x,z));
  function rampAt(x, z, margin = 0) {
    return straight.find(r => Math.abs(x-r.x) <= (r.dx || 2)+margin && Math.abs(z-r.z) <= (r.dz || 2)+margin);
  }

  // Uma fileira de vértices irregulares entre os lábios de cada escarpa.
  function vertex(x, z) {
    const shifted=moved.get(key(x,z));
    if(shifted) return shifted.h;
    const j=corners.get(key(x,z));
    if(j){
      const dx=(x-j.x)*j.sx,dz=(z-j.z)*j.sz;
      const distance=j.inner?Math.max(Math.min(dx,dz),dx-j.limitX,dz-j.limitZ):Math.max(dx,dz);
      const low=level(j.x+j.sx*.5,j.z+j.sz*.5);
      return low+3*(1-distance/run);
    }
    const r = rampAt(x, z);
    if (r) return r.from + (r.to-r.from) * (0.5 + ((x-r.x)*r.dx + (z-r.z)*r.dz)/(2*(r.dx*r.dx+r.dz*r.dz)));
    const adjusted=contours?.height(x,z);
    if(adjusted!==undefined) return adjusted;
    const a = level(x-.5,z-.5), b = level(x+.5,z-.5), c = level(x-.5,z+.5), d = level(x+.5,z+.5);
    if (a === b && a === c && a === d) return a;
    return (a+b+c+d)/4 + .42*Math.sin(x*12.3+z*7.9);
  }

  // Reserva a pista inteira e prolonga a transição nos ombros até o piso plano.
  function rampMask(x,z) {
    if(contours){
      if(diagonalAt(x,z) || surface.has(key(x,z))) return 1;
      const lane=rampAt(x,z);
      if(!lane) return 0;
      if(!lane.left && !lane.right) return 1;
      const r=lane.anchor;
      const d=(lane.dx?x-r.x:z-r.z)*r.down;
      const u=lane.dx?z-r.z:x-r.x;
      const {min,max}=spanAt(lane,d);
      return u>=min-1e-5 && u<=max+1e-5 ? 1 : 0;
    }
    const r = rampAt(x,z) ?? rampAt(x,z,1);
    if (!r) return 0;
    const along = Math.abs(r.dx ? x-r.x : z-r.z);
    const across = Math.abs(r.dx ? z-r.z : x-r.x);
    if (across <= 2) return 1;
    return Math.min(1, along/((r.dx||r.dz)-1));
  }

  // A máscara contínua cobre cotas intermediárias de uma parede alta.
  function highWall(x,z) {
    if (amplitude != null || diagonalAt(x,z) || surface.has(key(x,z)) || rampAt(x,z)) return 0;
    const a=level(x-.5,z-.5), b=level(x+.5,z-.5), c=level(x-.5,z+.5), d=level(x+.5,z+.5);
    return Math.max(a,b,c,d)-Math.min(a,b,c,d)>3 ? 1 : 0;
  }

  const field = heightfield(edge, edge + 48, amplitude, vertex, contours?.diagonal);
  const margins=[];
  for(const r of straight){
    if(!r.left && !r.right) continue;
    const point=(d,u)=>rampPoint(r.anchor,d,u);
    // Distribui os quatro intervalos entre os dois limites efetivos.
    for(let d=0;d<run;d++){
      const {min,max}=spanAt(r,d);
      for(let u=-2;u<=2;u++){
        const across=min+(u+2)*(max-min)/4;
        if(across===u) continue;
        const {x,z}=point(d,u);
        const moved=point(d,across);
        field.moveVertex(x,z,moved.x,moved.z);
      }
    }
    // Cada faixa de 25 cm reserva a borda mais estreita para o navegador.
    for(let d=0;d<run;d+=.25){
      const {min,max}=spanAt(r,d);
      for(const [side,w] of [[-1,2+min],[1,2-max]]){
        if(!w) continue;
        const {x,z}=point(d+.125,side*(2-w/2));
        margins.push({x,z,width:r.dx ? .25 : w,depth:r.dx ? w : .25});
      }
    }
  }
  // Afasta o pé do ombro sem alterar sua cota nem a fileira plana superior.
  for(const {anchor:r} of rotated) for(let row=1;row<8;row+=2) for(const side of [-1,1]){
    const x=r.x+r.down*(row+3*side)/2,z=r.z+r.downZ*(row-3*side)/2;
    field.moveVertex(x,z,x+.4*r.down*side,z-.4*r.downZ*side);
  }
  for(const {x,z,p} of moved.values()) field.moveVertex(x,z,p.x,p.z);
  field.rebuild(rotated.length?(a,b,c,angle)=>{
    if(angle>maxSlope && [a,b,c].every(([x,z])=>diagonalAt(x,z)))
      throw Error('Inclinação da rampa diagonal excede 35°.');
  }:undefined);
  // Só refina a colisão nos metros atravessados pelas faces deslocadas.
  for(const k of border){
    const z=Math.round(k/1024),x=k-z*1024;
    for(let j=0;j<4;j++){
      const pz=z+(j+.5)/4;
      let start=0;
      for(let i=0;i<=4;i++){
        const px=x+(i+.5)/4;
        if(i<4 && !diagonalAt(px,pz) && field.slope(px,pz)>.001) continue;
        if(i>start) margins.push({x:x+(i+start)/8,z:pz,width:(i-start)/4,depth:.25});
        start=i+1;
      }
    }
  }
  // Fora das rampas até o ombro quase plano de uma escarpa fica bloqueado.
  const blocks = field.barriers(0, (x,z) => border.has(key(x,z)) || (passages.has(key(x,z)) || !!rampAt(x+.5,z+.5)) && field.maxSlope(x,z)<=35);
  blocks.push(...margins.sort((a,b)=>a.z-b.z || a.x-b.x));
  function unstable(x,z,radius) {
    const pad = radius+.3;
    if (Math.max(Math.abs(x),Math.abs(z)) > edge && field.slope(x,z) > 0) return true;
    return diagonalAt(x,z) || passages.has(key(Math.floor(x),Math.floor(z))) || !!rampAt(x,z,pad+1) || blocks.some(b =>
      Math.abs(x-b.x)<pad+b.width/2 && Math.abs(z-b.z)<pad+b.depth/2);
  }
  const paths = ramps.map(({ x, z, dx, dz }) => [[x-dx, z-dz], [x+dx, z+dz]]);
  return { ...field, projection:contours?.projection, terrain:field.height, blocks, unstable, paths, rampMask, highWall };
}
