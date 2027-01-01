import {vegetationCatalog} from './catalog.ts';
import {footprint,overlaps,placementError,PlacementIndex,type Placement,type PlacementRules} from './placement.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';
import {materialAt,type Point} from './terrain.ts';
import {randomSequence} from '../world/forest.ts';

export type Brush={
  diameter:number; density:number; scale:number; variation:number; spacing:number;
  weights:Record<string,number>; preserve:boolean; paths:string[];
  mode:'plant'|'erase'|'eraseSelected';
};
export const forestWeights=()=>Object.fromEntries(vegetationCatalog.map(m=>
  [m.id,m.id.startsWith('lol')?20:m.id.startsWith('ph')?5:0]));

function distance2(p:Point,a:Point,b:Point){
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return (p.x-a.x-t*dx)**2+(p.z-a.z-t*dz)**2;
}

// União de cápsulas em metros. O sorteio por célula independe da ordem dos eventos.
export function paintVegetation(map:CompiledRegion,points:Point[],brush:Brush):ForgeSource{
  const s=map.source;
  if(!points.length) return s;
  const {diameter,density,scale,variation,spacing,weights,mode}=brush;
  if(![diameter,density,scale,variation,spacing].every(Number.isFinite) ||
    diameter<4 || diameter>64 || density<0 || density>100 || scale<.1 || scale>5 ||
    variation<0 || variation>100 || spacing<0 || spacing>64) throw Error('Parâmetros do pincel inválidos.');
  const species=vegetationCatalog.filter(m=>Number.isFinite(weights[m.id]) && weights[m.id]!>0);
  if(!species.length && mode!=='erase') throw Error('Escolha pelo menos uma espécie com peso positivo.');
  const r=diameter/2;
  const segments=points.map((b,i)=>({a:points[i-1]??b,b}));
  if(mode!=='plant'){
    const remove=new Set<string>();
    const cleared=new Set(s.cleared);
    for(const [i,p] of map.placements.entries()){
      if(!(mode==='erase'?vegetationCatalog:species).some(m=>m.id===p.asset)) continue;
      if(segments.some(({a,b})=>distance2(p,a,b)<=r*r)){
        if(i<s.objects.length) remove.add(p.id);
        else cleared.add(p.id);
      }
    }
    if(!remove.size && cleared.size===(s.cleared?.length??0)) return s;
    return {...s,objects:s.objects.filter(p=>!remove.has(p.id)),cleared:cleared.size?[...cleared]:undefined};
  }
  if(!density) return s;
  const index=new PlacementIndex();
  const ids=new Set(s.spawns.map(p=>p.id));
  for(const p of map.placements){index.add(p);ids.add(p.id);}
  const total=species.reduce((n,m)=>n+weights[m.id]!,0);
  const step=Math.max(.75,spacing);
  const side=Math.ceil(s.size/step),half=s.size/2;
  const cell=(v:number)=>Math.max(0,Math.min(side-1,Math.floor((v+half)/step)));
  const candidates=new Map<number,Placement>();
  const seed=(s.seed^Math.imul(s.objects.length+1,0x9e3779b1))>>>0;
  for(const {a,b} of segments){
    const x0=cell(Math.min(a.x,b.x)-r),x1=cell(Math.max(a.x,b.x)+r);
    const z0=cell(Math.min(a.z,b.z)-r),z1=cell(Math.max(a.z,b.z)+r);
    for(let j=z0;j<=z1;j++) for(let i=x0;i<=x1;i++){
      const key=j*side+i;
      if(candidates.has(key)) continue;
      let h=seed^Math.imul(key+1,0x85ebca6b);
      h=Math.imul(h^(h>>>16),0xc2b2ae35);
      const random=randomSequence(h^(h>>>13));
      if(random()*100>=density) continue;
      const x=(i+random())*step-half,z=(j+random())*step-half;
      if(distance2({x,z},a,b)>r*r) continue;
      let value=random()*total;
      const m=species.find(t=>(value-=weights[t.id]!)<0)??species[0]!;
      const size=Math.round(scale*(100+(random()*2-1)*variation))/100;
      const id='plant-'+seed.toString(36)+'-'+key.toString(36);
      candidates.set(key,{id,asset:m.id,x,z,yaw:0,scale:Math.max(m.minScale,Math.min(m.maxScale,size))});
    }
  }
  const added:Placement[]=[];
  const rules:PlacementRules={centerDistance:spacing};
  for(const key of [...candidates.keys()].sort((a,b)=>a-b)){
    const p=candidates.get(key)!;
    const nearby=index.near(p,spacing);
    const {area}=footprint(p);
    // Protege também os pontos de entrada e saída testados pela navegação.
    if(map.site.lanes.some(b=>overlaps({...b,width:b.width+2,depth:b.depth+2},area))) continue;
    if(brush.preserve && (brush.paths.includes(materialAt(s,'ground',p)??'') ||
      s.exclusions.some(b=>overlaps(area,b)))) continue;
    while(ids.has(p.id)) p.id+='-';
    if(placementError(map,p,rules,nearby)) continue;
    ids.add(p.id);
    index.add(p);
    added.push(p);
  }
  return added.length?{...s,objects:[...s.objects,...added]}:s;
}
