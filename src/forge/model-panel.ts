import {portable,importLibrary,download,storeModels} from './model-package.ts';
import type {Editor} from './edit.ts';
import type {View} from './view.ts';
import {published} from './catalog.ts';
import {readModel,register,resolveScope,models,unregister,metadata,type CustomModel,type Metadata} from './models.ts';
import {limit,requireModel} from './glb.ts';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export function manageModels(section:Metadata['section'],view:View,editor:Editor,refresh:()=>void){
  const dialog=get<HTMLDialogElement>('modelLibrary'),form=get<HTMLFormElement>('modelEdit');
  const search=get<HTMLInputElement>('modelSearch'),files=get<HTMLInputElement>('modelFiles');
  const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
  const used=new Set([editor.map.source,...editor.undoStack,...editor.redoStack].flatMap(s=>s.objects.map(o=>o.asset)));
  const status=(message:string)=>{get('modelStatus').textContent=message;};
  let current:CustomModel|undefined;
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
    update();
  }
  function list(){
    const target=get('modelList');
    target.replaceChildren();
    const q=search.value.toLocaleLowerCase().trim();
    for(const model of models.values()){
      const {name,author,origin,section}=model.meta;
      if(!(name+' '+author+' '+origin).toLocaleLowerCase().includes(q)) continue;
      const b=document.createElement('button'),img=new Image();
      b.onclick=()=>select(model);
      b.append(img,name+' · '+(section==='rock'?'Rochas':'Objetos'));
      target.append(b);
      void view.models.thumbnail(published.get(model.id)!).then((url?:string)=>{if(url) img.src=url;});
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
  async function apply(next:CustomModel[],remove?:string){
    for(const model of next) requireModel(Math.max(...model.size)*model.meta.factor<=128,'Dimensão acima de 128 m.');
    if(next.length || remove) await storeModels(next,remove);
    view.models.sync(editor.map,undefined);
    if(remove) unregister(remove);
    for(const model of next){
      view.models.thumbnails.delete(model.id);
      register(model);
    }
    if(remove) view.models.thumbnails.delete(remove);
    search.value='';
    refresh();
    list();
    select(next[0]);
  }
  search.value='';
  search.oninput=list;
  get('exportModels').onclick=()=>void run(async()=>{
    const allowed=[...models.values()].filter(m=>m.meta.share && !m.restricted && resolveScope(m.meta,'',m.restricted)==='cc0');
    requireModel(allowed.length,'Nenhum modelo CC0 com redistribuição independente autorizada.');
    download(await portable(allowed),'biblioteca-modelos');
    status(allowed.length+' modelo(s) CC0 exportado(s). '+(models.size-allowed.length)+' restrito(s)/projeto omitido(s).');
  });
  const library=get<HTMLInputElement>('libraryFile');
  get('importModels').onclick=()=>library.click();
  library.onchange=()=>void run(async()=>{
    const file=library.files?.[0];
    library.value='';
    requireModel(file && file.size<=140*1024*1024,'Biblioteca acima de 140 MiB.');
    const added=await importLibrary(JSON.parse(await file.text()));
    await apply(added);
    status(added.length+' modelo(s) adicionado(s). Modelos locais preservados.');
  });
  form.oninput=update;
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
    status(incoming.size+' modelo(s) importado(s). Duplicatas ignoradas.'+
      (current?.restricted?' Uso privado. Redistribuição bloqueada.':''));
  });
  form.onsubmit=e=>{
    e.preventDefault();
    void run(async()=>{
      if(!current) return;
      const rock=field('section').value==='rock';
      const meta=metadata({section:rock?'rock':'prop',name:field('title').value.trim(),origin:field('origin').value.trim(),
        license:field('license').value.trim(),author:field('author').value.trim(),factor:field('factor').valueAsNumber,
        yaw:field('yaw').valueAsNumber,pitch:rock?field('pitch').valueAsNumber:0,roll:rock?field('roll').valueAsNumber:0,
        decorative:field('decorative').checked,share:field('share').checked,
        ...(current.meta.scope?{scope:current.meta.scope}:{})},current.restricted);
      await apply([{...current,meta}]);
      status('Propriedades salvas. Orientação e colisão iniciais valem para novas implantações.');
    });
  };
  get('removeModel').onclick=()=>void run(async()=>{
    if(current && !used.has(current.id) && confirm('Remover '+current.meta.name+' da biblioteca?')){
      await apply([],current.id);
      status('Modelo removido.');
    }
  });
  get('modelClose').onclick=()=>dialog.close();
  select();
  status('GLB estático com PNG ou JPEG incorporado. Até 16 MiB por modelo.');
  list();
  dialog.showModal();
}
