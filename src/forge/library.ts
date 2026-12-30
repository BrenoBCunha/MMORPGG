import { materials, validScales, type TileScale } from './catalog.ts';
import { palettes, type Surface } from './terrain.ts';

const key='world-forge.palette.v1';
const surfaces=Object.keys(palettes) as Surface[];
const labels={ground:'Solo',cliff:'Escarpas',ramp:'Rampas'};
type Config={visible:Record<Surface,string[]>;scales:TileScale[]};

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

export function searchLibrary(query:string,group:string) {
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const name=normalize(query.trim());
  return materials.filter(m=>(!group || m.group===group) && normalize(m.name).includes(name));
}

export function manageLibrary(config:Config, scales:TileScale[], image:(id:string)=>string,
  apply:(next:Config)=>void) {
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
    for(const item of searchLibrary(query.value,filter.value)){
      const {id,name}=item;
      const row=document.createElement('div');
      const thumb=new Image();
      thumb.src=image(id);
      thumb.alt='';
      const title=document.createElement('strong');
      title.textContent=name;
      row.append(thumb,title);
      for(const surface of surfaces){
        const input=document.createElement('input');
        const ids=draft.visible[surface];
        input.type='checkbox';
        input.disabled=!palettes[surface].includes(id);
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
  query.oninput=filter.onchange=render;
  panel.querySelector<HTMLButtonElement>('button[value=stored]')!.onclick=()=>{
    draft.scales=[...config.scales];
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
  panel.querySelector<HTMLButtonElement>('button[value=apply]')!.onclick=()=>{
    try {
      apply(draft);
      panel.close();
    } catch(e) { message.textContent=e instanceof Error?e.message:'Falha ao salvar a biblioteca.'; }
  };
  render();
  panel.showModal();
  query.focus();
}
