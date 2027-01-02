import {rockPose,rockBoxes,type Surface,maxOffset} from './rock.ts';
import prototype from '../data/prototype.json' with {type:'json'};
import {allowsDetail,assets,published} from './catalog.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';
import type {ObstacleFootprint as Rect} from '../simulation/navigation.ts';

export type Placement={id:string;asset:string;x:number;z:number;scale:number;yaw:number;pitch?:number;roll?:number;offset?:number;decorative?:true};
export function overlaps(a:Rect,b:Rect){
  return Math.abs(a.x-b.x)*2<a.width+b.width && Math.abs(a.z-b.z)*2<a.depth+b.depth;
}

export function footprint(p:Placement,surface?:Surface){
  const asset=assets.get(p.asset)!;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  function box(u:number,v:number,w:number,d:number){
    return {x:p.x+(c*u+s*v)*p.scale,z:p.z+(c*v-s*u)*p.scale,
      width:(Math.abs(c)*w+Math.abs(s)*d)*p.scale,depth:(Math.abs(s)*w+Math.abs(c)*d)*p.scale};
  }
  const boxes=p.decorative && allowsDetail(p.asset)?[]:asset.boxes.map(([u,v,w,d])=>box(u!,v!,w!,d!));
  const rock=asset.category==='rock';
  const area=rock?rockPose(p).area:box(0,0,asset.xyz[0]!,asset.xyz[2]!);
  // A fundação inclui saliências físicas além da dimensão nominal (capela).
  if(asset.category==='building') for(const b of boxes){
    area.width=Math.max(area.width,2*Math.abs(b.x-p.x)+b.width);
    area.depth=Math.max(area.depth,2*Math.abs(b.z-p.z)+b.depth);
  }
  const radius=prototype.player.radius;
  const accesses=(published.get(p.asset)?.entrances??[]).map(([u,v])=>{
    const x=p.x+u!*p.scale;
    let z=p.z+v!*p.scale;
    // Portas capturadas em +Z. Em miniaturas o personagem mantém seu raio.
    for(const b of boxes) if(Math.abs(b.x-x)<=b.width/2+radius)
      z=Math.max(z,b.z+b.depth/2+radius+.001);
    const width=Math.max(2*radius,p.scale);
    return {x,z,width,depth:width};
  });
  const approaches=accesses.map(a=>{
    const end=Math.max(a.z,p.z+area.depth/2);
    return {...a,z:(a.z+end)/2,depth:a.depth+end-a.z};
  });
  const solid=boxes.length>0;
  const coreRatio=published.get(p.asset)?.coreRatio??(asset.category==='plant'?.35:1);
  const core=coreRatio===1?area:{x:area.x,z:area.z,width:area.width*coreRatio,depth:area.depth*coreRatio};
  return {area,core,solid,access:accesses[0],accesses,approaches,get boxes(){return rock?rockBoxes(p,surface):boxes;}};
}

// Índice local ao lote. Inclui fundações e corredores, inclusive nas bordas de setor.
export class PlacementIndex {
  private buckets=new Map<string,Placement[]>();
  private keys(p:Placement,extra=0){
    const {area,approaches}=footprint(p);
    const keys=new Set<string>();
    for(const b of [area,...approaches]){
      const w=b.width/2+extra,d=b.depth/2+extra;
      for(let x=Math.floor((b.x-w)/16);x<=Math.floor((b.x+w)/16);x++)
        for(let z=Math.floor((b.z-d)/16);z<=Math.floor((b.z+d)/16);z++) keys.add(x+','+z);
    }
    return keys;
  }
  add(p:Placement){
    for(const key of this.keys(p)){
      const list=this.buckets.get(key)??[];
      list.push(p);
      this.buckets.set(key,list);
    }
  }
  near(p:Placement,extra=0){
    const result=new Set<Placement>();
    for(const key of this.keys(p,extra)) for(const o of this.buckets.get(key)??[]) result.add(o);
    return [...result];
  }
}

export type PlacementRules={minScale?:number;maxScale?:number;minSpacing?:number;centerDistance?:number};
type Site={size:number;lanes:Rect[];blocks:Rect[];spawns:ForgeSource['spawns'];blocked:Rect[]};
function pad(r:Rect,extra:number){
  return extra>0?{...r,width:r.width+extra,depth:r.depth+extra}:r;
}
export function obstruction(p:Placement,site:Site,others:Placement[],rules?:PlacementRules){
  const item=published.get(p.asset);
  const rock=item?.section==='rock';
  if([p.pitch,p.roll,p.offset].some(n=>n!==undefined && (!rock || !Number.isFinite(n))) ||
    Math.abs(p.offset??0)>maxOffset) return 'Transformação exclusiva de rocha ou valor inválido.';
  if(p.decorative!==undefined && (p.decorative!==true || !allowsDetail(p.asset))) return 'Uso decorativo inválido.';
  if(![p.x,p.z,p.yaw,p.scale].every(Number.isFinite)) return 'Posição ou transformação inválida.';
  const minScale=rules?.minScale??item?.minScale;
  const maxScale=rules?.maxScale??item?.maxScale;
  if(minScale!==undefined && maxScale!==undefined && (p.scale<minScale || p.scale>maxScale)) return 'Escala fora dos limites.';
  if(item?.rotation==='fixed' && p.yaw!==0) return 'Orientação fixa para esta captura.';
  const {area,core,solid,approaches}=footprint(p);
  const spacing=rules?.minSpacing??0;
  const zones=[area,...approaches];
  for(const zone of zones){
    const label=zone===area?(item?.name??p.asset):'Acesso à porta';
    if(rock ? Math.max(Math.abs(p.x),Math.abs(p.z))>=site.size/2 :
      Math.abs(zone.x)+zone.width/2>site.size/2 || Math.abs(zone.z)+zone.depth/2>site.size/2)
      return label+' fora dos limites do mapa.';
    if(site.lanes.some(b=>overlaps(zone,b))) return 'Conflito da rampa com o objeto '+p.id+'.';
    if(!rock && site.blocks.some(b=>overlaps(zone,b))) return label+' sobre escarpa ou terreno irregular.';
    if(!item) continue;
    if(site.blocked.some(b=>overlaps(zone,b))) return label+' em área bloqueada.';
    if(zone===area && site.spawns.some(t=>overlaps(zone,{...t,width:2*prototype.player.radius,depth:2*prototype.player.radius})))
      return 'A implantação bloquearia o ponto de nascimento.';
    for(const other of others){
      if(!other || !assets.has(other.asset)) return 'Recurso inválido no mapa.';
      if(other.id===p.id || (rock && assets.get(other.asset)?.category==='rock')) continue;
      if(rules?.centerDistance && (other.x-p.x)**2+(other.z-p.z)**2<rules.centerDistance**2)
        return 'Espaçamento mínimo insuficiente.';
      const b=footprint(other);
      const conflict=zone===area && !solid && !b.solid
        ? overlaps(pad(core,spacing),b.core)
        : overlaps(pad(zone,zone===area?spacing:0),b.area);
      if(conflict || b.approaches.some(a=>overlaps(zone,a)))
        return 'Conflito com '+(published.get(other.asset)?.name??other.asset)+' ou seu acesso.';
    }
  }
  return '';
}

export function placementError(map:CompiledRegion,p:Placement,rules?:PlacementRules,nearby=map.source.objects){
  return obstruction(p,map.site,nearby,rules);
}

export function placeObject(s:ForgeSource,p:Placement){
  const old=s.objects.find(o=>o.id===p.id);
  if(!published.has(p.asset) || old && old.asset!==p.asset) throw Error('Recurso indisponível.');
  return {...s,objects:old?s.objects.map(o=>o===old?p:o):[...s.objects,p]};
}
export function removeObject(s:ForgeSource,id:string){
  return {...s,objects:s.objects.filter(o=>o.id!==id || !published.has(o.asset))};
}
