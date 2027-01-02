import {assets,catalog,publish,published} from './catalog.ts';
import {inspectGlb,requireModel} from './glb.ts';
import {removeModelFromLibraries,UNASSIGNED_SUBGROUP} from './model-libraries.ts';

export type LicenseScope='cc0'|'project'|'private'|'pending';
export type Metadata={
  name:string; section:'rock'|'prop'; author:string; origin:string; license:string;
  factor:number; yaw:number; pitch:number; roll:number; decorative:boolean; share:boolean;
  scope?:LicenseScope;
};
export type CustomModel={id:string;bytes:ArrayBuffer;meta:Metadata;size:number[];restricted:boolean};
export const models=new Map<string,CustomModel>();

const PRIVATE_RE=/private only|apenas desenvolvimento privado|uso privado|paid pack/i;
const PENDING_RE=/\bpendente\b|\bpending\b/i;
const ANIMPIC_RE=/\banimpic\b/i;
const MEDIEVAL_CAMP_RE=/medieval[\s_-]*camp/i;
const PROJECT_RE=/mmorpg project only|no standalone redistribution|integra[cç][aã]o ao mmorpg|autoriza[cç][aã]o.*mmorpg/i;

export function classifyCopyright(copyright:string):{scope:LicenseScope;restricted:boolean;animpicMedievalCamp:boolean}{
  if(PRIVATE_RE.test(copyright)) return {scope:'private',restricted:true,animpicMedievalCamp:false};
  if(PENDING_RE.test(copyright)) return {scope:'pending',restricted:true,animpicMedievalCamp:false};
  const isAnimpic=ANIMPIC_RE.test(copyright);
  const isMedievalCamp=isAnimpic && MEDIEVAL_CAMP_RE.test(copyright);
  if(isAnimpic && !isMedievalCamp) return {scope:'private',restricted:true,animpicMedievalCamp:false};
  if(isMedievalCamp || PROJECT_RE.test(copyright)) return {scope:'project',restricted:true,animpicMedievalCamp:isMedievalCamp};
  return {scope:'cc0',restricted:false,animpicMedievalCamp:false};
}
export function resolveScope(meta:Pick<Metadata,'author'|'origin'|'license'|'share'|'scope'>,copyright='',restricted=false):LicenseScope{
  const fromCopy=classifyCopyright(copyright);
  if(fromCopy.scope==='private' || fromCopy.scope==='pending') return fromCopy.scope;
  const combined=`${meta.author} ${meta.origin} ${meta.license}`;
  if(PRIVATE_RE.test(combined)) return 'private';
  if(PENDING_RE.test(combined)) return 'pending';
  const isAnimpic=ANIMPIC_RE.test(combined) || ANIMPIC_RE.test(copyright);
  const isMedievalCamp=(MEDIEVAL_CAMP_RE.test(combined) || MEDIEVAL_CAMP_RE.test(copyright)) && isAnimpic;
  if(isAnimpic && !isMedievalCamp) return 'private';
  if(isMedievalCamp || fromCopy.scope==='project' || PROJECT_RE.test(combined) || meta.scope==='project') return 'project';
  if(meta.scope==='private' || meta.scope==='pending') return meta.scope;
  if(restricted) return 'private';
  return meta.share?'cc0':'private';
}
export async function digest(bytes:ArrayBuffer){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
export function metadata(m:Metadata,restricted:boolean):Metadata{
  const {name,section,author,origin,license,factor,yaw,pitch,roll,decorative,share,scope}=m;
  requireModel([name,author,origin,license].every(s=>typeof s==='string' && s.length<=160) && name.trim() &&
    (section==='rock'||section==='prop') && typeof decorative==='boolean' && typeof share==='boolean' &&
    (scope===undefined || scope==='cc0' || scope==='project' || scope==='private' || scope==='pending') &&
    Number.isFinite(factor) && factor>=.01 && factor<=100 && Number.isFinite(yaw) && yaw>=0 && yaw<=360 && [pitch,roll].every(n=>Number.isFinite(n)&&Math.abs(n)<=180) &&
    (section==='rock'||(!pitch&&!roll)),'Revise nome, categoria, escala e orientação.');
  const blockedFromStandalone=restricted || (scope!==undefined && scope!=='cc0');
  requireModel(!share || (!blockedFromStandalone && [author,origin,license].every(s=>s.trim())),'Confirme a licença, autoria e origem antes de autorizar a exportação.');
  return {name,section,author,origin,license,factor,yaw,pitch,roll,decorative,share,...(scope?{scope}:{})};
}
export async function readModel(bytes:ArrayBuffer,name:string,section:Metadata['section'],saved?:Metadata){
  const {copyright,ranges}=inspectGlb(bytes);
  for(const r of ranges){
    const image=await createImageBitmap(new Blob([bytes.slice(r.offset,r.offset+r.length)],{type:r.mime}));
    image.close();
  }
  const info=classifyCopyright(copyright);
  const restricted=info.restricted;
  const rg=copyright==='RG Poly - Small Props Pack - CC0';
  const defaultMeta:Metadata=info.animpicMedievalCamp
    ?{name:name.slice(0,160),section,factor:1,yaw:0,pitch:0,roll:0,decorative:false,share:false,scope:'project',
      author:'Animpic Studio',origin:'POLY Medieval Camp',
      license:'Animpic EULA + autorização p/ MMORPG/repo (não CC0)'}
    :{name:name.slice(0,160),section,factor:1,yaw:0,pitch:0,roll:0,decorative:false,share:false,
      ...(restricted?{scope:info.scope}:{}),
      author:restricted && ANIMPIC_RE.test(copyright)?'Animpic Studio':rg?'RG Poly':'',
      origin:restricted && ANIMPIC_RE.test(copyright)?'POLY Medieval Camp':rg?'Small Props Pack':'',
      license:info.scope==='private'?'Apenas desenvolvimento privado':info.scope==='pending'?'Pendente de confirmação':rg?'CC0':copyright.slice(0,160)};
  const mergedSaved=saved?{...saved,...(saved.scope?{}:restricted?{scope:info.scope}:{})}:undefined;
  const meta=metadata(mergedSaved??defaultMeta,restricted);
  const {measure}=await import('../rendering/custom-model.ts');
  const size=await measure(bytes);
  return {id:'glb-'+await digest(bytes),bytes,meta,size,restricted};
}
export function unregister(id:string,preserveLibraries=false){
  if(!models.delete(id)) return;
  catalog.splice(catalog.findIndex(c=>c.id===id),1);
  published.delete(id);
  assets.delete(id);
  if(!preserveLibraries) removeModelFromLibraries(id);
}
export function register(model:CustomModel){
  const {id,size,meta}=model;
  const {section,name,origin,author,license,factor}=meta;
  const xyz=size.map(n=>n*factor);
  requireModel(Math.max(...xyz)<=128 && Math.min(...xyz)>0,'Dimensões fora dos limites de 0 a 128 m.');
  const existingIndex=catalog.findIndex(c=>c.id===id);
  removeModelFromLibraries(id,section);
  models.set(id,model);
  assets.set(id,{id,file:id+'.glb',category:section,rotation:'free',pivot:[0,0,0],xyz,boxes:[[0,0,xyz[0]!,xyz[2]!]]});
  const item=publish(id,{name,section,origin,author,license,species:id,subgroup:UNASSIGNED_SUBGROUP,render:'3D',sink:0,preview:'3D',shadow:'Malha',ao:'Contato'});
  item.orientation=meta.yaw*Math.PI/180;
  if(existingIndex>=0) catalog[existingIndex]=item;
  else catalog.push(item);
  published.set(id,item);
}
export function defaults(id:string){
  const m=models.get(id)?.meta;
  return m?{...(m.decorative?{decorative:true as const}:{}),...(m.section==='rock'?{pitch:m.pitch*Math.PI/180,roll:m.roll*Math.PI/180}:{})}:{};
}
export function usedModels(objects:{asset:string}[]){
  return Array.from(new Set(objects.map(p=>p.asset))).flatMap(id=>models.get(id)??[]);
}
