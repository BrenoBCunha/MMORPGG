import {published} from './catalog.ts';
import {footprint,PlacementIndex,placementError,type Placement} from './placement.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';
import type {Point} from './terrain.ts';
import {blocksSegment} from '../simulation/navigation.ts';
import prototype from '../data/prototype.json' with {type:'json'};

export class PlacementGroup {
  readonly pivot:Point;
  readonly copy:boolean;
  readonly ids:Set<string>;
  private map:CompiledRegion;
  private fixed=new PlacementIndex();
  private rows:Placement[];
  private last?:{x:number;z:number;result:{rows:Placement[];reason:string}};

  constructor(map:CompiledRegion,selection:ReadonlySet<string>,copy:boolean){
    this.map=map;
    this.copy=copy;
    const members=map.source.objects.filter(p=>selection.has(p.id));
    if(members.length<2 || members.length!==selection.size || members.some(o=>!published.has(o.asset)))
      throw Error('Seleção de grupo inválida.');
    for(const o of map.placements) if(copy || !selection.has(o.id)) this.fixed.add(o);
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const o of members){
      left=Math.min(left,o.x);right=Math.max(right,o.x);
      top=Math.min(top,o.z);bottom=Math.max(bottom,o.z);
    }
    this.pivot={x:(left+right)/2,z:(top+bottom)/2};
    // Os IDs são atribuídos uma vez por operação e permanecem estáveis na prévia.
    this.rows=copy?members.map(o=>({...o,id:crypto.randomUUID()})):members;
    this.ids=new Set(this.rows.map(o=>o.id));
  }
  preview(point:Point){
    const {x,z}=point;
    if(this.last?.x===x && this.last.z===z) return this.last.result;
    const result=this.validate(point);
    this.last={x,z,result};
    return result;
  }
  private validate(point:Point){
    if(!Number.isFinite(point.x+point.z) || Math.max(Math.abs(point.x),Math.abs(point.z))>this.map.source.size/2)
      return {rows:[],reason:'Pivô fora dos limites do mapa.'};
    const dx=point.x-this.pivot.x,dz=point.z-this.pivot.z;
    const rows=this.rows.map(p=>({...p,x:p.x+dx,z:p.z+dz}));
    const batch=new PlacementIndex();
    for(const p of rows){
      const nearby=this.fixed.near(p).concat(batch.near(p));
      const reason=placementError(this.map,p,undefined,nearby);
      if(reason){
        const name=published.get(p.asset)!.name;
        return {rows,reason:reason.startsWith(name)?reason:name+' · '+reason.replace('objeto '+p.id,'grupo')};
      }
      if(this.map.passages.length && footprint(p,{size:this.map.source.size,height:this.map.field.height}).boxes.some(box=>
        this.map.passages.some(({a,b})=>blocksSegment(box,prototype.player.radius,a,b))))
        return {rows,reason:'Acesso à rampa bloqueado.'};
      batch.add(p);
    }
    return {rows,reason:''};
  }
  apply(point:Point):ForgeSource{
    const {rows,reason}=this.preview(point);
    if(reason) throw Error(reason);
    const s=this.map.source;
    if(this.copy) return {...s,objects:[...s.objects,...rows]};
    const moved=new Map(rows.map(p=>[p.id,p]));
    return {...s,objects:s.objects.map(o=>moved.get(o.id)??o)};
  }
}
