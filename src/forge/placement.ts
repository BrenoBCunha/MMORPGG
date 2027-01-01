import prototype from '../data/prototype.json' with {type:'json'};
import {assets,published} from './catalog.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';
import type {ObstacleFootprint as Rect} from '../simulation/navigation.ts';

export type Placement={id:string;asset:string;x:number;z:number;scale:number;yaw:number};
export function overlaps(a:Rect,b:Rect){
  return Math.abs(a.x-b.x)*2<a.width+b.width && Math.abs(a.z-b.z)*2<a.depth+b.depth;
}

export function footprint(p:Placement){
  const asset=assets.get(p.asset)!;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  function box(u:number,v:number,w:number,d:number){
    return {x:p.x+(c*u+s*v)*p.scale,z:p.z+(c*v-s*u)*p.scale,
      width:(Math.abs(c)*w+Math.abs(s)*d)*p.scale,depth:(Math.abs(s)*w+Math.abs(c)*d)*p.scale};
  }
  const door=published.get(p.asset)?.entrance;
  const area=box(0,0,asset.xyz[0]!,asset.xyz[2]!);
  // A margem de aproximação pertence ao personagem e não encolhe com a casa.
  const access=door?{x:p.x+door[0]!*p.scale,
    z:p.z+Math.max(door[1]!*p.scale,area.depth/2+prototype.player.radius),width:1,depth:1}:undefined;
  return {area,access,
    boxes:asset.boxes.map(([u,v,w,d])=>box(u!,v!,w!,d!))};
}

type Site={size:number;lanes:Rect[];blocks:Rect[];spawns:ForgeSource['spawns'];blocked:Rect[]};
export function obstruction(p:Placement,site:Site,others:Placement[]){
  const item=published.get(p.asset);
  if(![p.x,p.z,p.yaw,p.scale].every(Number.isFinite)) return 'Posição ou transformação inválida.';
  if(item && (p.scale<item.minScale || p.scale>item.maxScale)) return 'Escala fora dos limites.';
  if(item?.rotation==='fixed' && p.yaw!==0) return 'Orientação fixa para esta captura.';
  const {area,access}=footprint(p);
  const zones=access?[area,access]:[area];
  for(const zone of zones){
    const label=zone===area?(item?.name??p.asset):'Acesso à porta';
    if(Math.abs(zone.x)+zone.width/2>site.size/2 || Math.abs(zone.z)+zone.depth/2>site.size/2)
      return label+' fora dos limites do mapa.';
    if(site.lanes.some(b=>overlaps(zone,b))) return 'Conflito da rampa com o objeto '+p.id+'.';
    if(site.blocks.some(b=>overlaps(zone,b))) return label+' sobre escarpa ou terreno irregular.';
    if(!item) continue;
    if(site.blocked.some(b=>overlaps(zone,b))) return label+' em área bloqueada.';
    if(zone===area && site.spawns.some(t=>overlaps(zone,{...t,width:2*prototype.player.radius,depth:2*prototype.player.radius})))
      return 'A implantação bloquearia o ponto de nascimento.';
    for(const other of others){
      if(!other || !assets.has(other.asset)) return 'Recurso inválido no mapa.';
      if(other.id===p.id) continue;
      const b=footprint(other);
      if(overlaps(zone,b.area) || (b.access && overlaps(zone,b.access)))
        return 'Conflito com '+(published.get(other.asset)?.name??other.asset)+' ou seu acesso.';
    }
  }
  return '';
}

export function placementError(map:CompiledRegion,p:Placement){
  return obstruction(p,map.site,map.source.objects);
}

export function placeObject(s:ForgeSource,p:Placement){
  const old=s.objects.find(o=>o.id===p.id);
  if(!published.has(p.asset) || old && old.asset!==p.asset) throw Error('Recurso indisponível.');
  return {...s,objects:old?s.objects.map(o=>o===old?p:o):[...s.objects,p]};
}
export function removeObject(s:ForgeSource,id:string){
  return {...s,objects:s.objects.filter(o=>o.id!==id || !published.has(o.asset))};
}
