import {
  formatMiB,MAX_STORAGE_BYTES,MAX_STORAGE_MODELS,prepareBatchImport,scopeLabel,summarizeBatch,
  type BatchFocus,type BatchImportOptions,type BatchItem,type LibraryTargetMode,
} from './batch-import.ts';
import {portable,download,inspectLibraryArchive,storeModels,type Archive} from './model-package.ts';
import type {Editor} from './edit.ts';
import type {View} from './view.ts';
import {published} from './catalog.ts';
import {
  cloneLibraries,createLibraryIn,librariesForSection,librariesOfModel,modelLibraries,
  removeLibraryIn,renameLibraryIn,setModelLibrariesIn,
  UNASSIGNED_SUBGROUP,type ModelLibrary,type ModelSection,
} from './model-libraries.ts';
import {readModel,register,resolveScope,models,unregister,metadata,type CustomModel,type Metadata} from './models.ts';
import {inspectGlb,limit,requireModel} from './glb.ts';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const UNASSIGNED_FILTER='__unassigned__';

function openBatchImportDialog(params:{
  mode:'library'|'glbs';
  items:BatchItem[];
  used:Set<string>;
  defaultSection:ModelSection;
  archive?:Archive;
  fileName?:string;
  onConfirm:(opts:BatchImportOptions)=>Promise<void>;
}){
  const dlg=get<HTMLDialogElement>('batchImport');
  const form=get<HTMLFormElement>('batchImportForm');
  const title=get('batchImportTitle');
  const overview=get('batchOverview');
  const credits=get('batchCredits');
  const licenseBadge=get('batchLicenseBadge');
  const capacityEl=get('batchCapacity');
  const targetWrap=get('batchTargetWrap');
  const targetModeEl=get<HTMLSelectElement>('batchTargetMode');
  const existingWrap=get('batchExistingWrap');
  const existingLibEl=get<HTMLSelectElement>('batchExistingLib');
  const nameWrap=get('batchNameWrap');
  const nameInput=get<HTMLInputElement>('batchLibName');
  const partNote=get('batchPartNote');
  const statusEl=get('batchImportStatus');
  const confirmBtn=get<HTMLButtonElement>('batchConfirm');

  const applySection=get<HTMLInputElement>('batchApplySection');
  const sectionEl=get<HTMLSelectElement>('batchSection');
  const applyFactor=get<HTMLInputElement>('batchApplyFactor');
  const factorEl=get<HTMLInputElement>('batchFactor');
  const applyOrient=get<HTMLInputElement>('batchApplyOrientation');
  const yawEl=get<HTMLInputElement>('batchYaw');
  const pitchEl=get<HTMLInputElement>('batchPitch');
  const rollEl=get<HTMLInputElement>('batchRoll');
  const applyDeco=get<HTMLInputElement>('batchApplyDecorative');
  const decoEl=get<HTMLSelectElement>('batchDecorative');
  const applyAuthor=get<HTMLInputElement>('batchApplyAuthor');
  const authorEl=get<HTMLInputElement>('batchAuthor');
  const applyOrigin=get<HTMLInputElement>('batchApplyOrigin');
  const originEl=get<HTMLInputElement>('batchOrigin');
  const applyLicense=get<HTMLInputElement>('batchApplyLicense');
  const licenseEl=get<HTMLInputElement>('batchLicense');
  const applyShare=get<HTMLInputElement>('batchApplyShare');
  const shareEl=get<HTMLSelectElement>('batchShare');

  const summary=summarizeBatch(params.items,models,cloneLibraries(),{
    archive:params.archive,
    fileName:params.fileName,
    defaultSection:params.defaultSection,
  });

  title.textContent=params.mode==='library'?'Importação coletiva de biblioteca':'Importação coletiva de GLBs';
  confirmBtn.textContent=params.mode==='library'?'Importar biblioteca completa':'Importar modelos';

  const catNames=summary.sections.map(s=>s==='rock'?'Rochas':'Objetos').join(' + ') || (params.defaultSection==='rock'?'Rochas':'Objetos');
  overview.textContent=`Lote: ${summary.totalCount} modelo(s) (${summary.newCount} novo(s), ${summary.existingCount} já existente(s)) · ${formatMiB(summary.batchBytes)} · Categoria original: ${catNames}`;
  credits.textContent=`Autoria: ${summary.authors.join(', ') || 'Não informada'} · Origem: ${summary.origins.join(', ') || 'Não informada'} · Licença: ${summary.licenses.join(', ') || 'Não informada'}`;
  licenseBadge.textContent='Permissão reconhecida: '+scopeLabel(summary.strictestScope);
  capacityEl.textContent=summary.capacityError
    ?summary.capacityError
    :`Armazenamento global após importação: ${summary.projectedCount} / ${MAX_STORAGE_MODELS} modelos · ${formatMiB(summary.projectedBytes)} / ${formatMiB(MAX_STORAGE_BYTES)}`;
  capacityEl.classList.toggle('invalid',Boolean(summary.capacityError));

  // Reset all collective override checkboxes (preserves original individual settings by default)
  for(const cb of [applySection,applyFactor,applyOrient,applyDeco,applyAuthor,applyOrigin,applyLicense,applyShare]) cb.checked=false;
  sectionEl.value=summary.defaultSection;
  factorEl.value='1';
  yawEl.value='0';
  pitchEl.value='0';
  rollEl.value='0';
  decoEl.value='solid';
  authorEl.value=summary.authors[0]??'';
  originEl.value=summary.origins[0]??'';
  licenseEl.value=summary.licenses[0]??'';
  shareEl.value=summary.canShareAll?'true':'false';
  shareEl.querySelector<HTMLOptionElement>('option[value="true"]')!.disabled=!summary.canShareAll;
  applyShare.disabled=!summary.canShareAll;

  nameInput.value=summary.matchedLibrary?.name??summary.suggestedName;
  targetWrap.hidden=params.mode==='library';
  targetModeEl.value='create';

  function refreshExistingLibs(){
    const sec:ModelSection=(applySection.checked?sectionEl.value:summary.defaultSection)==='rock'?'rock':'prop';
    const libs=librariesForSection(sec);
    existingLibEl.replaceChildren();
    for(const lib of libs) existingLibEl.add(new Option(lib.name,lib.id));
    const existingOpt=targetModeEl.querySelector<HTMLOptionElement>('option[value="existing"]')!;
    existingOpt.disabled=libs.length===0;
    if(targetModeEl.value==='existing' && !libs.length) targetModeEl.value='create';
  }

  function syncControls(){
    refreshExistingLibs();
    const isGlbs=params.mode==='glbs';
    const mode:LibraryTargetMode=isGlbs?(targetModeEl.value as LibraryTargetMode):'create';
    existingWrap.hidden=!isGlbs || mode!=='existing';
    nameWrap.hidden=isGlbs && mode!=='create';
    nameInput.required=mode==='create';

    sectionEl.disabled=!applySection.checked;
    factorEl.disabled=!applyFactor.checked;
    yawEl.disabled=!applyOrient.checked;
    const rockMode=(applySection.checked?sectionEl.value:summary.defaultSection)==='rock' || summary.sections.includes('rock');
    for(const elAngle of form.querySelectorAll<HTMLElement>('.batchRockAngle')) elAngle.hidden=!rockMode;
    pitchEl.disabled=!applyOrient.checked || !rockMode;
    rollEl.disabled=!applyOrient.checked || !rockMode;
    decoEl.disabled=!applyDeco.checked;
    authorEl.disabled=!applyAuthor.checked;
    originEl.disabled=!applyOrigin.checked;
    licenseEl.disabled=!applyLicense.checked;
    shareEl.disabled=!applyShare.checked || !summary.canShareAll;

    if(params.mode==='library'){
      const notes:string[]=[];
      if(summary.partInfo) notes.push(`Biblioteca particionada: parte ${summary.partInfo.part} de ${summary.partInfo.parts}.`);
      if(summary.matchedLibrary) notes.push(`Será agrupada na subcategoria existente "${summary.matchedLibrary.name}" sem duplicar categorias.`);
      partNote.textContent=notes.join(' ');
      partNote.hidden=notes.length===0;
    }else{
      partNote.hidden=true;
    }
    confirmBtn.disabled=Boolean(summary.capacityError);
  }

  for(const ctrl of [targetModeEl,applySection,sectionEl,applyFactor,applyOrient,applyDeco,applyAuthor,applyOrigin,applyLicense,applyShare]){
    ctrl.onchange=syncControls;
  }
  statusEl.textContent='';
  syncControls();

  return new Promise<boolean>(resolve=>{
    const cleanup=()=>{
      form.onsubmit=null;
      get('batchCancel').onclick=null;
      dlg.oncancel=null;
    };
    const closeWith=(ok:boolean)=>{
      cleanup();
      if(dlg.open) dlg.close();
      resolve(ok);
    };
    get('batchCancel').onclick=()=>closeWith(false);
    dlg.oncancel=e=>{
      e.preventDefault();
      if(!dlg.inert) closeWith(false);
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const targetMode:LibraryTargetMode=params.mode==='glbs'?(targetModeEl.value as LibraryTargetMode):'create';
      const opts:BatchImportOptions={
        targetMode,
        libraryName:nameInput.value.trim(),
        existingLibraryId:targetMode==='existing'?existingLibEl.value:undefined,
        applySection:applySection.checked,
        section:sectionEl.value==='rock'?'rock':'prop',
        applyFactor:applyFactor.checked,
        factor:factorEl.valueAsNumber,
        applyOrientation:applyOrient.checked,
        yaw:yawEl.valueAsNumber,
        pitch:pitchEl.valueAsNumber,
        roll:rollEl.valueAsNumber,
        applyDecorative:applyDeco.checked,
        decorative:decoEl.value==='decorative',
        applyAuthor:applyAuthor.checked,
        author:authorEl.value,
        applyOrigin:applyOrigin.checked,
        origin:originEl.value,
        applyLicense:applyLicense.checked,
        license:licenseEl.value,
        applyShare:applyShare.checked,
        share:shareEl.value==='true',
      };
      dlg.inert=true;
      statusEl.textContent='Validando e salvando lote completo…';
      void params.onConfirm(opts).then(
        ()=>{dlg.inert=false;closeWith(true);},
        err=>{
          dlg.inert=false;
          statusEl.textContent=err instanceof Error?err.message:String(err);
        },
      );
    };
    dlg.showModal();
  });
}

export function manageModels(
  section:Metadata['section'],
  view:View,
  editor:Editor,
  refresh:(focus?:BatchFocus)=>void,
){
  const dialog=get<HTMLDialogElement>('modelLibrary'),form=get<HTMLFormElement>('modelEdit');
  const search=get<HTMLInputElement>('modelSearch'),files=get<HTMLInputElement>('modelFiles');
  const libFilter=get<HTMLSelectElement>('modelLibraryFilter');
  const libChecks=get('modelLibraryChecks');
  const transferRow=get('modelTransferRow');
  const transferSelect=get<HTMLSelectElement>('transferLibrary');
  const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
  const used=new Set([editor.map.source,...editor.undoStack,...editor.redoStack].flatMap(s=>s.objects.map(o=>o.asset)));
  const status=(message:string)=>{get('modelStatus').textContent=message;};
  let current:CustomModel|undefined;

  function activeLibrary():ModelLibrary|undefined{
    const val=libFilter.value;
    return val && val!==UNASSIGNED_FILTER?modelLibraries.get(val):undefined;
  }

  function syncLibraryFilter(keepValue?:string){
    const prev=keepValue??libFilter.value;
    libFilter.replaceChildren(
      new Option('Todas as bibliotecas',''),
      new Option(UNASSIGNED_SUBGROUP+' (sem biblioteca)',UNASSIGNED_FILTER),
    );
    const ordered=[...librariesForSection('prop'),...librariesForSection('rock')];
    for(const lib of ordered){
      const count=lib.modelIds.filter(id=>models.get(id)?.meta.section===lib.section).length;
      const cat=lib.section==='rock'?'Rochas':'Objetos';
      libFilter.add(new Option(`${lib.name} · ${cat} (${count})`,lib.id));
    }
    if(prev && (prev===UNASSIGNED_FILTER || modelLibraries.has(prev))) libFilter.value=prev;
    else libFilter.value='';
    const selectedLib=activeLibrary();
    get<HTMLButtonElement>('renameLibrary').disabled=!selectedLib;
    get<HTMLButtonElement>('removeLibrary').disabled=!selectedLib;
  }

  function renderModelLibraryControls(targetSection:ModelSection){
    libChecks.replaceChildren();
    transferSelect.replaceChildren();
    const libs=librariesForSection(targetSection);
    const assigned=new Set(current?librariesOfModel(current.id,targetSection).map(l=>l.id):[]);
    if(!libs.length){
      libChecks.textContent='Nenhuma biblioteca criada em '+(targetSection==='rock'?'Rochas':'Objetos')+'. Modelo exibido em '+UNASSIGNED_SUBGROUP+'.';
      transferRow.hidden=true;
      return;
    }
    for(const lib of libs){
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='checkbox';
      input.value=lib.id;
      input.checked=assigned.has(lib.id);
      label.append(input,lib.name);
      libChecks.append(label);
      transferSelect.add(new Option(lib.name,lib.id));
    }
    transferRow.hidden=!current;
  }

  function selectedLibraryIdsFromForm(){
    return Array.from(libChecks.querySelectorAll<HTMLInputElement>('input[type=checkbox]:checked')).map(el=>el.value);
  }

  function update(){
    const rock=field('section').value==='rock';
    for(const key of ['pitch','roll']) field(key).parentElement!.hidden=!rock;
    get('modelSize').textContent=current?.size.map(n=>(n*field('factor').valueAsNumber).toFixed(2)).join(' × ')+' m';
  }

  function select(model?:CustomModel){
    current=model;
    form.hidden=!model;
    if(!model) return;
    for(const [k,value] of Object.entries(model.meta)){
      const input=field(k==='name'?'title':k);
      if(!input) continue;
      if(typeof value==='boolean') input.checked=value;
      else input.value=String(value);
    }
    const locked=used.has(model.id);
    const scope=resolveScope(model.meta,'',model.restricted);
    field('section').disabled=field('factor').disabled=get<HTMLButtonElement>('removeModel').disabled=locked;
    field('share').disabled=model.restricted || scope!=='cc0';
    const licenseMsg=scope==='project'
      ?'Integrado ao MMORPG (sem redistribuição independente para terceiros).'
      :model.restricted?'Uso privado ou licença pendente. Redistribuição bloqueada.':'';
    status([locked?'Categoria, escala e remoção protegidas pelo mapa ou histórico.':'',licenseMsg].filter(Boolean).join(' '));
    renderModelLibraryControls(model.meta.section);
    update();
  }

  function list(){
    const target=get('modelList');
    target.replaceChildren();
    const q=search.value.toLocaleLowerCase().trim();
    const filterVal=libFilter.value;
    const filterLib=activeLibrary();
    for(const model of models.values()){
      const {name,author,origin,section:sec}=model.meta;
      const modelLibs=librariesOfModel(model.id,sec);
      if(filterVal===UNASSIGNED_FILTER && modelLibs.length>0) continue;
      if(filterLib && (sec!==filterLib.section || !filterLib.modelIds.includes(model.id))) continue;
      const libNames=modelLibs.map(l=>l.name).join(' ');
      if(q && !(name+' '+author+' '+origin+' '+libNames).toLocaleLowerCase().includes(q)) continue;
      const b=document.createElement('button'),img=new Image();
      b.onclick=()=>select(model);
      const badge=modelLibs.length?modelLibs.map(l=>l.name).join(', '):UNASSIGNED_SUBGROUP;
      b.append(img,`${name} · ${sec==='rock'?'Rochas':'Objetos'} · ${badge}`);
      target.append(b);
      void view.models.thumbnail(published.get(model.id)!).then((url?:string)=>{if(url && b.isConnected) img.src=url;});
    }
    if(!target.childElementCount) target.textContent='Nenhum modelo encontrado.';
  }

  async function run(action:()=>Promise<void>){
    dialog.inert=true;
    dialog.oncancel=e=>e.preventDefault();
    try{await action();}
    catch(e){status(e instanceof Error?e.message:String(e));}
    finally{dialog.inert=false;dialog.oncancel=null;}
  }

  async function apply(
    next:CustomModel[],
    remove?:string,
    nextLibraries?:ModelLibrary[],
    keepFilter?:string,
    catalogFocus?:BatchFocus,
  ){
    for(const model of next) requireModel(Math.max(...model.size)*model.meta.factor<=128,'Dimensão acima de 128 m.');
    if(next.length || remove || nextLibraries!==undefined) await storeModels(next,remove,nextLibraries);
    view.models.sync(editor.map,undefined);
    if(remove) unregister(remove);
    for(const model of next){
      view.models.thumbnails.delete(model.id);
      register(model);
    }
    if(remove) view.models.thumbnails.delete(remove);
    search.value='';
    syncLibraryFilter(keepFilter);
    refresh(catalogFocus);
    list();
    select(next[0]??(current && models.has(current.id)?models.get(current.id):undefined));
  }

  search.value='';
  search.oninput=list;
  libFilter.onchange=()=>{
    const selectedLib=activeLibrary();
    get<HTMLButtonElement>('renameLibrary').disabled=!selectedLib;
    get<HTMLButtonElement>('removeLibrary').disabled=!selectedLib;
    list();
  };

  get('newLibrary').onclick=()=>void run(async()=>{
    const targetSec:ModelSection=activeLibrary()?.section??current?.meta.section??section;
    const catLabel=targetSec==='rock'?'Rochas':'Objetos';
    const raw=prompt(`Nome da nova biblioteca (${catLabel}):`,'');
    if(raw===null) return;
    const {created,next}=createLibraryIn(cloneLibraries(),targetSec,raw);
    await apply([],undefined,next,created.id);
    status(`Biblioteca "${created.name}" criada em ${catLabel}.`);
  });

  get('renameLibrary').onclick=()=>void run(async()=>{
    const lib=activeLibrary();
    if(!lib) return;
    const raw=prompt('Novo nome da biblioteca:',lib.name);
    if(raw===null || raw.trim()===lib.name) return;
    const {renamed,next}=renameLibraryIn(cloneLibraries(),lib.id,raw);
    await apply([],undefined,next,renamed.id,{section:renamed.section,libraryId:renamed.id});
    status(`Biblioteca renomeada para "${renamed.name}".`);
  });

  get('removeLibrary').onclick=()=>void run(async()=>{
    const lib=activeLibrary();
    if(!lib) return;
    const inUseCount=lib.modelIds.filter(id=>used.has(id)).length;
    const extra=inUseCount?` (${inUseCount} modelo(s) usado(s) no mapa permanecerão intactos.)`:'';
    if(!confirm(`Remover a biblioteca "${lib.name}"? Os modelos não serão excluídos e voltarão para ${UNASSIGNED_SUBGROUP} caso não pertençam a outra biblioteca.${extra}`)) return;
    const {next}=removeLibraryIn(cloneLibraries(),lib.id);
    await apply([],undefined,next,'');
    status(`Biblioteca "${lib.name}" removida. Modelos preservados sem afetar mapas.`);
  });

  get('transferModelBtn').onclick=()=>void run(async()=>{
    if(!current) return;
    const targetId=transferSelect.value;
    const targetLib=modelLibraries.get(targetId);
    if(!targetLib) return;
    const nextLibs=setModelLibrariesIn(cloneLibraries(),current.id,current.meta.section,[targetId]);
    await apply([],undefined,nextLibs,undefined,{section:targetLib.section,libraryId:targetLib.id});
    status(`"${current.meta.name}" transferido para "${targetLib.name}" sem duplicar o GLB.`);
  });

  get('exportModels').onclick=()=>void run(async()=>{
    const selectedLib=activeLibrary();
    const pool=selectedLib
      ?selectedLib.modelIds.map(id=>models.get(id)).filter((m):m is CustomModel=>Boolean(m && m.meta.section===selectedLib.section))
      :[...models.values()];
    const allowed=pool.filter(m=>m.meta.share && !m.restricted && resolveScope(m.meta,'',m.restricted)==='cc0');
    requireModel(allowed.length,selectedLib
      ?`Nenhum modelo CC0 com redistribuição independente autorizada em "${selectedLib.name}".`
      :'Nenhum modelo CC0 com redistribuição independente autorizada.');
    const archive=await portable(allowed,undefined,selectedLib
      ?{singleLibrary:{id:selectedLib.sourceId??selectedLib.id,name:selectedLib.name},libraries:[selectedLib]}
      :{libraries:cloneLibraries()});
    download(archive,selectedLib?selectedLib.name:'biblioteca-modelos');
    status(allowed.length+' modelo(s) CC0 exportado(s). '+(pool.length-allowed.length)+' restrito(s)/projeto omitido(s).');
  });

  const library=get<HTMLInputElement>('libraryFile');
  get('importModels').onclick=()=>library.click();
  library.onchange=()=>void run(async()=>{
    const file=library.files?.[0];
    library.value='';
    requireModel(file && file.size<=140*1024*1024,'Biblioteca acima de 140 MiB.');
    status(`Analisando ${file.name}…`);
    const archive=JSON.parse(await file.text()) as Archive;
    const items=await inspectLibraryArchive(archive);
    requireModel(items.length>0,'A biblioteca não contém modelos importáveis.');
    let resultText='';
    const confirmed=await openBatchImportDialog({
      mode:'library',
      items,
      used,
      defaultSection:section,
      archive,
      fileName:file.name,
      onConfirm:async opts=>{
        const plan=prepareBatchImport(items,opts,{
          existingModels:models,
          currentLibraries:cloneLibraries(),
          usedModelIds:used,
          archive,
          fileName:file.name,
        });
        await apply(
          plan.modelsToStore,
          undefined,
          plan.nextLibraries,
          plan.focusLibrary?.id??(plan.focus.unassigned?UNASSIGNED_FILTER:''),
          plan.focus,
        );
        resultText=plan.summaryText;
      },
    });
    if(confirmed && resultText) status(resultText);
    else if(!confirmed) status('Importação coletiva cancelada.');
  });

  form.oninput=update;
  field('section').onchange=()=>{
    renderModelLibraryControls(field('section').value==='rock'?'rock':'prop');
    update();
  };
  get('addGLB').onclick=()=>files.click();
  files.onchange=()=>void run(async()=>{
    const batch=Array.from(files.files??[]);
    files.value='';
    requireModel(batch.length && batch.every(f=>/\.glb$/i.test(f.name)&&f.size<=limit) &&
      batch.reduce((a,f)=>a+f.size,0)<=64*1024*1024,'Use GLBs de até 16 MiB e lotes de até 64 MiB.');
    const inspected:BatchItem[]=[];
    const seen=new Set<string>();
    for(const f of batch){
      status('Verificando '+f.name+'…');
      const raw=await f.arrayBuffer();
      const {copyright}=inspectGlb(raw);
      const model=await readModel(raw,f.name.slice(0,-4),section);
      if(seen.has(model.id)) continue;
      seen.add(model.id);
      inspected.push({model,copyright,alreadyExists:models.has(model.id)});
    }
    if(batch.length===1){
      const single=inspected[0]!;
      const summary=summarizeBatch(inspected,models,cloneLibraries(),{defaultSection:section});
      requireModel(!summary.capacityError,summary.capacityError);
      const additions=single.alreadyExists?[]:[single.model];
      await apply(additions,undefined,undefined,UNASSIGNED_FILTER,{section:single.model.meta.section,unassigned:true});
      status(additions.length+' modelo(s) importado(s) em '+UNASSIGNED_SUBGROUP+'. Duplicatas ignoradas.'+
        (current?.restricted?' Uso privado/projeto. Redistribuição independente bloqueada.':''));
      return;
    }
    let resultText='';
    const confirmed=await openBatchImportDialog({
      mode:'glbs',
      items:inspected,
      used,
      defaultSection:section,
      fileName:batch[0]!.name,
      onConfirm:async opts=>{
        const plan=prepareBatchImport(inspected,opts,{
          existingModels:models,
          currentLibraries:cloneLibraries(),
          usedModelIds:used,
          fileName:batch[0]!.name,
        });
        await apply(
          plan.modelsToStore,
          undefined,
          plan.nextLibraries,
          plan.focusLibrary?.id??(plan.focus.unassigned?UNASSIGNED_FILTER:''),
          plan.focus,
        );
        resultText=plan.summaryText;
      },
    });
    if(confirmed && resultText) status(resultText);
    else if(!confirmed) status('Importação coletiva cancelada.');
  });

  form.onsubmit=e=>{
    e.preventDefault();
    void run(async()=>{
      if(!current) return;
      const rock=field('section').value==='rock';
      const targetSec:ModelSection=rock?'rock':'prop';
      const meta=metadata({section:targetSec,name:field('title').value.trim(),origin:field('origin').value.trim(),
        license:field('license').value.trim(),author:field('author').value.trim(),factor:field('factor').valueAsNumber,
        yaw:field('yaw').valueAsNumber,pitch:rock?field('pitch').valueAsNumber:0,roll:rock?field('roll').valueAsNumber:0,
        decorative:field('decorative').checked,share:field('share').checked,
        ...(current.meta.scope?{scope:current.meta.scope}:{})},current.restricted);
      const nextLibs=setModelLibrariesIn(cloneLibraries(),current.id,targetSec,selectedLibraryIdsFromForm());
      await apply([{...current,meta}],undefined,nextLibs);
      status('Propriedades e bibliotecas salvas. Orientação e colisão iniciais valem para novas implantações.');
    });
  };

  get('removeModel').onclick=()=>void run(async()=>{
    if(current && !used.has(current.id) && confirm('Remover '+current.meta.name+' da biblioteca?')){
      await apply([],current.id);
      status('Modelo removido.');
    }
  });
  get('modelClose').onclick=()=>dialog.close();
  syncLibraryFilter('');
  select();
  status('GLB estático com PNG ou JPEG incorporado. Até 16 MiB por modelo. Bibliotecas organizam sem duplicar GLBs.');
  list();
  dialog.showModal();
}
