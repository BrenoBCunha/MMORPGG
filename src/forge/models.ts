import {assets,catalog,publish,published} from './catalog.ts';
import {inspectGlb,requireModel} from './glb.ts';

export type Metadata={
  name:string; section:'rock'|'prop'; author:string; origin:string; license:string;
  factor:number; yaw:number; pitch:number; roll:number; decorative:boolean; share:boolean;
};
export type CustomModel={id:string;bytes:ArrayBuffer;meta:Metadata;size:number[];restricted:boolean};
export const models=new Map<string,CustomModel>();

export async function digest(bytes:ArrayBuffer){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
export function metadata(m:Metadata,restricted:boolean):Metadata{
  const {name,section,author,origin,license,factor,yaw,pitch,roll,decorative,share}=m;
  requireModel([name,author,origin,license].every(s=>typeof s==='string' && s.length<=160) && name.trim() &&
    (section==='rock'||section==='prop') && typeof decorative==='boolean' && typeof share==='boolean' &&
    Number.isFinite(factor) && factor>=.01 && factor<=100 && Number.isFinite(yaw) && yaw>=0 && yaw<=360 && [pitch,roll].every(n=>Number.isFinite(n)&&Math.abs(n)<=180) &&
    (section==='rock'||(!pitch&&!roll)),'Revise nome, categoria, escala e orientação.');
  requireModel(!share || (!restricted && [author,origin,license].every(s=>s.trim())),'Confirme a licença, autoria e origem antes de autorizar a exportação.');
  return {name,section,author,origin,license,factor,yaw,pitch,roll,decorative,share};
}
export async function readModel(bytes:ArrayBuffer,name:string,section:Metadata['section'],saved?:Metadata){
  const {copyright,ranges}=inspectGlb(bytes);
  for(const r of ranges){
    const image=await createImageBitmap(new Blob([bytes.slice(r.offset,r.offset+r.length)],{type:r.mime}));
    image.close();
  }
  const restricted=/animpic|private only/i.test(copyright);
  const rg=copyright==='RG Poly - Small Props Pack - CC0';
  const meta=metadata(saved??{name:name.slice(0,160),section,factor:1,yaw:0,pitch:0,roll:0,decorative:false,
    share:false,author:restricted?'Animpic Studio':rg?'RG Poly':'',origin:restricted?'POLY Medieval Camp':rg?'Small Props Pack':'',
    license:restricted?'Apenas desenvolvimento privado':rg?'CC0':copyright.slice(0,160)},restricted);
  const {measure}=await import('../rendering/custom-model.ts');
  const size=await measure(bytes);
  return {id:'glb-'+await digest(bytes),bytes,meta,size,restricted};
}
export function unregister(id:string){
  if(!models.delete(id)) return;
  catalog.splice(catalog.findIndex(c=>c.id===id),1);
  published.delete(id);
  assets.delete(id);
}
export function register(model:CustomModel){
  const {id,size,meta}=model;
  const {section,name,origin,author,license,factor}=meta;
  const xyz=size.map(n=>n*factor);
  requireModel(Math.max(...xyz)<=128 && Math.min(...xyz)>0,'Dimensões fora dos limites de 0 a 128 m.');
  unregister(id);
  models.set(id,model);
  assets.set(id,{id,file:id+'.glb',category:section,rotation:'free',pivot:[0,0,0],xyz,boxes:[[0,0,xyz[0]!,xyz[2]!]]});
  const item=publish(id,{name,section,origin,author,license,species:id,subgroup:'Personalizados',render:'3D',sink:0,preview:'3D',shadow:'Malha',ao:'Contato'});
  item.orientation=meta.yaw*Math.PI/180;
  catalog.push(item);
  published.set(id,item);
}
export function defaults(id:string){
  const m=models.get(id)?.meta;
  return m?{...(m.decorative?{decorative:true as const}:{}),...(m.section==='rock'?{pitch:m.pitch*Math.PI/180,roll:m.roll*Math.PI/180}:{})}:{};
}
export function usedModels(objects:{asset:string}[]){
  return Array.from(new Set(objects.map(p=>p.asset))).flatMap(id=>models.get(id)??[]);
}
