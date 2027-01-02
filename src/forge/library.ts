import { materials, validScales, type TileScale } from './catalog.ts';
import { palettes, type Surface } from './terrain.ts';

import { importTexture } from './importer.ts';
import { textureCanvas, verifyTextures, validCustom, type Custom } from './custom.ts';

const key='world-forge.palette.v1';
const surfaces=Object.keys(palettes) as Surface[];
const labels={ground:'Solo',cliff:'Escarpas',ramp:'Rampas'};
export type Config={visible:Record<Surface,string[]>;scales:TileScale[]};

export function defaults():Config {
  const original=materials.slice(0,9).map(m=>m.id);
  return {visible:{ground:original.slice(0,3),cliff:original.slice(3),ramp:original},scales:[]};
}

export function restoreLibrary(storage?:Pick<Storage,"getItem">):Config {
  try {
    const data=JSON.parse((storage??localStorage).getItem(key)??'null');
    if(validScales(data?.scales) && surfaces.every(surface=>{
      const ids=data.visible?.[surface];
      return Array.isArray(ids) && ids.length && ids.length===new Set(ids).size &&
        ids.every(id=>palettes[surface].includes(id));
    })) return data;
  } catch { /* Armazenamento bloqueado ou versão incompatível. */ }
  return defaults();
}

export function saveLibrary(storage:Pick<Storage,"setItem">,config:Config) {
  if(surfaces.some(surface=>!config.visible[surface].length))
    throw Error('Mantenha pelo menos um material por superfície.');
  if(!validScales(config.scales)) throw Error('Use escalas entre 0,25 e 4.');
  storage.setItem(key,JSON.stringify(config));
}

type Snapshot={items:Custom[];config:Config;catalogIds?:string[]};

// O ID depende dos pixels. Mapas e perfis antigos podem já conter o mesmo material.
export function includeCatalog(config:Config, items:Custom[], catalog:Custom[], configured:string[]=[]){
  const known=new Set(items.map(item=>item.id));
  for(const item of catalog){
    if(known.has(item.id)) continue;
    known.add(item.id);
    items.push(item);
    if(configured.includes(item.id)) continue;
    for(const surface of item.targets??surfaces){
      const ids=config.visible[surface];
      if(!ids.includes(item.id)) ids.push(item.id);
    }
  }
}

export async function loadCatalog(url:string):Promise<Custom[]> {
  const response=await fetch(url);
  if(!response.ok) throw Error('Catálogo indisponível.');
  const items:Custom[]=await response.json();
  if(!Array.isArray(items) || !items.every(item=>validCustom([item]) && item.license==='CC0'))
    throw Error('Catálogo inválido.');
  await verifyTextures(items);
  return items;
}

export function database(save?:Snapshot):Promise<Snapshot|undefined>{
  return snapshot<Snapshot>('world-forge-materials',save);
}
export function snapshot<T>(name:string,save?:T):Promise<T|undefined>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('library');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('library',save?'readwrite':'readonly');
      const store=tx.objectStore('library');
      const op=save?store.put(save,'current'):store.get('current');
      tx.oncomplete=()=>{db.close();resolve(save??op.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}

export async function readSnapshot(){
  const snapshot=await database();
  if(snapshot){
    if(!Array.isArray(snapshot.items) || !snapshot.items.every(m=>validCustom([m])))
      throw Error('Biblioteca inválida.');
    await verifyTextures(snapshot.items);
  }
  return snapshot;
}

export function searchLibrary(query:string,group:string,extra:Custom[]=[]) {
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const name=normalize(query.trim());
  return [...materials,...extra].filter(m=>(!group || m.group===group) && normalize(m.name).includes(name));
}

export function manageLibrary(config:Config, scales:TileScale[], image:(id:string)=>string,
  apply:(next:Config,items:Custom[])=>Promise<void>,items:Custom[],protectedIds:Set<string>,catalogIds:Set<string>) {
  let extra=[...items];
  const previews=new Map<string,string>();
  const panel=document.querySelector<HTMLDialogElement>('#library')!;
  const filter=panel.querySelector('select')!;
  const query=panel.querySelector<HTMLInputElement>('input[type=search]')!;
  const list=panel.querySelector('section')!;
  const message=panel.querySelector('output')!;
  let draft={visible:structuredClone(config.visible),scales:[...scales]};
  filter.replaceChildren(new Option('Todas as categorias',''));
  for(const group of new Set(materials.map(m=>m.group))) filter.add(new Option(group,group));
  query.value=filter.value='';
  message.textContent='';
  function render(){
    list.replaceChildren();
    for(const item of searchLibrary(query.value,filter.value,extra)){
      const {id,name}=item;
      const row=document.createElement('div');
      const title=document.createElement('strong');
      title.textContent=name;
      const thumb=new Image();
      if('rgb' in item){
        if(!previews.has(id)) previews.set(id,textureCanvas(item).toDataURL());
        thumb.src=previews.get(id)!;
        const remove=document.createElement('button');
        remove.type='button';
        remove.textContent=catalogIds.has(id)?'Catálogo':protectedIds.has(id)?'Em uso':'Remover';
        remove.disabled=catalogIds.has(id)||protectedIds.has(id);
        remove.onclick=()=>{
          extra=extra.filter(m=>m.id!==id);
          for(const k of surfaces) draft.visible[k]=draft.visible[k].filter(v=>v!==id);
          draft.scales=draft.scales.filter(v=>v.id!==id);
          render();
        };
        const details=document.createElement('small');
        details.textContent=item.origin+' · '+item.license;
        title.append(details,remove);
      } else thumb.src=image(id);
      thumb.alt='';
      row.append(thumb,title);
      for(const surface of surfaces){
        const input=document.createElement('input');
        const ids=draft.visible[surface];
        input.type='checkbox';
        input.disabled=!("rgb" in item) && !palettes[surface].includes(id);
        input.checked=ids.includes(id);
        if(input.disabled) input.title='Disponível para solo e rampas';
        input.setAttribute('aria-label',name+' · '+labels[surface]);
        input.onchange=()=>{
          if(input.checked) ids.push(id);
          else ids.splice(ids.indexOf(id),1);
        };
        row.append(input);
      }
      const field=document.createElement('input');
      field.type='number';
      field.min='0.25';
      field.max='4';
      field.step='any';
      field.value=String(draft.scales.find(m=>m.id===id)?.scale??1);
      field.setAttribute('aria-label','Escala de '+name);
      field.oninput=()=>{
        draft.scales=draft.scales.filter(m=>m.id!==id);
        if(field.valueAsNumber!==1) draft.scales.push({id,scale:field.valueAsNumber});
      };
      row.append(field);
      list.append(row);
    }
    if(!list.childElementCount) list.textContent='Nenhum material encontrado.';
  }
  panel.querySelector<HTMLButtonElement>('button[value=import]')!.onclick=()=>importTexture((item,scale,targets)=>{
    const duplicate=extra.find(m=>m.id===item.id);
    if(duplicate) throw Error('Textura já cadastrada como '+duplicate.name+'.');
    extra.unshift(item);
    for(const k of targets) draft.visible[k].push(item.id);
    if(scale!==1) draft.scales.push({id:item.id,scale});
    query.value=filter.value='';
    render();
    list.scrollTop=0;
    message.textContent='Use Aplicar para salvar a importação.';
  });
  query.oninput=filter.onchange=render;
  panel.querySelector<HTMLButtonElement>('button[value=stored]')!.onclick=()=>{
    draft.scales=config.scales.filter(s=>!s.id.startsWith('tex-')||extra.some(m=>m.id===s.id));
    message.textContent='Escalas da biblioteca carregadas. Use Aplicar para atualizar o mapa.';
    render();
  };
  panel.querySelector('form')!.onsubmit=e=>e.preventDefault();
  panel.querySelector<HTMLButtonElement>('button[value=cancel]')!.onclick=()=>panel.close();
  panel.querySelector<HTMLButtonElement>('button[value=reset]')!.onclick=()=>{
    draft=defaults();
    query.value=filter.value='';
    message.textContent='';
    render();
  };
  panel.querySelector<HTMLButtonElement>('button[value=apply]')!.onclick=async()=>{
    try {
      if(surfaces.some(s=>!draft.visible[s].length)) throw Error('Mantenha um material por superfície.');
      if(!validScales(draft.scales,extra)) throw Error('Revise as escalas de 0,25 a 4.');
      panel.inert=true;
      const selected=extra.map(item=>({...item,targets:surfaces.filter(s=>draft.visible[s].includes(item.id))}));
      await apply(draft,selected);
      panel.close();
    } catch(e) { message.textContent=e instanceof Error?e.message:'Falha ao salvar a biblioteca.'; }
    finally { panel.inert=false; }
  };
  render();
  panel.showModal();
  query.focus();
}
