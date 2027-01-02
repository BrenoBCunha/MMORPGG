import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MAX_STORAGE_MODELS,prepareBatchImport,summarizeBatch,type BatchItem,
} from '../src/forge/batch-import.ts';
import {inspectGlb} from '../src/forge/glb.ts';
import {createLibraryIn,UNASSIGNED_SUBGROUP} from '../src/forge/model-libraries.ts';
import {unpack,type Archive} from '../src/forge/model-package.ts';
import {digest,type CustomModel} from '../src/forge/models.ts';

async function loadDemoBatch():Promise<BatchItem[]>{
  const archive=JSON.parse(readFileSync('public/regions/biblioteca-273e-r31c.json','utf8')) as Archive;
  const unpacked=await unpack(archive);
  return archive.entries.map(e=>{
    const bytes=unpacked.get(e.id)!;
    const {copyright}=inspectGlb(bytes);
    return {
      model:{id:e.id,bytes,meta:{...e.meta},size:[1,1,1],restricted:false},
      copyright,
      alreadyExists:false,
    };
  });
}

test('M2.7.3e-R3.1e.1 | importação coletiva preserva originais por padrão e aplica overrides apenas se marcados',async()=>{
  const items=await loadDemoBatch();
  const props=items.filter(i=>i.model.meta.section==='prop');
  assert.equal(props.length,2);

  // 1. Padrão: preserva todos os metadados individuais e cria subcategoria automaticamente
  const archiveMeta:Archive={
    format:'world-forge-glb-v1',
    library:{id:'rg-poly-pack',name:'RG Poly Props',part:1,parts:2},
    entries:[],
    blocks:{},
  };
  const planDefault=prepareBatchImport(props,{
    targetMode:'create',
    libraryName:'RG Poly Props',
  },{
    existingModels:new Map(),
    currentLibraries:[],
    usedModelIds:new Set(),
    archive:archiveMeta,
  });
  assert.equal(planDefault.addedCount,2);
  assert.equal(planDefault.focusLibrary?.name,'RG Poly Props');
  assert.equal(planDefault.focusLibrary?.sourceId,'rg-poly-pack');
  assert.equal(planDefault.focus.libraryId,planDefault.focusLibrary?.id);
  assert.equal(planDefault.modelsToStore[0]!.meta.factor,1);
  assert.equal(planDefault.modelsToStore[0]!.meta.decorative,false);

  // 2. Com overrides explícitos: aplica escala, orientação e decorativo coletivamente
  const planOverride=prepareBatchImport(props,{
    targetMode:'create',
    libraryName:'RG Poly Ajustado',
    applyFactor:true,factor:1.5,
    applyOrientation:true,yaw:90,
    applyDecorative:true,decorative:true,
  },{
    existingModels:new Map(),
    currentLibraries:[],
    usedModelIds:new Set(),
  });
  assert.equal(planOverride.modelsToStore.length,2);
  for(const m of planOverride.modelsToStore){
    assert.equal(m.meta.factor,1.5);
    assert.equal(m.meta.yaw,90);
    assert.equal(m.meta.decorative,true);
  }
});

test('M2.7.3e-R3.1e.1 | bloqueia elevação de licença, protege modelos em mapa e alerta sobre limite de 128 modelos',async()=>{
  const items=await loadDemoBatch();
  const base=items[0]!;

  // 1. Recurso de projeto (Animpic Medieval Camp) NÃO pode ser elevado coletivamente para share=true (CC0)
  const campItem:BatchItem={
    model:{
      ...base.model,
      meta:{
        ...base.model.meta,
        author:'Animpic Studio',
        origin:'POLY Medieval Camp',
        license:'Animpic EULA + autorização MMORPG/repo (não CC0)',
        share:false,
        scope:'project',
      },
      restricted:true,
    },
    copyright:'Animpic Studio - POLY Medieval Camp (MMORPG project only; no standalone redistribution)',
    alreadyExists:false,
  };
  assert.throws(()=>prepareBatchImport([campItem],{
    targetMode:'create',
    libraryName:'Medieval Camp',
    applyShare:true,
    share:true,
  },{
    existingModels:new Map(),
    currentLibraries:[],
    usedModelIds:new Set(),
  }),/elevar a permissão/i);

  // Importação padrão do Animpic Medieval Camp sem elevação é PERMITIDA mantendo scope=project e share=false
  const okCamp=prepareBatchImport([campItem],{
    targetMode:'create',
    libraryName:'Medieval Camp',
  },{
    existingModels:new Map(),
    currentLibraries:[],
    usedModelIds:new Set(),
  });
  assert.equal(okCamp.addedCount,1);
  assert.equal(okCamp.modelsToStore[0]!.meta.share,false);
  assert.equal(okCamp.modelsToStore[0]!.meta.scope,'project');

  // 2. Modelo usado no mapa ou histórico tem categoria e escala protegidas atomicamente
  const existing=new Map<string,CustomModel>([[base.model.id,base.model]]);
  assert.throws(()=>prepareBatchImport([base],{
    targetMode:'create',
    libraryName:'Conflito Mapa',
    applyFactor:true,
    factor:2,
  },{
    existingModels:existing,
    currentLibraries:[],
    usedModelIds:new Set([base.model.id]),
  }),/protegidas pelo mapa/i);

  // 3. Limite global de 128 modelos informado claramente antes da gravação
  const fullModels=new Map<string,CustomModel>();
  for(let i=0;i<MAX_STORAGE_MODELS;i++){
    const id='glb-'+i.toString(16).padStart(64,'0');
    fullModels.set(id,{...base.model,id});
  }
  const summaryFull=summarizeBatch([base],fullModels,[]);
  assert.equal(summaryFull.exceedsModelLimit,true);
  assert.match(summaryFull.capacityError,/129 \/ limite: 128 modelos/);
  assert.throws(()=>prepareBatchImport([base],{
    targetMode:'create',
    libraryName:'Excede Limite',
  },{
    existingModels:fullModels,
    currentLibraries:[],
    usedModelIds:new Set(),
  }),/Limite global de armazenamento excedido/);
});

test('M2.7.3e-R3.1e.1 | múltiplos GLBs suportam criar biblioteca, adicionar a existente ou manter em Personalizado',async()=>{
  const items=await loadDemoBatch();
  const props=items.filter(i=>i.model.meta.section==='prop');
  const rocks=items.filter(i=>i.model.meta.section==='rock');
  assert.equal(props.length,2);
  assert.ok(rocks.length>=1);

  const {created:existingPropLib,next:libs}=createLibraryIn([],'prop','Minha Taverna');

  // Adicionar múltiplos GLBs a biblioteca existente
  const addExisting=prepareBatchImport(props,{
    targetMode:'existing',
    libraryName:'',
    existingLibraryId:existingPropLib.id,
  },{
    existingModels:new Map(),
    currentLibraries:libs,
    usedModelIds:new Set(),
  });
  assert.equal(addExisting.focusLibrary?.id,existingPropLib.id);
  assert.equal(addExisting.nextLibraries.find(l=>l.id===existingPropLib.id)?.modelIds.length,2);

  // Rejeita tentar adicionar rochas a biblioteca de objetos sem alterar categoria
  assert.throws(()=>prepareBatchImport(rocks,{
    targetMode:'existing',
    libraryName:'',
    existingLibraryId:existingPropLib.id,
  },{
    existingModels:new Map(),
    currentLibraries:libs,
    usedModelIds:new Set(),
  }),/incompatível com modelos de outra categoria/i);

  // Manter em Personalizado
  const keepUnassigned=prepareBatchImport(props,{
    targetMode:'unassigned',
    libraryName:'',
  },{
    existingModels:new Map(),
    currentLibraries:libs,
    usedModelIds:new Set(),
  });
  assert.equal(keepUnassigned.focus.unassigned,true);
  assert.match(keepUnassigned.summaryText,new RegExp(UNASSIGNED_SUBGROUP));

  // Partes de mesma biblioteca reconhecem biblioteca existente pelo sourceId
  const part1Archive:Archive={
    format:'world-forge-glb-v1',
    library:{id:'meu-pacote',name:'Meu Pacote',part:1,parts:2},
    entries:[],blocks:{},
  };
  const part2Archive:Archive={
    format:'world-forge-glb-v1',
    library:{id:'meu-pacote',name:'Meu Pacote',part:2,parts:2},
    entries:[],blocks:{},
  };
  const p1=prepareBatchImport([props[0]!],{targetMode:'create',libraryName:'Meu Pacote'},{
    existingModels:new Map(),currentLibraries:[],usedModelIds:new Set(),archive:part1Archive,
  });
  const storedAfterP1=new Map([[props[0]!.model.id,props[0]!.model]]);
  const sumP2=summarizeBatch([props[1]!],storedAfterP1,p1.nextLibraries,{archive:part2Archive});
  assert.equal(sumP2.matchedLibrary?.id,p1.focusLibrary?.id);
  const p2=prepareBatchImport([props[1]!],{targetMode:'create',libraryName:'Meu Pacote'},{
    existingModels:storedAfterP1,currentLibraries:p1.nextLibraries,usedModelIds:new Set(),archive:part2Archive,
  });
  assert.equal(p2.nextLibraries.length,1);
  assert.equal(p2.nextLibraries[0]!.modelIds.length,2);
  assert.equal(props[0]!.model.id,'glb-'+await digest(props[0]!.model.bytes));
});
