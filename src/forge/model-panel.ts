import {portable,importLibrary,download,planImportedLibraries,storeModels,type Archive} from './model-package.ts';
import type {Editor} from './edit.ts';
import type {View} from './view.ts';
import {published} from './catalog.ts';
import {
  cloneLibraries,createLibraryIn,librariesForSection,librariesOfModel,modelLibraries,
  removeLibraryIn,renameLibraryIn,setModelLibrariesIn,suggestLibraryNameFromFile,
  UNASSIGNED_SUBGROUP,type ModelLibrary,type ModelSection,
} from './model-libraries.ts';
import {readModel,register,resolveScope,models,unregister,metadata,type CustomModel,type Metadata} from './models.ts';
import {limit,requireModel} from './glb.ts';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const UNASSIGNED_FILTER='__unassigned__';

export function manageModels(section:Metadata['section'],view:View,editor:Editor,refresh:()=>void){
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

  async function apply(next:CustomModel[],remove?:string,nextLibraries?:ModelLibrary[],keepFilter?:string){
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
    refresh();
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
    await apply([],undefined,next,renamed.id);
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
    await apply([],undefined,nextLibs);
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
    const archive=JSON.parse(await file.text()) as Archive;
    let fallbackName:string|undefined;
    if(!archive.library && !archive.libraries?.length){
      const suggested=suggestLibraryNameFromFile(file.name);
      const chosen=prompt('Biblioteca sem metadados de nome. Confirme o nome da subcategoria:',suggested);
      if(chosen===null) return;
      fallbackName=chosen.trim() || suggested;
    }
    const added=await importLibrary(archive);
    const beforeIds=new Set(modelLibraries.keys());
    const nextLibs=planImportedLibraries(archive,fallbackName);
    const importedIds=new Set(archive.entries.map(e=>e.id));
    const focusLib=nextLibs.find(l=>!beforeIds.has(l.id))
      ??nextLibs.find(l=>l.modelIds.some(id=>importedIds.has(id)));
    await apply(added,undefined,nextLibs,focusLib?.id);
    const reused=archive.entries.length-added.length;
    const libNote=focusLib?` Subcategoria "${focusLib.name}" pronta no catálogo.`:'';
    status(`${added.length} modelo(s) adicionado(s), ${reused} já existente(s) preservado(s).${libNote}`);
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
    const incoming=new Map<string,CustomModel>();
    for(const f of batch){
      status('Verificando '+f.name+'…');
      const model=await readModel(await f.arrayBuffer(),f.name.slice(0,-4),section);
      if(!models.has(model.id)) incoming.set(model.id,model);
    }
    await apply([...incoming.values()]);
    status(incoming.size+' modelo(s) importado(s) em '+UNASSIGNED_SUBGROUP+'. Duplicatas ignoradas.'+
      (current?.restricted?' Uso privado/projeto. Redistribuição independente bloqueada.':''));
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
