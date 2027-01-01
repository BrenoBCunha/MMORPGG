import { localPoint, junctions, contains, owner, rampBounds, rampPoint, onLane, run, spanAt, type RampAnchor, type Taper } from './ramp.ts';
import { WallMap, cellKey, traceContours } from './contours.ts';
import { alphabet } from './custom.ts';
import { materials, tiles } from './catalog.ts';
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

export const floors = materials.map(m=>m.id);
export const rocks = tiles.map(m=>m.id);
export const palettes = { ground:floors, cliff:[...rocks,'earth'], ramp:floors };
export const names: Record<string,string> = Object.fromEntries(materials.map(m=>[m.id,m.name]));
export const edgeKey = (e:Edge) => [e.axis,e.x,e.z].join('/');

// O eixo atravessa a divisa. A coordenada transversal identifica o segmento de 4 m.
export function wallsOf(s:ForgeSource,base?:WallMap):WallMap {
  const walls = new WallMap();
  walls.joins=junctions(s.ramps);
  const ramps=s.ramps.filter(r=>!r.downZ).sort((a,b)=>a.x-b.x || a.z-b.z);
  const add = (e:Edge) => walls.set(edgeKey(e),e);
  const half=s.size/2;
  for (const [j,row] of s.levels.entries()) for (const [i,h] of row.entries()) {
    const x=i*4-half+2,z=j*4-half+2;
    if(i && row[i-1]!==h) add({x:x-2,z,axis:'x'});
    if(j && s.levels[j-1]![i]!==h) add({x,z:z-2,axis:'z'});
  }
  // Ombros ao lado da pista também podem expor rocha.
  for(const r of ramps) for(const side of [-2,2]){
    const cross=r.axis==='x'?'z':'x';
    const shared=ramps.some(n=>n.axis===r.axis && n.down===r.down &&
      n[r.axis]===r[r.axis] && n[cross]===r[cross]+2*side);
    if(shared && r.down) continue;
    if(walls.joins.some(j=>(j.a===r || j.b===r) && j[cross]===r[cross]+side)) continue;
    for(const offset of r.down?[2*r.down,6*r.down]:[-2,2]){
      const x=r.x+(r.axis==='x'?offset:side),z=r.z+(r.axis==='x'?side:offset);
      if(Math.max(Math.abs(x),Math.abs(z))<half) add({x,z,axis:cross});
    }
  }
  for(const r of ramps) walls.delete(edgeKey(r));
  traceContours(s,walls);
  // Os cortes originais continuam ativos fora da pista, inclusive no patamar.
  const original=s.ramps.some(r=>r.down) ? (base??wallsOf({...s,ramps:[]})) : undefined;
  if(s.contours==='diagonal' && original){
    for(const [key,height] of original.heights) walls.heights.set(key,height);
    for(const key of original.splits) walls.splits.add(key);
    for(const [key,face] of original.cells){
      if(face.projection<3) continue;
      if(walls.has(edgeKey(face.edge))){
        walls.cells.set(key,face);
        continue;
      }
      // Se o corte diagonal compartilhava a aresta substituída pela rampa, herda a aresta vizinha do mesmo nó.
      const z=Math.round(key/1024),x=key-z*1024;
      const nx=Math.floor((x+2)/4)*4,nz=Math.floor((z+2)/4)*4;
      let partner:Edge|undefined;
      for(let iz=nz-2;iz<nz+2 && !partner;iz++) for(let ix=nx-2;ix<nx+2 && !partner;ix++){
        const other=original.cells.get(cellKey(ix,iz));
        if(other && other.projection===face.projection && walls.has(edgeKey(other.edge))) partner=other.edge;
      }
      if(partner) walls.cells.set(key,{edge:partner,projection:face.projection});
    }
  }
  // Alinha a triangulação e a máscara de escarpa aos limites adaptativos nos dois lados da rampa.
  if(original) for(const r of ramps){
    if(!r.down) continue;
    const taper=measureTop(s,r,original);
    if(!taper.left && !taper.right) continue;
    const cross=r.axis==='x'?'z':'x';
    const cell=(d0:number,u0:number)=>r.axis==='x'
      ? {x:r.x+(r.down===1?d0:-(d0+1)),z:r.z+u0}
      : {x:r.x+u0,z:r.z+(r.down===1?d0:-(d0+1))};
    const setSplit=(d0:number,u0:number,diag:boolean)=>{
      const {x,z}=cell(d0,u0);
      if(x< -half || x>=half || z< -half || z>=half) return;
      const k=cellKey(x,z);
      if(diag) walls.splits.add(k); else walls.splits.delete(k);
    };
    const fillCell=(d0:number,u0:number,edge:Edge|undefined,projection?:number)=>{
      if(!edge) return;
      const {x,z}=cell(d0,u0);
      if(x< -half || x>=half || z< -half || z>=half) return;
      const k=cellKey(x,z);
      if(!walls.cells.has(k)) walls.cells.set(k,{edge,projection:projection??(cross==='x'?1:2)});
    };
    const shoulder=(side:number,offset:number)=>{
      const x=r.x+(r.axis==='x'?offset:side),z=r.z+(r.axis==='x'?side:offset);
      return walls.get(edgeKey({x,z,axis:cross}));
    };
    if(taper.left){
      const diag=r.down===-1;
      for(let u0=-3;u0<-2+taper.left;u0++) setSplit(-1,u0,diag);
      for(let d0=0;d0<run;d0++) setSplit(d0,-3,diag);
      const near=shoulder(-2,2*r.down),far=shoulder(-2,6*r.down);
      for(let d0=0;d0<run;d0++){
        const {min}=spanAt(taper,d0);
        for(let u0=-2;u0<min-1e-6;u0++) fillCell(d0,u0,d0<4?near:(far??near));
      }
      if(taper.left===2){
        const adj=cell(-1,-1);
        const ref=walls.cells.get(cellKey(adj.x,adj.z));
        fillCell(-1,0,ref?.edge??shoulder(-2,-2*r.down)??near,ref?.projection);
      }
    }
    if(taper.right){
      const diag=r.down===1;
      for(let u0=2-taper.right;u0<=2;u0++) setSplit(-1,u0,diag);
      for(let d0=0;d0<run;d0++) setSplit(d0,2,diag);
      const near=shoulder(2,2*r.down),far=shoulder(2,6*r.down);
      for(let d0=0;d0<run;d0++){
        const {max}=spanAt(taper,d0);
        for(let u0=Math.floor(max+1e-6);u0<2;u0++) fillCell(d0,u0,d0<4?near:(far??near));
      }
      if(taper.right===2){
        const adj=cell(-1,0);
        const ref=walls.cells.get(cellKey(adj.x,adj.z));
        fillCell(-1,-1,ref?.edge??shoulder(2,-2*r.down)??near,ref?.projection);
      }
    }
  }
  // Replace stale cliff picks and splits only where a new surface takes over.
  for(const r of ramps){
    if(!r.down) continue;
    const t=measureTop(s,r,original);
    const {min,max}=spanAt(t,0);
    for(let u=min;u<max;u++){
      const p=rampPoint(r,-.5,u+.5);
      const k=cellKey(Math.floor(p.x),Math.floor(p.z));
      if((original?.cells.get(k)?.projection??0)>=3) walls.cells.delete(k);
    }
  }
  for(const j of walls.joins){
    if(j.inner){
      const acrossX=lip(s,j.b,original),acrossZ=lip(s,j.a,original);
      j.limitX=4-(j.sx>0?acrossX.right:acrossX.left);
      j.limitZ=4-(j.sz>0?acrossZ.right:acrossZ.left);
      // The two exit faces share the toe with the lower plain.
      for(const [u,v] of [[5,4],[4,5]] as const){
        const k=cellKey(j.x+j.sx*u+(j.sx<0?-1:0),j.z+j.sz*v+(j.sz<0?-1:0));
        walls.cells.delete(k);
        if(j.sx===j.sz) walls.splits.add(k); else walls.splits.delete(k);
      }
    }
    const {left,top}=j.area;
    for(let x=left;x<left+run;x++) for(let z=top;z<top+run;z++){
      const key=cellKey(x,z);
      walls.cells.delete(key);
      if(j.sx===j.sz) walls.splits.add(key); else walls.splits.delete(key);
    }
  }
  if(original) for(const r of s.ramps){
    if(!r.downZ) continue;
    const lip=diagonalLip(original,r);
    if(!lip) continue;
    // Cada lado do trapézio coincide com uma diagonal de célula da grade.
    const {left,top}=rampBounds(r);
    for(let x=left;x<left+8;x++) for(let z=top;z<top+8;z++){
      const {d,u}=localPoint(r,x+.5,z+.5);
      const row=Math.round(d*Math.SQRT2),col=Math.abs(Math.round(u*Math.SQRT2));
      const key=cellKey(x,z);
      const end=(row===0 || row===8) && col<2;
      // A segunda aresta paralela evita dentes de serra na base do ombro.
      const side=(col===2 || col===3) && row>0 && row<8;
      if(end || side){
        if((r.down===r.downZ)===side) walls.splits.add(key); else walls.splits.delete(key);
      }
      if(row>=0 && row<=8 && col<=4){
        if(row>0 && row<8 && col<2) walls.cells.delete(key);
        else if(!walls.cells.has(key)) walls.cells.set(key,{edge:lip.edge,projection:r.down===r.downZ?3:4});
      }
    }
  }
  return walls;
}

export function diagonalLip(walls:WallMap,r:RampAnchor){
  return walls.lips.find(l=>l.x===r.x && l.z===r.z && l.down===r.down && l.downZ===r.downZ);
}

export function snapDiagonal(walls:WallMap,p:Point):RampAnchor|undefined {
  let best=1.6,choice:RampAnchor|undefined;
  for(const {x,z,down,downZ} of walls.lips){
    const {d,u}=localPoint({x,z,axis:'x',down,downZ},p.x,p.z);
    const distance=Math.hypot(d-Math.SQRT1_2,u);
    if(distance>=best) continue;
    best=distance;
    choice={x,z,axis:'x',down,downZ};
  }
  return choice;
}

// Mesma regra dos vértices não deslocados do heightfield, sem ruído nas cotas planas.
export function flatLevel(s:ForgeSource,base:WallMap,x:number,z:number){
  const adjusted=base.height(x,z);
  if(adjusted!==undefined) return adjusted;
  const index=(v:number)=>Math.floor((v+s.size/2)/4);
  const h=s.levels[index(z-.5)]?.[index(x-.5)];
  return [-.5,.5].every(i=>[-.5,.5].every(j=>s.levels[index(z+j)]?.[index(x+i)]===h))?h:undefined;
}

export function wallAt(walls:WallMap,p:Point) {
  return walls.cells.get(cellKey(Math.floor(p.x),Math.floor(p.z)))?.edge;
}

export { rampBounds } from './ramp.ts';

// A borda final pertence ao próximo metro, como na textura de controle.
export function lip(s:ForgeSource,r:RampAnchor,base?:WallMap):Taper {
  if(!r.down) return {left:0,right:0};
  const walls=s.contours==='diagonal' ? base??wallsOf({...s,ramps:[]}) : undefined;
  if(r.downZ){
    const cut=walls && diagonalLip(walls,r);
    if(!cut) return {left:2,right:2};
    function insetDiagonal(side:number){
      for(const step of [1,2]){
        if(flatLevel(s,walls!,r.x+side*step*r.down!,r.z-side*step*r.downZ!)!==cut!.from)
          return step===1?2:2-Math.SQRT2;
      }
      return 0;
    }
    return {left:insetDiagonal(-1),right:insetDiagonal(1)};
  }
  const index=(v:number)=>Math.max(0,Math.min(s.levels.length-1,Math.floor((v+s.size/2)/4)));
  const level=(x:number,z:number)=>s.levels[index(z)]![index(x)]!;
  const center=rampPoint(r,-1,0);
  const high=level(center.x,center.z);
  // Primeira fileira plana acima da escarpa, com os cortes diagonais originais.
  function flat(u:number){
    const {x,z}=rampPoint(r,-1,u);
    const adjusted=walls?.height(x,z);
    if(adjusted!==undefined) return adjusted===high;
    return [-.5,.5].every(i=>[-.5,.5].every(j=>level(x+i,z+j)===high));
  }
  function inset(sign:number){
    if(!flat(0)) return 2;
    for(let i=1;i<=2;i++) if(!flat(i*sign)) return 3-i;
    return 0;
  }
  return {left:inset(-1),right:inset(1)};
}

export function measureTop(s:ForgeSource,r:RampAnchor,base?:WallMap):Taper {
  const t=lip(s,r,base);
  for(const j of junctions(s.ramps)){
    if(j.a!==r && j.b!==r) continue;
    if(j.inner) return {left:0,right:0};
    const cross=r.axis==='x'?'z':'x';
    t[j[cross]<r[cross]?'left':'right']=0;
  }
  return t;
}

export function rampAt(source:ForgeSource,p:Point,base?:WallMap) {
  for(const j of junctions(source.ramps)){
    if(j.boxes.some(b=>contains(b,p.x,p.z))) return owner(j,p.x,p.z) as ForgeSource['ramps'][number];
  }
  return source.ramps.find(r=>{
    const {left,top,width,depth}=rampBounds(r);
    return p.x>=left && p.x<=left+width && p.z>=top && p.z<=top+depth && onLane(r,measureTop(source,r,base),p.x,p.z);
  });
}

// Os índices de palettes.ramp são códigos persistentes do formato v1.
// Ponto e sufixo ausente herdam o material anterior à pintura métrica.
function codeAt(line:string|undefined,index:number,base:number) {
  const c=line?.[index];
  return !c || c==='.' ? base : alphabet.indexOf(c);
}

function indexOf(s:ForgeSource,ids:string[],id:string){
  const index=ids.indexOf(id);
  return index>=0?index:ids.length+(s.custom?.findIndex(m=>m.id===id)??-1);
}

export function groundCode(s:ForgeSource,i:number,j:number) {
  return codeAt(s.groundPaint?.[j],i,indexOf(s,floors,s.ground[j>>2]![i>>2]!));
}

export function rampCode(s:ForgeSource,r:ForgeSource['ramps'][number],index:number) {
  return codeAt(r.paint,index,indexOf(s,palettes.ramp,r.material??'earth'));
}

export const fineScale=4;

// Cada linha não vazia guarda o primeiro X e a faixa alterada, sem margens.
export function packRow(row:string) {
  const start=row.search(/[^.]/);
  return start<0?'':start+':'+row.slice(start).replace(/\.+$/,'');
}

export function unpackRow(row:string) {
  if(!row) return '';
  const colon=row.indexOf(':');
  return '.'.repeat(Number(row.slice(0,colon)))+row.slice(colon+1);
}

function fineCode(rows:string[]|undefined,x:number,z:number,base:number) {
  const row=rows?.[Math.floor(z*fineScale)];
  return row ? codeAt(unpackRow(row),Math.floor(x*fineScale),base) : base;
}

export function materialAt(s:ForgeSource,mode:Surface,p:Point,walls?:WallMap,base?:WallMap) {
  const half=s.size/2;
  if(p.x < -half || p.z < -half || p.x >= half || p.z >= half) return;
  const x=Math.floor(p.x),z=Math.floor(p.z);
  const ids=floors.concat(s.custom?.map(m=>m.id)??[]);
  if(mode==='ground') return ids[fineCode(s.fine,p.x+half,p.z+half,groundCode(s,x+half,z+half))];
  if(mode==='ramp') {
    const join=junctions(s.ramps).find(j=>j.boxes.some(b=>contains(b,p.x,p.z)));
    if(join) return ids[joinCode(s,join,p.x,p.z)];
    const ramp=rampAt(s,p,base);
    if(!ramp) return;
    const {left,top,width,depth}=rampBounds(ramp);
    const u=Math.min(width-1e-6,p.x-left),v=Math.min(depth-1e-6,p.z-top);
    return ids[fineCode(ramp.fine,u,v,rampCode(s,ramp,Math.floor(v)*width+Math.floor(u)))];
  }
  const wall=wallAt(walls??wallsOf(s),p);
  return wall && (s.walls?.find(w=>edgeKey(w)===edgeKey(wall))?.material ?? s.cliff);
}

// Paint on an automatically generated area never overwrites the ground underneath.
function joinCode(s:ForgeSource,j:ReturnType<typeof junctions<ForgeSource['ramps'][number]>>[number],x:number,z:number){
  const r=owner(j,Math.floor(x)+.5,Math.floor(z)+.5);
  const extra=j.extras.find(b=>contains(b,x,z));
  const box=extra??rampBounds(r);
  const layer=extra?s.joins?.find(p=>p.x===box.left && p.z===box.top):r;
  const u=x-box.left,v=z-box.top;
  const base=indexOf(s,palettes.ramp,r.material??'earth');
  return fineCode(layer?.fine,u,v,codeAt(layer?.paint,Math.floor(v)*box.width+Math.floor(u),base));
}

function fillJoins(s:ForgeSource,pixels:Uint8Array,scale:number){
  const width=s.size*scale;
  for(const j of junctions(s.ramps)) for(const {left,top,width:w,depth} of j.boxes){
    for(let v=0;v<depth*scale;v++) for(let u=0;u<w*scale;u++){
      const x=left+(u+.5)/scale,z=top+(v+.5)/scale;
      const i=(left+s.size/2)*scale+u,k=(top+s.size/2)*scale+v;
      pixels[(k*width+i)*4+2]=1+joinCode(s,j,x,z);
    }
  }
  return pixels;
}

// Um texel por metro. R piso, G rocha, B pista (zero fora dela), A eixo da parede.
function meterPixels(s:ForgeSource) {
  const pixels=new Uint8Array(s.size*s.size*4);
  const walls=wallsOf(s);
  const painted=new Map(s.walls?.map(w=>[edgeKey(w),w.material]));
  // 255 aponta para a terra já residente em dirtMap, fora da matriz de rochas.
  const wallLayer=(id:string)=>id==='earth'?255:indexOf(s,rocks,id);
  const fallback=wallLayer(s.cliff);
  for(let j=0;j<s.size;j++) for(let i=0;i<s.size;i++) {
    const k=(j*s.size+i)*4;
    pixels[k]=groundCode(s,i,j);
    pixels[k+1]=fallback;
  }
  for(const [key,{edge,projection}] of walls.cells){
    const z=Math.round(key/1024),x=key-z*1024;
    const k=((z+s.size/2)*s.size+x+s.size/2)*4;
    pixels[k+1]=wallLayer(painted.get(edgeKey(edge))??s.cliff);
    pixels[k+3]=projection;
  }
  for(const r of s.ramps) {
    const {left,top,width,depth}=rampBounds(r);
    for(let j=0;j<depth;j++) for(let i=0;i<width;i++){
      const k=((top+j+s.size/2)*s.size+left+i+s.size/2)*4;
      pixels[k+2]=1+rampCode(s,r,j*width+i);
      // 5 e 6 identificam a tangente dos ombros, apenas na textura de controle.
      if(r.downZ) pixels[k+3]=r.down===r.downZ?5:6;
    }
  }
  return pixels;
}

export function maskSize(s:ForgeSource) {
  return s.fine || s.joins?.some(p=>p.fine) || s.ramps.some(r=>r.fine) ? s.size*fineScale : s.size;
}

// Replica o RGBA métrico e substitui só o canal pintado. G/A continuam por segmento.
export function paintPixels(s:ForgeSource,buffer?:Uint8Array) {
  const base=meterPixels(s), width=maskSize(s);
  if(width===s.size) return fillJoins(s,base,1);
  const out=buffer?.length===width*width*4 ? buffer : new Uint8Array(width*width*4);
  const src=new Uint32Array(base.buffer),dst=new Uint32Array(out.buffer,out.byteOffset,out.length/4);
  for(let j=0;j<s.size;j++){
    const start=j*fineScale*width;
    for(let i=0;i<s.size;i++){
      const offset=start+i*fineScale;
      const rgba=src[j*s.size+i]!;
      for(let n=0;n<fineScale;n++) dst[offset+n]=rgba;
    }
    for(let k=1;k<fineScale;k++) dst.copyWithin(start+k*width,start,start+width);
  }
  function overlay(rows:string[],left:number,top:number,channel:number){
    rows.forEach((row,j)=>{
      if(!row) return;
      const colon=row.indexOf(':');
      const start=Number(row.slice(0,colon));
      const offset=((top*fineScale+j)*width+left*fineScale+start)*4+channel;
      for(let i=colon+1;i<row.length;i++) if(row[i]!=='.')
        out[offset+4*(i-colon-1)]=alphabet.indexOf(row[i]!)+(channel===2?1:0);
    });
  }
  if(s.fine) overlay(s.fine,0,0,0);
  for(const r of s.ramps) if(r.fine){
    const box=rampBounds(r);
    overlay(r.fine,box.left+s.size/2,box.top+s.size/2,2);
  }
  return fillJoins(s,out,fineScale);
}

// Na GPU o corte ocorre por fragmento sobre a tinta original. Na CPU,
// classifique cada centro de texel sem perder os dados de pintura do mapa.
export function surfacePixels(s:ForgeSource,buffer?:Uint8Array) {
  const pixels=paintPixels(s,buffer);
  const width=maskSize(s),scale=width/s.size;
  const base=s.ramps.some(r=>r.down)?wallsOf({...s,ramps:[]}):undefined;
  for(const r of s.ramps){
    const taper=measureTop(s,r,base);
    if(!r.downZ && !taper.left && !taper.right) continue;
    const b=rampBounds(r);
    for(let j=0;j<b.depth*scale;j++) for(let i=0;i<b.width*scale;i++){
      if(onLane(r,taper,b.left+(i+.5)/scale,b.top+(j+.5)/scale)) continue;
      const row=(b.top+s.size/2)*scale+j,col=(b.left+s.size/2)*scale+i;
      pixels[4*(row*width+col)+2]=0;
    }
  }
  return pixels;
}
