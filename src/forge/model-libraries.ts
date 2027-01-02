import {requireModel} from './glb.ts';

export const UNASSIGNED_SUBGROUP='Personalizado';
export type ModelSection='prop'|'rock';
export type ModelLibrary={
  id:string;
  name:string;
  section:ModelSection;
  modelIds:string[];
  sourceId?:string;
};

const MAX_LIBRARIES=256;
const MAX_NAME=120;
const GLB_ID=/^glb-[a-f0-9]{64}$/;

const RESERVED_SUBGROUPS:Record<ModelSection,readonly string[]>={
  prop:['Mobiliário','Ofícios','Transporte','Provisões','Cercas','Personalizado','Personalizados'],
  rock:['Pedras','Madeira natural','Personalizado','Personalizados'],
};

export const modelLibraries=new Map<string,ModelLibrary>();

function fold(value:string){
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
}
export function normalizeLibraryName(raw:string){
  return raw.replace(/\s+/g,' ').trim().slice(0,MAX_NAME);
}
export function slugLibraryId(raw:string){
  const slug=fold(raw).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80);
  return slug || 'biblioteca';
}
export function suggestLibraryNameFromFile(fileName:string){
  const base=fileName
    .replace(/^.*[\\/]/,'')
    .replace(/\.json$/i,'')
    .replace(/[-_.\s]*part\d+$/i,'')
    .replace(/[_\-]+/g,' ')
    .replace(/\s+/g,' ')
    .trim();
  return normalizeLibraryName(base || 'Biblioteca importada');
}
export function isReservedSubgroup(section:ModelSection,name:string){
  const key=fold(name);
  return RESERVED_SUBGROUPS[section].some(label=>fold(label)===key);
}
export function librariesForSection(section:ModelSection,source:Iterable<ModelLibrary>=modelLibraries.values()){
  return [...source].filter(lib=>lib.section===section);
}
export function librariesOfModel(modelId:string,section?:ModelSection,source:Iterable<ModelLibrary>=modelLibraries.values()){
  return [...source].filter(lib=>(!section || lib.section===section) && lib.modelIds.includes(modelId));
}
export function cloneLibraries(source:Iterable<ModelLibrary>=modelLibraries.values()){
  return [...source].map(lib=>({...lib,modelIds:[...lib.modelIds]}));
}
export function replaceLibraries(next:ModelLibrary[]){
  modelLibraries.clear();
  for(const lib of next) modelLibraries.set(lib.id,{...lib,modelIds:[...new Set(lib.modelIds)]});
}
export function clearModelLibraries(){
  modelLibraries.clear();
}
export function removeModelFromLibraries(modelId:string,onlyOppositeOf?:ModelSection){
  for(const lib of modelLibraries.values()){
    if(onlyOppositeOf && lib.section===onlyOppositeOf) continue;
    const idx=lib.modelIds.indexOf(modelId);
    if(idx>=0) lib.modelIds.splice(idx,1);
  }
}

function uniqueId(section:ModelSection,baseSlug:string,existing:Map<string,ModelLibrary>){
  const prefix=`${section}:${slugLibraryId(baseSlug)}`;
  if(!existing.has(prefix)) return prefix;
  for(let n=2;n<1000;n++){
    const cand=`${prefix}-${n}`;
    if(!existing.has(cand)) return cand;
  }
  return `${prefix}-${Date.now()}`;
}
function hasNameConflict(section:ModelSection,name:string,existing:Iterable<ModelLibrary>,ignoreId?:string){
  const key=fold(name);
  if(isReservedSubgroup(section,name)) return 'Nome reservado pelo catálogo padrão.';
  for(const lib of existing){
    if(lib.section===section && lib.id!==ignoreId && fold(lib.name)===key)
      return 'Já existe uma biblioteca com esse nome nesta categoria.';
  }
  return '';
}
function disambiguateName(section:ModelSection,desired:string,existing:Iterable<ModelLibrary>){
  const base=normalizeLibraryName(desired) || 'Biblioteca importada';
  if(!hasNameConflict(section,base,existing)) return base;
  if(isReservedSubgroup(section,base)){
    const tagged=normalizeLibraryName(`${base} (Biblioteca)`);
    if(!hasNameConflict(section,tagged,existing)) return tagged;
  }
  for(let n=2;n<1000;n++){
    const cand=normalizeLibraryName(`${base} (${n})`);
    if(!hasNameConflict(section,cand,existing)) return cand;
  }
  return normalizeLibraryName(`${base} (${Date.now()})`);
}

export function createLibraryIn(
  current:ModelLibrary[],
  section:ModelSection,
  rawName:string,
  sourceId?:string,
  modelIds:string[]=[],
){
  const name=normalizeLibraryName(rawName);
  requireModel(name.length>0,'Informe um nome para a biblioteca.');
  requireModel(current.length<MAX_LIBRARIES,'Limite máximo de bibliotecas atingido.');
  const conflict=hasNameConflict(section,name,current);
  requireModel(!conflict,conflict);
  const byId=new Map(current.map(l=>[l.id,l]));
  const id=uniqueId(section,sourceId || name,byId);
  const created:ModelLibrary={
    id,name,section,
    modelIds:[...new Set(modelIds.filter(m=>GLB_ID.test(m)))],
    ...(sourceId?{sourceId:slugLibraryId(sourceId)}:{}),
  };
  return {created,next:[...cloneLibraries(current),created]};
}

export function renameLibraryIn(current:ModelLibrary[],id:string,rawName:string){
  const target=current.find(l=>l.id===id);
  requireModel(target,'Biblioteca não encontrada.');
  const name=normalizeLibraryName(rawName);
  requireModel(name.length>0,'Informe um nome válido para a biblioteca.');
  const conflict=hasNameConflict(target.section,name,current,id);
  requireModel(!conflict,conflict);
  const next=cloneLibraries(current).map(l=>l.id===id?{...l,name}:l);
  return {renamed:next.find(l=>l.id===id)!,next};
}

export function removeLibraryIn(current:ModelLibrary[],id:string){
  const target=current.find(l=>l.id===id);
  requireModel(target,'Biblioteca não encontrada.');
  return {removed:target,next:cloneLibraries(current).filter(l=>l.id!==id)};
}

export function setModelLibrariesIn(
  current:ModelLibrary[],
  modelId:string,
  section:ModelSection,
  targetLibraryIds:string[],
){
  const selected=new Set(targetLibraryIds);
  const next=cloneLibraries(current);
  for(const lib of next){
    const keep=lib.section===section && selected.has(lib.id);
    const idx=lib.modelIds.indexOf(modelId);
    if(keep && idx<0) lib.modelIds.push(modelId);
    else if(!keep && idx>=0) lib.modelIds.splice(idx,1);
  }
  return next;
}

export function transferModelIn(
  current:ModelLibrary[],
  modelId:string,
  fromLibraryId:string,
  toLibraryId:string,
){
  const from=current.find(l=>l.id===fromLibraryId);
  const to=current.find(l=>l.id===toLibraryId);
  requireModel(from && to,'Biblioteca de origem ou destino inválida.');
  requireModel(from.section===to.section,'Transfira modelos apenas entre bibliotecas da mesma categoria.');
  const next=cloneLibraries(current);
  for(const lib of next){
    if(lib.id===fromLibraryId) lib.modelIds=lib.modelIds.filter(id=>id!==modelId);
    if(lib.id===toLibraryId && !lib.modelIds.includes(modelId)) lib.modelIds.push(modelId);
  }
  return next;
}

export function validateStoredLibraries(raw:unknown):ModelLibrary[]{
  if(raw===undefined) return [];
  requireModel(Array.isArray(raw) && raw.length<=MAX_LIBRARIES,'Lista de bibliotecas inválida.');
  const seen=new Set<string>();
  const out:ModelLibrary[]=[];
  for(const item of raw){
    requireModel(item && typeof item==='object','Biblioteca inválida.');
    const lib=item as Record<string,unknown>;
    const id=typeof lib.id==='string'?lib.id.trim():'';
    const name=typeof lib.name==='string'?normalizeLibraryName(lib.name):'';
    const section=lib.section;
    const sourceId=typeof lib.sourceId==='string' && lib.sourceId.trim()?slugLibraryId(lib.sourceId):undefined;
    requireModel(id.length>0 && id.length<=120 && !seen.has(id) && name.length>0 &&
      (section==='prop' || section==='rock') && Array.isArray(lib.modelIds),'Metadados de biblioteca inválidos.');
    seen.add(id);
    const modelIds:string[]=[];
    for(const mid of lib.modelIds){
      requireModel(typeof mid==='string' && GLB_ID.test(mid),'Identificador de modelo inválido na biblioteca.');
      if(!modelIds.includes(mid)) modelIds.push(mid);
    }
    out.push({id,name,section,modelIds,...(sourceId?{sourceId}:{})});
  }
  return out;
}

export function serializeLibraries(
  source:Iterable<ModelLibrary>=modelLibraries.values(),
  allowedIds?:Set<string>,
  includeEmpty=false,
):ModelLibrary[]{
  const out:ModelLibrary[]=[];
  for(const lib of source){
    const ids=allowedIds?lib.modelIds.filter(id=>allowedIds.has(id)):[...lib.modelIds];
    if(!includeEmpty && !ids.length) continue;
    out.push({
      id:lib.id,name:lib.name,section:lib.section,modelIds:[...new Set(ids)],
      ...(lib.sourceId?{sourceId:lib.sourceId}:{}),
    });
  }
  return out;
}

export function mergeImportedOrganization(
  current:ModelLibrary[],
  entries:{id:string;section:ModelSection}[],
  options:{
    libraryMeta?:{id?:string;name?:string;part?:number;parts?:number};
    libraries?:ModelLibrary[];
    fallbackName?:string;
  }={},
):ModelLibrary[]{
  const next=cloneLibraries(current);
  const byId=new Map(next.map(l=>[l.id,l]));
  const sectionOf=new Map(entries.map(e=>[e.id,e.section]));

  const findExisting=(section:ModelSection,sourceId?:string,name?:string)=>{
    if(sourceId){
      const bySource=next.find(l=>l.section===section && l.sourceId===sourceId);
      if(bySource) return bySource;
      const byExactId=byId.get(`${section}:${sourceId}`);
      if(byExactId && byExactId.section===section) return byExactId;
    }
    if(name){
      const key=fold(name);
      return next.find(l=>l.section===section && !l.sourceId && fold(l.name)===key);
    }
    return undefined;
  };

  const upsert=(section:ModelSection,ids:string[],sourceId?:string,desiredName?:string)=>{
    const cleanIds=[...new Set(ids.filter(id=>sectionOf.get(id)===section))];
    if(!cleanIds.length) return;
    const normSource=sourceId?slugLibraryId(sourceId):undefined;
    const existing=findExisting(section,normSource,desiredName);
    if(existing){
      for(const id of cleanIds) if(!existing.modelIds.includes(id)) existing.modelIds.push(id);
      if(normSource && !existing.sourceId) existing.sourceId=normSource;
      return;
    }
    const name=disambiguateName(section,desiredName || 'Biblioteca importada',next);
    const id=uniqueId(section,normSource || name,byId);
    const created:ModelLibrary={id,name,section,modelIds:cleanIds,...(normSource?{sourceId:normSource}:{})};
    next.push(created);
    byId.set(id,created);
  };

  if(options.libraries?.length){
    for(const lib of options.libraries){
      const src=lib.sourceId || lib.id.replace(/^(prop|rock):/,'');
      upsert(lib.section,lib.modelIds,src,lib.name);
    }
    return next;
  }

  const meta=options.libraryMeta;
  const fallbackClean=options.fallbackName?suggestLibraryNameFromFile(options.fallbackName):'';
  const desiredName=normalizeLibraryName(meta?.name || fallbackClean);
  if(!desiredName) return next;
  const sourceId=meta?.id?.trim() || slugLibraryId(desiredName);

  for(const section of ['prop','rock'] as const){
    const bucket=entries.filter(e=>e.section===section).map(e=>e.id);
    if(bucket.length) upsert(section,bucket,sourceId,desiredName);
  }
  return next;
}
