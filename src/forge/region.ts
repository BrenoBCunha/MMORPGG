import prototype from '../data/prototype.json' with { type: 'json' };
import { junctions, rampPoint, run, maxSlope, rampProfile, rampBox, type RampAnchor } from './ramp.ts';
import { terraceField } from '../data/regions/terraces.js';
import { randomSequence } from '../world/forest.ts';
import { loadRegion, type RegionObject, type Spawn } from '../world/region.ts';
import type { PositionXZ, ObstacleFootprint as Rect } from '../simulation/navigation.ts';
import { diagonalLip, flatLevel, lip, measureTop, fineScale, rampBounds, validTransitions, type Transitions, elevation, levels as allowedLevels, palettes, wallsOf, edgeKey, type Wall } from './terrain.ts';
import { alphabet, compact, validCustom, type Custom } from './custom.ts';
import { published, assets, materials, validScales, type TileScale } from './catalog.ts';
import { PlacementIndex, footprint, obstruction, overlaps, type Placement } from './placement.ts';

export const sizes = [8, 16, 32, 64, 128, 256];
export type ForgeSource = {
  version: 1; id: string; name: string; size: number; seed: number;
  contours?: 'square'|'diagonal';
  levels: number[][]; ground: string[][]; cliff: string;
  groundPaint?: string[];
  fine?: string[];
  custom?: Custom[];
  scales?: TileScale[];
  transitions?: Transitions;
  joins?: {x:number;z:number;paint?:string;fine?:string[]}[];
  ramps: (RampAnchor & { material?: string; paint?: string; fine?: string[] })[];
  walls?: Wall[];
  objects: Placement[];
  cleared?:string[];
  vegetation: (Rect & { asset: string; count: number })[];
  exclusions: Rect[]; blocked: Rect[];
  start: string; spawns: Spawn[];
  water: []; connections: [];
};

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw Error(message);
}

export function createRegion(size = 128): ForgeSource {
  check(sizes.includes(size), 'Dimensão inválida');
  const grid = <T>(value: T) => Array.from({ length: size / 4 }, () => Array<T>(size / 4).fill(value));
  return { version: 1, id: 'nova', name: 'Nova região', size, seed: 1,
    contours:'diagonal', levels: grid(0), ground: grid('grass'), cliff: 'a', ramps: [], objects: [],
    vegetation: [], exclusions: [], blocked: [], water: [], connections: [],
    start: 'inicio', spawns: [{ id: 'inicio', x: 0, z: 0, headingDegrees: 45 }] };
}

function diagonalProfile(s:ForgeSource,r:RampAnchor,base:ReturnType<typeof wallsOf>){
  const cut=diagonalLip(base,r);
  check(!!cut && cut.from-cut.to===elevation.step,'Selecione uma escarpa diagonal de 3 m no contorno B.');
  for(let d=3;d<=9;d++) for(let u=-2;u<=2;u++){
    if((d+u)%2) continue;
    const x=r.x+r.down!*(d+u)/2,z=r.z+r.downZ!*(d-u)/2;
    check(flatLevel(s,base,x,z)===cut.to,'Falta piso livre para 5 m de rampa diagonal.');
  }
  const dx=r.down!*run*Math.SQRT1_2/2,dz=r.downZ!*run*Math.SQRT1_2/2;
  return {x:r.x+dx,z:r.z+dz,dx,dz,from:cut.from,to:cut.to};
}

export function compileRegion(input: unknown) {
  const source = input as ForgeSource;
  check(source?.version === 1 && sizes.includes(source.size), 'Versão ou dimensão inválida');
  const { size, levels, ground, seed, ramps, blocked, exclusions, vegetation, objects, spawns } = source;
  const edge = size / 2, n = size / 4;
  check(source.contours===undefined || source.contours==='square' || source.contours==='diagonal','Contorno inválido.');
  check(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'Semente inválida');
  check([levels, ground, ramps, blocked, exclusions, vegetation, objects, spawns, source.water,
    source.connections].every(Array.isArray) && !source.water.length && !source.connections.length,
    'Listas inválidas ou extensão ainda indisponível');
  for (const grid of [levels, ground]) {
    check(grid.length === n && grid.every(row => Array.isArray(row) && row.length === n), 'Grade inválida');
  }
  check(source.custom===undefined || validCustom(source.custom),'Texturas personalizadas inválidas.');
  const customIds=source.custom?.map(m=>m.id)??[];
  const paintCodes=alphabet.slice(0,materials.length+customIds.length);
  const supported=(id:string,layer:'ground'|'cliff'|'ramp')=>palettes[layer].includes(id)||customIds.includes(id);
  check(supported(source.cliff, 'cliff') && ground.every(row => row.every(id => supported(id,'ground'))),
    'Material desconhecido');
  check(levels.every(row=>row.every(h=>allowedLevels.includes(h))), 'Altitude fora dos níveis permitidos.');
  check(ramps.every(r=>r && (r.material===undefined || supported(r.material,'ramp'))), 'Material de rampa inválido.');
  function inside({ x,z,width,depth }: Rect) {
    return [x,z,width,depth].every(Number.isFinite) && width > 0 && depth > 0 &&
      Math.abs(x)+width/2 <= edge && Math.abs(z)+depth/2 <= edge;
  }
  check([...blocked,...exclusions,...vegetation].every(inside), 'Área fora dos limites');
  const index = (v: number) => Math.max(0, Math.min(n-1, Math.floor((v+edge)/4)));
  const level = (x: number,z: number) => levels[index(z)]![index(x)]!;
  const lanes: Rect[] = [];
  check(source.transitions===undefined || validTransitions(source.transitions),
    'Suavização e irregularidade devem ser percentuais inteiros de 0 a 100.');
  check(source.scales===undefined || validScales(source.scales,source.custom),'Escalas inválidas.');
  const invalidCode=new RegExp('[^.'+paintCodes+']');
  function validFine(rows:string[]|undefined,width:number,depth:number,invalid:RegExp) {
    return rows===undefined || (Array.isArray(rows) && rows.length===depth*fineScale &&
      rows.every(row=>{
        if(row==='') return true;
        if(typeof row!=='string' || row.length>width*fineScale+5) return false;
        const colon=row.indexOf(':');
        const start=row.slice(0,colon), codes=row.slice(colon+1);
        return /^(0|[1-9][0-9]{0,3})$/.test(start) && colon>0 && codes.length>0 &&
          !invalid.test(codes) && !codes.startsWith('.') && !codes.endsWith('.') &&
          Number(start)+codes.length<=width*fineScale;
      }));
  }
  check(validFine(source.fine,size,size,invalidCode) && ramps.every(r=>{
    const box=rampBounds(r);
    return validFine(r.fine,box.width,box.depth,invalidCode);
  }), 'Pintura livre inválida.');
  const {groundPaint}=source;
  check(groundPaint===undefined || (Array.isArray(groundPaint) && groundPaint.length===size &&
    groundPaint.every(row=>typeof row==='string' && row.length<=size && !invalidCode.test(row))),
    'Pintura de solo inválida.');
  check(ramps.every(r=>r.paint===undefined || (typeof r.paint==='string' && r.paint.length<=rampBox(r).width*rampBox(r).depth &&
    !invalidCode.test(r.paint))), 'Pintura de rampa inválida.');
  const base=ramps.some(r=>r.down)?wallsOf({...source,ramps:[]}):undefined;
  const joins=junctions(ramps);
  const extras=new Map(joins.flatMap(j=>j.extras).map(b=>[b.left+1024*b.top,b]));
  check(source.joins===undefined || Array.isArray(source.joins) && source.joins.every(p=>{
    if(!p) return false;
    const key=p.x+1024*p.z,b=extras.get(key);
    return b && b.left===p.x && b.top===p.z && extras.delete(key) &&
      validFine(p.fine,b.width,b.depth,invalidCode) &&
      (p.paint===undefined || typeof p.paint==='string' && p.paint.length<=b.width*b.depth && !invalidCode.test(p.paint));
  }),'Pintura de encontro inválida.');
  const resolved=ramps.map((r,i)=>{
    const {x,z,axis,down}=r;
    const alongX=axis==='x';
    if(r.downZ!==undefined){
      check(alongX && (r.downZ===1 || r.downZ===-1) && (down===1 || down===-1) &&
        source.contours==='diagonal' && Number.isInteger(x) && Number.isInteger(z),'Rampa diagonal inválida. Use o contorno B.');
    }else check((alongX || axis==='z') && (down===undefined || down===1 || down===-1) &&
      (alongX?x:z)%4===0 && Math.abs((alongX?z:x)%4)===2,'Rampa fora da grade.');
    const lane=rampBox(r);
    check(inside(lane) && Math.abs(r[axis])<edge,'Rampa ultrapassa o limite do mapa.');
    check(!blocked.some(b=>overlaps(lane,b)),'Espaço da rampa bloqueado por restrição de navegação.');
    const result=r.downZ?diagonalProfile(source,r,base!):rampProfile(r,level,elevation.step);
    for(let k=0;k<i;k++){
      const other=lanes[k]!,prior=ramps[k]!;
      if(joins.some(j=>j.a===r && j.b===prior || j.a===prior && j.b===r)) continue;
      check(!overlaps(lane,other),'Conflito com outra rampa. As pistas se sobrepõem.');
      const touching=Math.abs(lane.x-other.x)*2<=lane.width+other.width &&
        Math.abs(lane.z-other.z)*2<=lane.depth+other.depth;
      if(touching && (r.downZ || prior.downZ)) throw Error('Encontro com rampa diagonal ainda incompatível.');
      if(touching && (down || prior.down)){
        check(prior.axis===axis && prior.down===down && prior[axis]===r[axis] &&
          level(prior.x,prior.z)===level(x,z),'Conflito com outra rampa. As bordas têm perfis incompatíveis.');
      }
    }
    lanes.push(lane);
    const taper=measureTop(source,r,base);
    check(4-taper.left-taper.right>=2 && (!r.downZ || Math.max(taper.left,taper.right)<2),
      'Largura transitável insuficiente no topo da rampa.');
    return {...result,...taper,anchor:r};
  });
  for(const j of joins){
    const low=level(j.area.left+.5,j.area.top+.5);
    for(const r of [j.a,j.b]){
      const {from,to}=rampProfile(r,level,elevation.step);
      const {left,right}=lip(source,r,base);
      check(Math.min(from,to)===low && left+right<=2,'Cota ou largura insuficiente na curva.');
    }
    for(const {left,top,width,depth} of j.boxes){
      const box={x:left+width/2,z:top+depth/2,width,depth};
      check(inside(box) && !blocked.some(b=>overlaps(box,b)) && !lanes.some((b,i)=>
        ramps[i]!==j.a && ramps[i]!==j.b && overlaps(box,b)),'Conflito na junção de rampas.');
      for(let x=left;x<left+width;x++) for(let z=top;z<top+depth;z++)
        check(level(x+.5,z+.5)===low,'Relevo incompatível na junção de rampas.');
      lanes.push(box);
    }
  }
  const walls=wallsOf(source,base);
  if(source.walls !== undefined) {
    const available=new Map(walls);
    check(Array.isArray(source.walls) && source.walls.every(w=>w && Number.isFinite(w.x) &&
      Number.isFinite(w.z) && (w.axis==='x' || w.axis==='z') && supported(w.material,'cliff')
      && available.delete(edgeKey(w))), 'Material, posição ou segmento de escarpa inválido.');
  }
  const field = terraceField(edge, level, resolved, null, walls);
  for(const [index,{x,z,width,depth}] of lanes.entries()){
    if(ramps[index]?.downZ) continue; // Faces verificadas no rebuild, sem incluir os ombros.
    for(let j=z-depth/2;j<z+depth/2;j++) for(let i=x-width/2;i<x+width/2;i++){
      check(field.maxSlope(i,j)<=maxSlope,'Inclinação incompatível. Uma face da rampa excede 35°.');
    }
  }
  const solids: RegionObject[] = [];
  const placements: Placement[] = [];
  const approaches: Rect[]=[];
  const indexObjects=new PlacementIndex();
  const site={size,lanes,blocks:field.blocks,spawns,blocked};
  const ids = new Set(spawns.map(s => s.id));
  function place(p: Placement, generated: boolean) {
    const asset = assets.get(p.asset);
    check(!!asset && Number.isFinite(p.scale) && p.scale > 0 && Number.isFinite(p.yaw) &&
      (asset.rotation === 'free' || p.yaw === 0), 'Asset ou transformação inválida');
    const rock=asset.category==='rock';
    if(rock) check(Math.max(Math.abs(p.x),Math.abs(p.z))<edge && p.scale<=5,'Pivô ou escala de rocha inválida.');
    const shape=footprint(p,{size,height:field.height});
    const {area,approaches:doors}=shape;
    if(!generated){
      check(rock || inside(area),'Objeto fora dos limites do mapa.');
      const nearby=indexObjects.near(p);
      const reason=obstruction(p,site,nearby);
      check(!reason,reason);
      // Recursos antigos sem apresentação ainda devem respeitar os objetos publicados.
      if(!published.has(p.asset)) for(const other of nearby) check(!obstruction(other,site,[p]),'Conflito de implantação.');
      indexObjects.add(p);
      approaches.push(...doors);
    }else if(!inside(area) || lanes.some(b=>overlaps(area,b)) || field.blocks.some(b=>overlaps(area,b))) return false;
    if (generated && (approaches.some(b=>overlaps(area,b)) || exclusions.some(b => overlaps(area,b)) || solids.some(b => overlaps(area,b)) ||
      spawns.some(t => overlaps(area,{ ...t,width: 2,depth: 2 })))) return false;
    placements.push(p);
    shape.boxes.forEach((box,i) => solids.push({
      ...box, id: 'box:'+p.id+':'+i,
      height: 'height' in box && typeof box.height==='number'?box.height:asset.xyz[1]!*p.scale, kind: asset.category === 'building' ? 'house' : 'prop',
    }));
    return true;
  }
  for (const obj of objects) {
    check(!!obj && typeof obj.id === 'string' && !!obj.id.trim() && !ids.has(obj.id), 'ID de objeto inválido');
    ids.add(obj.id);
    check(place(obj,false), 'Objeto fora dos limites ou sobre escarpa/rampa');
  }
  const random = randomSequence(seed);
  for (const [i,area] of vegetation.entries()) {
    const kind = assets.get(area.asset)?.category;
    check((kind === 'tree' || kind === 'plant') && Number.isInteger(area.count) &&
      area.count >= 0 && area.count <= area.width*area.depth*4, 'Distribuição inválida');
    for (let j=0; j<area.count; j++) {
      const id = 'veg:'+i+':'+j;
      check(!ids.has(id), 'ID reservado para vegetação');
      place({ id, asset: area.asset, x: area.x+(random()-.5)*area.width,
        z: area.z+(random()-.5)*area.depth, scale: .8+random()*.4, yaw: 0 }, true);
    }
  }
  // Supressão depois do sorteio v1 para preservar vizinhos e sequência de colisões.
  if(source.cleared!==undefined){
    check(Array.isArray(source.cleared) && source.cleared.every(id=>typeof id==='string' && /^veg:[0-9]+:[0-9]+$/.test(id)
      && !ids.has(id)), 'Supressão de vegetação inválida.');
    const hidden=new Set(source.cleared);
    for(let i=placements.length-1;i>=objects.length;i--) if(hidden.has(placements[i]!.id)) placements.splice(i,1);
    for(let i=solids.length-1;i>=0;i--) if(hidden.has(solids[i]!.id.slice(4,solids[i]!.id.lastIndexOf(':')))) solids.splice(i,1);
  }
  const region = loadRegion({ schemaVersion: 1, halfSize: edge, id: source.id, name: source.name,
    objects: solids, exits: [], spawns, start: source.start }, prototype.player.radius, [...field.blocks,...blocked]);
  const passages:{a:PositionXZ;b:PositionXZ}[]=[];
  for (const { x,z,dx,dz,left,right,anchor } of resolved) {
    if(anchor.downZ){
      const a=rampPoint(anchor,-.5,(left-right)/2),b=rampPoint(anchor,run+.5,0);
      passages.push({a,b});
      const nav=region.navigation;
      const end=nav.move(a,b);
      check(nav.isWalkable(a) && nav.isWalkable(b) && Math.hypot(end.x-b.x,end.z-b.z)<1e-6,
        'Acesso à rampa diagonal bloqueado.');
      continue;
    }
    const turn=joins.find(j=>j.inner && (j.a===anchor || j.b===anchor));
    if(turn){
      const a={x:(anchor.x+turn.x)/2,z:(anchor.z+turn.z)/2};
      const b={x:turn.x+run*turn.sx,z:turn.z+run*turn.sz};
      passages.push({a,b});
      const end=region.navigation.move(a,b);
      check(region.navigation.isWalkable(a) && region.navigation.isWalkable(b) &&
        end.x===b.x && end.z===b.z,'Acesso à junção bloqueado.');
      continue;
    }
    const shift=(left-right)/2;
    const cx=x+(dz?shift:0),cz=z+(dx?shift:0);
    const a = { x: cx-dx, z: cz-dz }, b = { x: cx+dx, z: cz+dz };
    passages.push({a,b});
    const end = region.navigation.move(a,b);
    check(region.navigation.isWalkable(a) && region.navigation.isWalkable(b) &&
      end.x === b.x && end.z === b.z, 'Acesso à rampa bloqueado. Verifique espaço livre nos dois extremos.');
  }
  for(const p of objects){
    check(footprint(p).accesses.every(a=>region.navigation.isWalkable(a)),'Acesso à porta bloqueado em '+p.id+'.');
  }
  return { source, field, placements, region, walls, base, site, passages, tapers:resolved };
}

export type CompiledRegion = ReturnType<typeof compileRegion>;
export function serializeRegion(source: ForgeSource) {
  compileRegion(source);
  // Lista positiva de campos v1. Metadados externos, recursos e caches não entram no arquivo.
  return JSON.stringify(compact(source), [
    'version','id','name','size','seed','contours','levels','ground','cliff','ramps','joins','objects','vegetation','cleared',
    'exclusions','blocked','start','spawns','water','connections','x','z','axis','down','downZ','asset','scale',
    'yaw','pitch','roll','offset','decorative','width','depth','count','headingDegrees','walls','material','groundPaint','paint','fine','custom','group','origin','license','rgb','targets','scales','transitions','softness','irregularity',
  ]);
}
export function parseRegion(json: string) {
  return compileRegion(JSON.parse(json));
}
