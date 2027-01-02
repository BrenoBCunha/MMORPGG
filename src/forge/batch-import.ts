import {inspectGlb,requireModel} from './glb.ts';
import {
  cloneLibraries,mergeImportedOrganization,normalizeLibraryName,slugLibraryId,
  suggestLibraryNameFromFile,UNASSIGNED_SUBGROUP,validateStoredLibraries,
  type ModelLibrary,type ModelSection,
} from './model-libraries.ts';
import {
  classifyCopyright,metadata,resolveScope,
  type CustomModel,type LicenseScope,type Metadata,
} from './models.ts';
import type {Archive} from './model-package.ts';

export const MAX_STORAGE_MODELS=128;
export const MAX_STORAGE_BYTES=96*1024*1024;

export type BatchItem={
  model:CustomModel;
  copyright:string;
  alreadyExists:boolean;
};

export type LibraryTargetMode='create'|'existing'|'unassigned';

export type BatchImportOptions={
  targetMode:LibraryTargetMode;
  libraryName:string;
  existingLibraryId?:string;
  applySection?:boolean;
  section?:ModelSection;
  applyFactor?:boolean;
  factor?:number;
  applyOrientation?:boolean;
  yaw?:number;
  pitch?:number;
  roll?:number;
  applyDecorative?:boolean;
  decorative?:boolean;
  applyAuthor?:boolean;
  author?:string;
  applyOrigin?:boolean;
  origin?:string;
  applyLicense?:boolean;
  license?:string;
  applyShare?:boolean;
  share?:boolean;
};

export type BatchFocus={
  section:ModelSection;
  libraryId?:string;
  unassigned?:boolean;
};

export type BatchSummary={
  totalCount:number;
  newCount:number;
  existingCount:number;
  batchBytes:number;
  existingModelCount:number;
  existingBytes:number;
  projectedCount:number;
  projectedBytes:number;
  exceedsModelLimit:boolean;
  exceedsByteLimit:boolean;
  capacityError:string;
  sections:ModelSection[];
  defaultSection:ModelSection;
  authors:string[];
  origins:string[];
  licenses:string[];
  strictestScope:LicenseScope;
  canShareAll:boolean;
  suggestedName:string;
  sourceId?:string;
  partInfo?:{part:number;parts:number};
  matchedLibrary?:ModelLibrary;
};

export type PreparedBatch={
  modelsToStore:CustomModel[];
  addedCount:number;
  updatedCount:number;
  reusedCount:number;
  nextLibraries:ModelLibrary[];
  focus:BatchFocus;
  focusLibrary?:ModelLibrary;
  summaryText:string;
};

const SCOPE_ORDER:Record<LicenseScope,number>={cc0:0,project:1,private:2,pending:3};

export function formatMiB(bytes:number){
  return (bytes/(1024*1024)).toFixed(2).replace('.',',')+' MiB';
}

export function scopeLabel(scope:LicenseScope){
  if(scope==='cc0') return 'A — CC0 (redistribuição pública autorizada)';
  if(scope==='project') return 'B — Integração ao MMORPG (sem redistribuição independente)';
  if(scope==='private') return 'C — Somente desenvolvimento privado';
  return 'D — Licença pendente de confirmação';
}

export function summarizeBatch(
  items:BatchItem[],
  existingModels:Map<string,CustomModel>,
  currentLibraries:ModelLibrary[],
  options:{archive?:Archive;fileName?:string;defaultSection?:ModelSection}={},
):BatchSummary{
  const uniqueIncoming=new Map<string,BatchItem>();
  for(const it of items) if(!uniqueIncoming.has(it.model.id)) uniqueIncoming.set(it.model.id,it);
  const list=[...uniqueIncoming.values()];

  let newCount=0,existingCount=0,batchBytes=0,newBytes=0;
  const sections=new Set<ModelSection>();
  const authors=new Set<string>();
  const origins=new Set<string>();
  const licenses=new Set<string>();
  let strictest:LicenseScope='cc0';

  for(const it of list){
    const sz=it.model.bytes.byteLength;
    batchBytes+=sz;
    if(existingModels.has(it.model.id)) existingCount++;
    else{
      newCount++;
      newBytes+=sz;
    }
    sections.add(it.model.meta.section);
    if(it.model.meta.author.trim()) authors.add(it.model.meta.author.trim());
    if(it.model.meta.origin.trim()) origins.add(it.model.meta.origin.trim());
    if(it.model.meta.license.trim()) licenses.add(it.model.meta.license.trim());
    const sc=resolveScope(it.model.meta,it.copyright,it.model.restricted);
    if(SCOPE_ORDER[sc]>SCOPE_ORDER[strictest]) strictest=sc;
  }

  let existingBytes=0;
  for(const m of existingModels.values()) existingBytes+=m.bytes.byteLength;
  const existingModelCount=existingModels.size;
  const projectedCount=existingModelCount+newCount;
  const projectedBytes=existingBytes+newBytes;
  const exceedsModelLimit=projectedCount>MAX_STORAGE_MODELS;
  const exceedsByteLimit=projectedBytes>MAX_STORAGE_BYTES;

  let capacityError='';
  if(exceedsModelLimit){
    capacityError=`Limite global de armazenamento excedido: a biblioteca local já possui ${existingModelCount} modelo(s) e este lote adicionaria ${newCount} novo(s) (total: ${projectedCount} / limite: ${MAX_STORAGE_MODELS} modelos). Remova modelos não utilizados ou use outro perfil.`;
  }else if(exceedsByteLimit){
    capacityError=`Limite global de armazenamento excedido: ${formatMiB(projectedBytes)} após importação (limite atual: ${formatMiB(MAX_STORAGE_BYTES)} antes da deduplicação). Remova modelos não utilizados ou use outro perfil.`;
  }

  const archive=options.archive;
  const sectionList=[...sections];
  const defaultSection=sectionList[0]??options.defaultSection??'prop';
  const rawSuggested=archive?.library?.name
    ||(archive?.libraries?.length===1?archive.libraries[0]!.name:'')
    ||(options.fileName?suggestLibraryNameFromFile(options.fileName):'Nova biblioteca');
  const suggestedName=normalizeLibraryName(rawSuggested) || 'Nova biblioteca';
  const sourceId=archive?.library?.id?.trim()
    ||(archive?.libraries?.length===1?(archive.libraries[0]!.sourceId||archive.libraries[0]!.id.replace(/^(prop|rock):/,'')):undefined);
  const partInfo=archive?.library && archive.library.parts>1
    ?{part:archive.library.part,parts:archive.library.parts}
    :undefined;
  const normSource=sourceId?slugLibraryId(sourceId):undefined;
  const matchedLibrary=normSource
    ?currentLibraries.find(l=>l.section===defaultSection && (l.sourceId===normSource || l.id===`${defaultSection}:${normSource}`))
    :undefined;

  return {
    totalCount:list.length,
    newCount,
    existingCount,
    batchBytes,
    existingModelCount,
    existingBytes,
    projectedCount,
    projectedBytes,
    exceedsModelLimit,
    exceedsByteLimit,
    capacityError,
    sections:sectionList,
    defaultSection,
    authors:[...authors],
    origins:[...origins],
    licenses:[...licenses],
    strictestScope:strictest,
    canShareAll:list.length>0 && strictest==='cc0',
    suggestedName,
    sourceId:normSource,
    partInfo,
    matchedLibrary,
  };
}

export function prepareBatchImport(
  items:BatchItem[],
  opts:BatchImportOptions,
  context:{
    existingModels:Map<string,CustomModel>;
    currentLibraries:ModelLibrary[];
    usedModelIds:Set<string>;
    archive?:Archive;
    fileName?:string;
  },
):PreparedBatch{
  requireModel(items.length>0,'Nenhum modelo válido no lote.');
  const summary=summarizeBatch(items,context.existingModels,context.currentLibraries,{
    archive:context.archive,fileName:context.fileName,
  });
  requireModel(!summary.capacityError,summary.capacityError);

  if(opts.applyFactor){
    requireModel(typeof opts.factor==='number' && Number.isFinite(opts.factor) && opts.factor>=.01 && opts.factor<=100,
      'Escala de referência coletiva deve ficar entre 0,01 e 100.');
  }
  if(opts.applyOrientation){
    requireModel(typeof opts.yaw==='number' && Number.isFinite(opts.yaw) && opts.yaw>=0 && opts.yaw<=360,
      'Orientação Y coletiva deve ficar entre 0° e 360°.');
    for(const v of [opts.pitch??0,opts.roll??0]){
      requireModel(Number.isFinite(v) && Math.abs(v)<=180,'Rotações X/Z coletivas devem ficar entre −180° e 180°.');
    }
  }

  const unique=new Map<string,BatchItem>();
  for(const it of items) if(!unique.has(it.model.id)) unique.set(it.model.id,it);

  const modelsToStore:CustomModel[]=[];
  const resolvedEntries:{id:string;section:ModelSection}[]=[];
  let addedCount=0,updatedCount=0,reusedCount=0;

  for(const it of unique.values()){
    const local=context.existingModels.get(it.model.id);
    const baseModel=local??it.model;
    const copyright=it.copyright || inspectGlb(baseModel.bytes).copyright;
    const copyInfo=classifyCopyright(copyright);
    const baseScope=resolveScope(baseModel.meta,copyright,baseModel.restricted);

    // Conflito sem alteração coletiva explícita quando o modelo já existe localmente
    if(local){
      if(!opts.applySection && local.meta.section!==it.model.meta.section){
        throw Error('Categoria local conflitante em '+local.meta.name+'. Confira a biblioteca ou marque a alteração coletiva de categoria.');
      }
      if(!opts.applyFactor && local.meta.factor!==it.model.meta.factor){
        throw Error('Escala local conflitante em '+local.meta.name+'. Confira a biblioteca ou marque a alteração coletiva de escala.');
      }
    }

    const nextSection:ModelSection=(opts.applySection && opts.section)?opts.section:baseModel.meta.section;
    const nextFactor=(opts.applyFactor && opts.factor!==undefined)?opts.factor:baseModel.meta.factor;
    const nextYaw=(opts.applyOrientation && opts.yaw!==undefined)?opts.yaw:baseModel.meta.yaw;
    const nextPitch=nextSection==='rock'
      ?((opts.applyOrientation && opts.pitch!==undefined)?opts.pitch:baseModel.meta.pitch)
      :0;
    const nextRoll=nextSection==='rock'
      ?((opts.applyOrientation && opts.roll!==undefined)?opts.roll:baseModel.meta.roll)
      :0;
    const nextDecorative=(opts.applyDecorative && opts.decorative!==undefined)?opts.decorative:baseModel.meta.decorative;
    const nextAuthor=(opts.applyAuthor && opts.author!==undefined)?opts.author.trim().slice(0,160):baseModel.meta.author;
    const nextOrigin=(opts.applyOrigin && opts.origin!==undefined)?opts.origin.trim().slice(0,160):baseModel.meta.origin;
    const nextLicense=(opts.applyLicense && opts.license!==undefined)?opts.license.trim().slice(0,160):baseModel.meta.license;

    // Proteção absoluta de modelos usados em mapas ou histórico
    if(local && context.usedModelIds.has(local.id)){
      if(nextSection!==local.meta.section || nextFactor!==local.meta.factor){
        throw Error('Categoria e escala protegidas pelo mapa ou histórico em '+local.meta.name+'. Desmarque a alteração coletiva correspondente ou remova o modelo do mapa.');
      }
    }

    // Proteção absoluta do licenciamento A/B/C/D: jamais elevar permissão de redistribuição!
    const nextShare=opts.applyShare?Boolean(opts.share):baseModel.meta.share;
    const nextMetaCandidate:Metadata={
      ...baseModel.meta,
      section:nextSection,
      factor:nextFactor,
      yaw:nextYaw,
      pitch:nextPitch,
      roll:nextRoll,
      decorative:nextDecorative,
      author:nextAuthor,
      origin:nextOrigin,
      license:nextLicense,
      share:nextShare,
      ...(baseModel.meta.scope?{scope:baseModel.meta.scope}:{}),
    };
    const nextScope=resolveScope(nextMetaCandidate,copyright,baseModel.restricted);
    const triedElevation=
      (baseScope!=='cc0' && (nextShare || nextScope==='cc0')) ||
      (copyInfo.scope!=='cc0' && (nextShare || nextScope==='cc0')) ||
      (SCOPE_ORDER[nextScope]<SCOPE_ORDER[baseScope]);
    requireModel(!triedElevation,
      'Alteração coletiva bloqueada: não é permitido elevar a permissão de redistribuição de recursos de projeto, privados ou pendentes ('+baseModel.meta.name+').');

    const safeMeta=metadata({
      ...nextMetaCandidate,
      share:baseScope==='cc0'?nextShare:false,
      ...(baseScope!=='cc0'?{scope:baseScope}:nextMetaCandidate.scope?{scope:nextMetaCandidate.scope}:{}),
    },baseModel.restricted);
    requireModel(Math.max(...baseModel.size)*safeMeta.factor<=128,
      'Dimensão acima de 128 m após escala coletiva em '+safeMeta.name+'.');

    const changed=JSON.stringify(safeMeta)!==JSON.stringify(baseModel.meta);
    if(!local){
      modelsToStore.push({...baseModel,meta:safeMeta});
      addedCount++;
    }else if(changed){
      modelsToStore.push({...baseModel,meta:safeMeta});
      updatedCount++;
    }else{
      reusedCount++;
    }
    resolvedEntries.push({id:baseModel.id,section:safeMeta.section});
  }

  // Organização das bibliotecas (100% atômica sobre clone)
  const beforeIds=new Set(context.currentLibraries.map(l=>l.id));
  const batchIds=new Set(resolvedEntries.map(e=>e.id));
  let nextLibraries=cloneLibraries(context.currentLibraries);
  let focusLibrary:ModelLibrary|undefined;
  let focus:BatchFocus={section:resolvedEntries[0]!.section,unassigned:true};

  if(opts.targetMode==='existing'){
    const target=nextLibraries.find(l=>l.id===opts.existingLibraryId);
    requireModel(target,'Selecione uma biblioteca existente válida.');
    const compatible=resolvedEntries.filter(e=>e.section===target.section);
    requireModel(compatible.length===resolvedEntries.length,
      `A biblioteca "${target.name}" pertence a ${target.section==='rock'?'Rochas':'Objetos'}, incompatível com modelos de outra categoria neste lote.`);
    for(const e of compatible) if(!target.modelIds.includes(e.id)) target.modelIds.push(e.id);
    focusLibrary=target;
    focus={section:target.section,libraryId:target.id};
  }else if(opts.targetMode==='create'){
    const chosenName=normalizeLibraryName(opts.libraryName);
    requireModel(chosenName.length>0,'Informe um nome para a biblioteca.');
    const incomingMultiLibs=context.archive?.libraries?.length
      ?validateStoredLibraries(context.archive.libraries)
      :undefined;
    const preserveMulti=Boolean(
      incomingMultiLibs && incomingMultiLibs.length>1 && !opts.applySection && chosenName===summary.suggestedName,
    );
    const desiredSourceId=context.archive?.library?.id?.trim() || undefined;
    nextLibraries=mergeImportedOrganization(nextLibraries,resolvedEntries,{
      libraries:preserveMulti?incomingMultiLibs:undefined,
      libraryMeta:preserveMulti?undefined:{
        id:desiredSourceId,
        name:chosenName,
        part:context.archive?.library?.part,
        parts:context.archive?.library?.parts,
      },
      fallbackName:chosenName,
    });
    // Se o usuário alterou explicitamente o nome ao reimportar uma biblioteca existente pelo mesmo sourceId, respeita a escolha
    if(!preserveMulti && desiredSourceId){
      const matched=nextLibraries.find(l=>l.sourceId===slugLibraryId(desiredSourceId) && l.section===resolvedEntries[0]!.section);
      if(matched) focusLibrary=matched;
    }
    focusLibrary??=nextLibraries.find(l=>!beforeIds.has(l.id))
      ??nextLibraries.find(l=>l.modelIds.some(id=>batchIds.has(id)));
    if(focusLibrary) focus={section:focusLibrary.section,libraryId:focusLibrary.id};
  }else{
    focus={section:resolvedEntries[0]!.section,unassigned:true};
  }

  const parts:string[]=[];
  parts.push(`${addedCount} adicionado(s)`);
  if(updatedCount) parts.push(`${updatedCount} atualizado(s)`);
  if(reusedCount) parts.push(`${reusedCount} já existente(s) preservado(s)`);
  const destNote=focusLibrary
    ?` Subcategoria "${focusLibrary.name}" selecionada no catálogo.`
    :` Modelos mantidos em ${UNASSIGNED_SUBGROUP}.`;

  return {
    modelsToStore,
    addedCount,
    updatedCount,
    reusedCount,
    nextLibraries,
    focus,
    focusLibrary,
    summaryText:`Importação coletiva concluída: ${parts.join(', ')}.${destNote}`,
  };
}
