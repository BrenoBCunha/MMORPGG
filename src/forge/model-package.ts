import {snapshot} from './library.ts';
import {digest,metadata,models,readModel,register,resolveScope,unregister,usedModels,type CustomModel,type LicenseScope,type Metadata} from './models.ts';
import {inspectGlb,limit,requireModel} from './glb.ts';
import {compileRegion,serializeRegion,type ForgeSource} from './region.ts';

type Entry={id:string;meta:Metadata;parts:string[]};
const format='world-forge-glb-v1';
export type Archive={
  format:typeof format;entries:Entry[];blocks:Record<string,string>;map?:ForgeSource;
  scope?:LicenseScope;library?:{id:string;name:string;part:number;parts:number};
};
const maxLibrary=96*1024*1024;
const key=/^[a-f0-9]{64}$/;

function encode(bytes:ArrayBuffer){
  const data=new Uint8Array(bytes);
  let binary='';
  for(let i=0;i<data.length;i+=16384) binary+=String.fromCharCode(...data.subarray(i,i+16384));
  return btoa(binary);
}
function decode(value:string){
  requireModel(typeof value==='string' && value.length<=Math.ceil(limit/3)*4);
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}

// A ordem dos segmentos preserva o GLB byte a byte. Atlas iguais compartilham uma chave.
async function pack(items:CustomModel[],storage:boolean,allowProject=false){
  const archive:Archive={format,entries:[],blocks:{}};
  const unique=new Map(items.map(m=>[m.id,m]));
  requireModel(unique.size<=128 && [...unique.values()].reduce((n,m)=>n+m.bytes.byteLength,0)<=maxLibrary,
    'Limite da biblioteca de 128 modelos ou 96 MiB.');
  for(const {id,bytes,meta,restricted} of unique.values()){
    const {ranges,copyright}=inspectGlb(bytes);
    const scope=resolveScope(meta,copyright,restricted);
    const okStandalone=scope==='cc0' && meta.share && !restricted;
    const okProject=allowProject && scope==='project' && Boolean(meta.author.trim() && meta.origin.trim() && meta.license.trim());
    requireModel(storage || okStandalone || okProject,
      scope==='project'
        ?'Exportação como biblioteca independente bloqueada pela licença de '+meta.name+'. Use mapa do projeto MMORPG ou biblioteca local.'
        :'Exportação bloqueada por licença de '+meta.name+'. Salve o JSON de referências para uso privado.');
    const entry={id,meta:metadata(meta,restricted),parts:[] as string[]};
    let from=0;
    for(const {offset,length} of [...ranges,{offset:bytes.byteLength,length:0}]){
      for(const end of [offset,offset+length]){
        if(end===from) continue;
        const chunk=bytes.slice(from,end),hash=await digest(chunk);
        archive.blocks[hash]??=encode(chunk);
        entry.parts.push(hash);
        from=end;
      }
    }
    archive.entries.push(entry);
  }
  return archive;
}
export async function portable(items:CustomModel[],source?:ForgeSource){
  const archive=await pack(items,false,Boolean(source));
  if(source) archive.map=JSON.parse(serializeRegion(source));
  return archive;
}
export function portableMap(source:ForgeSource){
  return portable(usedModels(source.objects),source);
}

export async function unpack(archive:Archive){
  requireModel(archive?.format===format && Array.isArray(archive.entries) && archive.entries.length<=128 &&
    archive.blocks && typeof archive.blocks==='object','Pacote de modelos inválido.');
  const chunks=new Map<string,ArrayBuffer>(),result=new Map<string,ArrayBuffer>();
  let total=0;
  for(const {id,meta,parts} of archive.entries){
    metadata(meta,false);
    requireModel(/^glb-[a-f0-9]{64}$/.test(id) && !result.has(id) && Array.isArray(parts) && parts.length<=33);
    let size=0;
    for(const hash of parts){
      requireModel(typeof hash==='string' && key.test(hash) && Object.hasOwn(archive.blocks,hash),'Bloco ausente no pacote.');
      if(!chunks.has(hash)){
        const bytes=decode(archive.blocks[hash]!);
        requireModel(await digest(bytes)===hash,'Bloco corrompido no pacote.');
        chunks.set(hash,bytes);
      }
      size+=chunks.get(hash)!.byteLength;
      requireModel(size<=limit);
    }
    total+=size;
    requireModel(total<=maxLibrary);
    const data=new Uint8Array(size);
    let pos=0;
    for(const hash of parts){
      const part=new Uint8Array(chunks.get(hash)!);
      data.set(part,pos);
      pos+=part.length;
    }
    requireModel(id==='glb-'+await digest(data.buffer),'Identificador de modelo incompatível.');
    inspectGlb(data.buffer);
    result.set(id,data.buffer);
  }
  requireModel(Object.keys(archive.blocks).length===chunks.size);
  return result;
}
async function read(archive:Archive,storage=false){
  const bytes=await unpack(archive);
  const incoming:CustomModel[]=[];
  for(const {id,meta} of archive.entries){
    const raw=bytes.get(id)!;
    const {copyright}=inspectGlb(raw);
    const scope=resolveScope(meta,copyright,false);
    const allowed=storage || (scope==='cc0' && meta.share) ||
      (scope==='project' && Boolean(meta.author.trim() && meta.origin.trim() && meta.license.trim()));
    requireModel(allowed,'Pacote sem autorização de redistribuição ou integração ao projeto.');
    const local=models.get(id);
    if(local){
      requireModel(local.meta.section===meta.section && local.meta.factor===meta.factor,
        'Categoria ou escala local conflitante em '+local.meta.name+'. Confira a biblioteca antes de abrir.');
      continue;
    }
    const model=await readModel(raw,meta.name,meta.section,meta);
    requireModel(Math.max(...model.size)*meta.factor<=128);
    incoming.push(model);
  }
  return incoming;
}
export async function importLibrary(archive:Archive){
  requireModel(!archive.map,'Use Abrir para mapas portáteis.');
  return read(archive);
}
export async function openPackage(text:string,incoming:CustomModel[]){
  const data=JSON.parse(text);
  if(data.format!==format){
    if(Array.isArray(data.objects)) for(const p of data.objects)
      if(typeof p?.asset==='string' && p.asset.startsWith('glb-') && !models.has(p.asset))
        throw Error('Importe os GLBs originais ou abra o pacote portátil.');
    return compileRegion(data);
  }
  requireModel(Array.isArray(data.map?.objects),'Importe a biblioteca em Gerenciar modelos.');
  const ids=new Set(data.map.objects.map((p:{asset:string})=>p.asset).filter((id:string)=>id.startsWith('glb-')));
  const additions=await read(data);
  requireModel(ids.size===data.entries.length && data.entries.every((e:Entry)=>ids.has(e.id)),'Modelos ausentes ou excedentes.');
  try{
    for(const item of additions) register(item);
    const compiled=compileRegion(data.map);
    incoming.push(...additions);
    return compiled;
  }finally{
    for(const item of additions) unregister(item.id);
  }
}
let writable=false;
export async function restoreModels(){
  const library=await snapshot<Archive>('world-forge-models');
  if(library) for(const item of await read(library,true)) register(item);
  writable=true;
}
export async function storeModels(next:CustomModel[],remove?:string){
  requireModel(writable,'A biblioteca local não pôde ser lida. Recarregue antes de salvar.');
  const state=new Map(models);
  if(remove) state.delete(remove);
  for(const model of next) state.set(model.id,model);
  await snapshot('world-forge-models',await pack([...state.values()],true));
}
export function download(archive:Archive,name:string){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(archive)],{type:'application/json'}));
  a.download=name.replace(/[^a-z0-9_-]/gi,'_')+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
