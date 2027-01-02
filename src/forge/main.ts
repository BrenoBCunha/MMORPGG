import './ui.css';
import {restoreModels,openPackage,storeModels,portableMap,download} from './model-package.ts';
import {usedModels,register,type CustomModel} from './models.ts';
import {manageModels} from './model-panel.ts';
import './icons.ts';
import { Editor, Stroke, brushMeters, type BrushShape, paintBox, cell, rampAt, snapRamp, withRamp, type Point, type Tool } from './edit.ts';
import { compileRegion, createRegion, serializeRegion, sizes, type CompiledRegion } from './region.ts';
import { snapDiagonal, defaultTransitions, type Transitions, levels, materialAt, names, palettes, wallAt, type Surface } from './terrain.ts';
import { capacity, compact, textureCanvas, verifyTextures, type Custom } from './custom.ts';
import { manageLibrary, restoreLibrary, readSnapshot, database, includeCatalog, loadCatalog } from './library.ts';
import { materials } from './catalog.ts';
import { anchorRamp } from './ramp.ts';
import { cellKey } from './contours.ts';
import { CatalogPanel } from './catalog-panel.ts';
import { isEditableField, shouldTriggerDuplicateShortcut } from './transform.ts';
import { View } from './view.ts';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id:string) => el<HTMLButtonElement>(id);
const buttons = (selector:string) => document.querySelectorAll<HTMLButtonElement>(selector);
const pressed = (b:HTMLElement,value:boolean) => b.setAttribute('aria-pressed',String(value));
const help: Record<Tool,string> = {
  catalog:'Escolha um recurso.',
  material:'Arraste para pintar. Alt + clique copia o material da superfície escolhida.',
  select:'Clique para consultar uma célula ou arraste para selecionar elementos. Shift adiciona.',
  raise:'Eleve 3 m por gesto. Clique ou arraste e solte para aplicar.',
  lower:'Rebaixe 3 m por gesto. Clique ou arraste e solte para aplicar.',
  paint:'Aplique a cota escolhida. As cotas vão de −6 a 18 m.',
  ramp:'Clique na borda do patamar. A faixa dourada indica a descida até o terreno inferior.',
  remove:'Clique sobre uma rampa para recuperar a escarpa original.',
};
let view: View;
let panel:CatalogPanel;
let editor: Editor;
let tool: Tool = 'select', axis: 'x'|'z'|'diagonal' = 'x', altitude = 3;
let mode:Surface='ground';
let meters=1;
let shape:BrushShape='square';
let library=restoreLibrary();
let imported:Custom[]=[];
const catalogIds=new Set<string>();
const materialName=(id:string)=>names[id]??imported.find(m=>m.id===id)?.name??id;
function mergeItems(items:Custom[]){
  includeCatalog(library,imported,items);
}
async function initialize(){
  document.body.inert=true;
  let configured:string[]=[];
  try {
    const snapshot=await readSnapshot();
    if(snapshot){
      library=snapshot.config;
      imported=snapshot.items;
      configured=snapshot.catalogIds??[];
    }
  } catch {notice('Biblioteca local indisponível.');}
  try {
    const catalog=await loadCatalog(import.meta.env.BASE_URL+'forge/cc0.json');
    for(const item of catalog) catalogIds.add(item.id);
    includeCatalog(library,imported,catalog,configured);
  } catch {notice('Catálogo CC0 indisponível.');}
  let failure='';
  try {await restoreModels();} catch(e){failure='Biblioteca de modelos indisponível. '+String(e);}
  await replace(example);
  if(failure) notice(failure,true);
}
const choices={ground:'grass',cliff:'a',ramp:'earth'};
let selected: Point|undefined;
let cursor: Point|undefined;
let stroke: Stroke|undefined;
let pan: Point|undefined;
let pointer: number|undefined;
let loading = false;
let timer = 0;
const width = el<HTMLInputElement>('width');
const test = el('test');
const dimension = el<HTMLSelectElement>('dimension');
const file = el<HTMLInputElement>('input');
const dialog = (id:string) => el<HTMLDialogElement>(id);
const busy = () => loading || pointer !== undefined || !test.hidden;

function notice(message='',persist=false) {
  clearTimeout(timer);
  el('notice').textContent=message;
  if(!persist && message) timer=window.setTimeout(()=>notice(),5000);
}
function error(reason:unknown) {
  notice(reason instanceof Error ? reason.message : 'Operação inválida.');
}
const blendKeys=['softness','irregularity'] as const;
function showTransitions(values:Transitions) {
  for(const key of blendKeys) {
    const input=el<HTMLInputElement>(key);
    input.value=String(values[key]);
    input.setAttribute('aria-valuetext',values[key]+'%');
    el(key+'Value').textContent=values[key]+'%';
  }
}
function info() {
  el<HTMLSelectElement>('contours').value=editor.map.source.contours??'square';
  showTransitions(editor.map.source.transitions??defaultTransitions);
  const {source}=editor.map;
  el('name').textContent=source.name;
  el('size').textContent=`${source.size} × ${source.size} m`;
  el('count').textContent=String(source.ramps.length);
  el('dirty').textContent=editor.dirty?'Não salvo':'';
  document.title=(editor.dirty?'* ':'')+source.name+' · World Forge';
  button('undo').disabled=!editor.undoStack.length;
  button('redo').disabled=!editor.redoStack.length;
  button('spawn').disabled=!selected;
  el('cell').textContent=selected ?
    `X ${selected.x.toFixed(2)}　Z ${selected.z.toFixed(2)} · ${levelAt(selected)} m` :
    'Nenhuma célula selecionada';
}
function levelAt(p:Point) {
  const s=editor.map.source;
  const i=Math.floor((p.x+s.size/2)/4),j=Math.floor((p.z+s.size/2)/4);
  return s.levels[j]![i]!;
}
function thumbnail(id:string) {
  const custom=imported.find(m=>m.id===id);
  if(custom) return textureCanvas(custom).toDataURL();
  const ref=materials.find(m=>m.id===id)!;
  return ref.category==='ground'?thumbnails[id]!:import.meta.env.BASE_URL+ref.file;
}
function palette() {
  const list=el('swatches');
  list.replaceChildren();
  const ids=library.visible[mode];
  if(!ids.includes(choices[mode])) choices[mode]=ids[0]!;
  for(const id of palettes[mode].concat(imported.map(m=>m.id))) {
    if(!ids.includes(id)) continue;
    const b=document.createElement('button');
    const img=new Image();
    img.src=thumbnail(id);
    img.alt='';
    b.value=id;
    b.title=materialName(id);
    b.append(img,b.title);
    b.onclick=()=>{choices[mode]=id;properties();};
    list.append(b);
  }
}
const thumbnails:Record<string,string>={};

function properties() {
  for(const b of buttons('[data-mode]')) pressed(b,b.dataset.mode===mode);
  for(const b of buttons('#swatches button')) pressed(b,b.value===choices[mode]);
  el('palette').hidden=tool!=='material';
  el('transitions').hidden=mode==='cliff';
  for(const b of buttons('[data-tool]')) {
    const active=b.dataset.tool===tool;
    pressed(b,active);
    if(active) el('tool').textContent=b.title;
  }
  for(const b of buttons('[data-axis]')) pressed(b,b.dataset.axis===axis);
  for(const b of buttons('#levels button')) pressed(b,Number(b.value)===altitude);
  el('help').textContent=tool==='ramp' && axis==='diagonal'
    ?'Contorno B · Aponte para a escarpa diagonal de 3 m. Clique para confirmar a prévia.'
    :help[tool];
  el('brush').hidden=!['raise','lower','paint','material'].includes(tool);
  el('orientation').hidden=tool!=='ramp';
  el('paint').hidden=tool!=='paint';
  el('selection').hidden=tool!=='select';
  const metric=tool==='material' && mode!=='cliff';
  width.hidden=metric;
  el('shapes').hidden=!metric;
  for(const b of buttons('[data-shape]')) pressed(b,b.dataset.shape===shape);
  el('meters').hidden=!metric;
  for(const b of buttons('#meters button')) {
    pressed(b,Number(b.value)===meters);
    b.title=shape==='circle'?'Ø '+b.value+' m':b.value+' × '+b.value+' m';
    b.setAttribute('aria-label',b.title);
  }
  el('brushSize').textContent=metric ? (shape==='circle'?'Ø '+meters+' m':meters+' × '+meters+' m') :
    tool==='material' ? width.value+' × '+width.value+' segmentos' : width.value+' × '+width.value+' células';
  pressed(button('top'),view.top);
  pressed(button('iso'),!view.top);
  pressed(button('grid'),view.grid.value);
  pressed(button('blocks'),view.blocks);
  pressed(button('heights'),view.heights);
  view.highlight();
  panel.sync(editor.map,tool==='catalog');
}

async function example(file='experimental',incoming:CustomModel[]=[]) {
  const response=await fetch(import.meta.env.BASE_URL+'regions/'+file+'.json');
  if(!response.ok) throw Error('Não foi possível abrir o mapa de exemplo.');
  return openPackage(await response.text(),incoming);
}
async function replace(read:()=>Promise<CompiledRegion>,incoming:CustomModel[]=[]) {
  if(busy()) return;
  loading=true;
  document.body.inert=true;
  notice('Carregando terreno…',true);
  try {
    const next=await read();
    next.source=compact(next.source);
    if(editor?.dirty && !confirm('Descartar as alterações não salvas e substituir o mapa?')) {
      notice();
      return;
    }
    await verifyTextures(next.source.custom);
    if(incoming.length) await storeModels(incoming);
    for(const model of incoming) register(model);
    await view.load(next);
    mergeItems(next.source.custom??[]);
    editor=new Editor(next);
    if(incoming.length){
      delete el('choicesAsset').dataset.key;
      delete el('filterSubgroup').dataset.sig;
    }
    if(!thumbnails.grass) {
      Object.assign(thumbnails,await view.previews());
    }
    palette();
    tool='select';
    selected=undefined;
    info();
    properties();
    status();
    notice();
  } catch(e) {
    notice('Não foi possível abrir o mapa. '+(e instanceof Error?e.message:''),!editor);
  } finally {
    document.body.inert=false;
    loading=false;
  }
}

function change(action:()=>void) {
  view.cancelPreview();
  try {
    action();
    view.update(editor.map);
    panel.sync(editor.map,tool==='catalog');
    view.highlight();
    info();
    status();
    notice();
    return true;
  } catch(e) {
    view.paint(editor.map.source);
    view.annotate();
    error(e);
    return false;
  }
}

function status(p?:Point) {
  const {region,field}=editor.map;
  const source=stroke?.draft??editor.map.source;
  const walk=p && region.navigation.isWalkable(p);
  el('coords').textContent=p?`X ${p.x.toFixed(2)}　 Z ${p.z.toFixed(2)}`:'X —　 Z —';
  el('alt').textContent=p?`Altitude ${field.height(p.x,p.z).toFixed(2)} m · Cota ${levelAt(p)} m`:'Altitude —';
  el('walk').textContent=p?(walk?'Transitável':'Bloqueado'):'';
  el('walk').style.color=walk?'#83dbc1':'#ff997f';
  const surface= p && rampAt(source,p,editor.map.base) ? 'ramp' : p && field.slope(p.x,p.z)>0 ? 'cliff' : 'ground';
  const id=p && materialAt(source,surface,p,editor.map.walls,editor.map.base);
  const label={ground:'Solo',cliff:'Escarpa',ramp:'Rampa'};
  el('material').textContent=id ? label[surface]+' · '+materialName(id) : 'Terreno';
  const sample=p && materialAt(source,mode,p,editor.map.walls,editor.map.base);
  el('sample').textContent='Sob o cursor · '+(sample ? materialName(sample) : '—');
}

function candidate(p:Point){
  const {source,base,walls}=editor.map;
  return axis==='diagonal'?snapDiagonal(base??walls,p):anchorRamp(source,snapRamp(p,axis));
}

function hover(p?:Point) {
  cursor=p;
  status(p);
  if(tool==='catalog'){panel.hover(p);return;}
  if(!p) {view.highlight(); if(stroke) stroke.previous=undefined; return;}
  if(tool==='ramp' || tool==='remove') {
    const r=tool==='ramp'?candidate(p):rampAt(editor.map.source,p,editor.map.base);
    if(tool==='ramp' && axis==='diagonal'){
      if(r) view.previewDiagonal(r,()=>editor.prepare(withRamp(editor.map.source,r,false)));
      else view.highlight();
      return;
    }
    if(r) {view.highlightRamp(r); return;}
  }
  if(tool==='material' && mode!=='cliff') {
    const circle=shape==='circle';
    view.highlight(circle?{...p,width:meters,depth:meters}:paintBox(p,meters),mode,circle);
    if(stroke?.color(p,mode,choices[mode],meters,shape)) {
      view.paint(stroke.draft);
      status(p);
    }
    return;
  }
  const c=cell(p);
  const d=el('brush').hidden?4:4*Number(width.value);
  view.highlight({...c,width:d,depth:d});
  if(tool==='material') {
    const w=wallAt(editor.map.walls,p);
    const projection=editor.map.walls.cells.get(cellKey(Math.floor(p.x),Math.floor(p.z)))?.projection;
    if(w && projection && projection>=3)
      view.highlight({...w,width:d,depth:Math.SQRT2},projection===3?'falling':'rising');
    else if(w) view.highlight({...w,width:w.axis==='x'?2:d,depth:w.axis==='z'?2:d});
    if(stroke?.color(p,mode,choices[mode],Number(width.value))) view.paint(stroke.draft);
  }
  if(stroke && (tool==='raise'||tool==='lower'||tool==='paint')) {
    const points=stroke.apply(c,tool,Number(width.value),altitude);
    if(points.length) view.preview(points);
  }
}
let anchor:{x:number;y:number}|undefined;
function marquee(e:PointerEvent){
  if(!anchor) return;
  const p=view.screenPoint(e),w=Math.abs(anchor.x-p.x),h=Math.abs(anchor.y-p.y);
  view.marquee=Math.max(w,h)<4?undefined:{x:Math.min(anchor.x,p.x),y:Math.min(anchor.y,p.y),w,h};
  view.drawGuides();
}
function finish(cancel=false) {
  if(anchor){
    anchor=undefined;
    view.marquee=undefined;
    view.drawGuides();
  }
  const drawing=stroke;
  stroke=undefined;
  pan=undefined;
  pointer=undefined;
  if(panel.brush.drawing) panel.finishBrush(cancel);
  if(!drawing) return;
  if(cancel || !drawing.changed) {
    if(tool==='material') {
      view.paint(editor.map.source);
      if(!cancel) notice('Nenhuma alteração. Confira o material e a superfície escolhida.');
    }
    view.annotate();
    return;
  }
  change(()=>editor.commit(drawing.draft));
}
function bindView() {
  const host=view.host;
  host.oncontextmenu=e=>e.preventDefault();
  host.onwheel=e=>{
    e.preventDefault();
    if(!busy()) view.zoom(Math.exp(Math.sign(e.deltaY)*.14));
  };
  host.onpointerdown=e=>{
    if(busy()) return;
    const p=view.pick(e);
    if(e.button===1 || e.button===2) pan={x:e.clientX,z:e.clientY};
    else if(e.button!==0) return;
    else if(tool==='select' || (tool==='catalog' && panel.selecting)) anchor=view.screenPoint(e);
    else if(!p) return;
    else if(tool==='catalog' && panel.brush.mode) panel.brush.begin(p);
    else if(tool==='catalog' && panel.click(p)) return;
    else if(tool==='material' && e.altKey) {
      const id=materialAt(editor.map.source,mode,p,editor.map.walls,editor.map.base);
      if(id) {
        if(!library.visible[mode].includes(id)){
          notice(materialName(id)+' · Ative em Gerenciar materiais para pintar.');
          return;
        }
        choices[mode]=id;
        properties();
        notice('Material selecionado · '+materialName(id));
      }
      else notice('Nenhuma superfície deste tipo sob o cursor.');
      return;
    }
    else if(tool==='ramp' || tool==='remove') {
      const s=editor.map.source;
      const r=tool==='ramp'?candidate(p):rampAt(s,p);
      if(r) change(()=>editor.commit(withRamp(s,r,tool==='remove')));
      else notice(tool==='ramp'?'Selecione uma escarpa diagonal no contorno B.':'Nenhuma rampa neste ponto.');
      return;
    } else {
      const s=editor.map.source;
      const id=choices[mode];
      const item=tool==='material' && imported.find(m=>m.id===id);
      if(item && !s.custom?.some(m=>m.id===id)){
        if((s.custom?.length??0)>=capacity){
          notice('Limite de 24 texturas personalizadas por mapa.');
          return;
        }
        const scale=library.scales.find(m=>m.id===id);
        stroke=new Stroke({...s,custom:[...s.custom??[],item],
          scales:scale?[...s.scales??[],scale]:s.scales});
      } else stroke=new Stroke(s);
    }
    pointer=e.pointerId;
    host.setPointerCapture(pointer);
    if(!pan && !anchor) hover(p);
  };
  host.onpointermove=e=>{
    if(loading || !editor || (pointer!==undefined && pointer!==e.pointerId)) return;
    if(anchor) return marquee(e);
    if(pan) {
      view.pan(e.clientX-pan.x,e.clientY-pan.z);
      pan={x:e.clientX,z:e.clientY};
    } else hover(view.pick(e));
  };
  host.onpointerup=e=>{
    if(pointer!==e.pointerId) return;
    if(anchor){
      marquee(e);
      const p=view.pick(e);
      if(view.marquee || e.shiftKey){
        selected=undefined;
        view.select();
        panel.rectangle(e.shiftKey,p);
      }else if(!p) panel.cancel();
      else if(!panel.click(p)){
        selected={x:p.x,z:p.z};
        view.select(cell(p));
        hover(p);
      }
      info();
    }
    if(stroke || panel.brush.drawing) hover(view.pick(e));
    finish();
  };
  host.onlostpointercapture=host.onpointercancel=e=>{ if(e.pointerId===pointer) finish(true); };
  host.onpointerleave=()=>{ if(editor && pointer===undefined) hover(); };
  window.addEventListener('blur',()=>finish(true));
}

function save() {
  try {
    const source=editor.map.source;
    const link=document.createElement('a');
    link.download=source.id.replace(/[^a-z0-9_-]/gi,'_')+'.json';
    link.href=URL.createObjectURL(new Blob([serializeRegion(source)],{type:'application/json'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    editor.saved=source;
    info();
    notice('Download do JSON iniciado.');
  } catch(e) { error(e); }
}
function play() {
  try {
    const key=crypto.randomUUID();
    const frame=Object.assign(document.createElement('iframe'),{forgeMap:serializeRegion(editor.map.source),forgeModels:usedModels(editor.map.source.objects)});
    frame.title='Teste jogável';
    frame.src='./index.html?forgeTest='+key;
    frame.onload=()=>frame.focus();
    test.hidden=false;
    test.append(frame);
    button('back').onclick=()=>{
      frame.remove();
      frame.forgeMap='';
      test.hidden=true;
      view.draw();
    };
  } catch(e) { error(e); }
}

function setup() {
  const contours=el<HTMLSelectElement>('contours');
  contours.onchange=()=>{
    change(()=>editor.commit({...editor.map.source,contours:contours.value==='diagonal'?'diagonal':'square'}));
    info();
  };
  button('manage').onclick=()=>{
    const source=editor.map.source;
    const used=new Set([source,...editor.undoStack,...editor.redoStack].flatMap(s=>s.custom?.map(m=>m.id)??[]));
    const active=(id:string)=>!id.startsWith('tex-') || source.custom?.some(m=>m.id===id);
    const initial=[...source.scales??[],...library.scales.filter(s=>!active(s.id))];
    manageLibrary(library,initial,thumbnail,async(next,items)=>{
      const scales=next.scales.filter(m=>active(m.id));
      const changed=JSON.stringify(source.scales??[])!==JSON.stringify(scales);
      await database({items:items.filter(m=>!catalogIds.has(m.id)),config:next,catalogIds:[...catalogIds]});
      imported=items;
      library=next;
      palette();
      properties();
      if(changed) change(()=>editor.commit({...source,scales:scales.length?scales:undefined}));
      notice('Biblioteca salva.');
    },imported,used,catalogIds);
  };
  for(const key of blendKeys) {
    const input=el<HTMLInputElement>(key);
    const values=()=>({...(editor.map.source.transitions??defaultTransitions),[key]:input.valueAsNumber});
    input.oninput=()=>{
      const next=values();
      showTransitions(next);
      view.previewTransitions(next);
    };
    input.onchange=()=>{
      const source=editor.map.source;
      const next=values();
      if((source.transitions??defaultTransitions)[key]===next[key]) return;
      change(()=>editor.commit({...source,transitions:next}));
    };
  }
  for(const b of buttons('[data-shape]')) b.onclick=()=>{
    shape=b.dataset.shape as BrushShape;
    properties();
  };
  for(const size of sizes) dimension.add(new Option(`${size} × ${size} m`,String(size)));
  dimension.value='128';
  for(const b of buttons('[data-mode]')) b.onclick=()=>{
    mode=b.dataset.mode as Surface;
    palette();
    properties();
  };
  for(const side of brushMeters) {
    const b=document.createElement('button');
    b.textContent=b.value=String(side);
    b.onclick=()=>{meters=side;properties();};
    el('meters').append(b);
  }
  for(const h of levels) {
    const b=document.createElement('button');
    b.textContent=b.value=String(h);
    b.onclick=()=>{ altitude=h; properties(); };
    el('levels').append(b);
  }
  for(const b of buttons('[data-tool]')) b.onclick=()=>{
    if(busy()) return;
    tool=b.dataset.tool as Tool;
    properties();
  };
  for(const b of buttons('[data-axis]')) b.onclick=()=>{axis=b.dataset.axis==='diagonal'?'diagonal':b.dataset.axis==='x'?'x':'z';properties();};
  width.oninput=properties;
  button('spawn').onclick=()=>{
    if(!selected) return;
    const s=editor.map.source;
    const spawns=s.spawns.map(p=>p.id===s.start?{...p,...selected}:p);
    change(()=>editor.commit({...s,spawns}));
  };
  for(const id of ['iso','top']) button(id).onclick=()=>{
    view.top=id==='top';
    view.annotate();
    properties();
    view.draw();
  };
  button('grid').onclick=()=>{view.grid.value=!view.grid.value;properties();};
  for(const key of ['blocks','heights'] as const) button(key).onclick=()=>{
    view[key]=!view[key];
    properties();
    view.annotate();
  };
  button('fit').onclick=()=>view.fit();
  button('in').onclick=()=>view.zoom(.8);
  button('out').onclick=()=>view.zoom(1.25);
  button('new').onclick=()=>dialog('create').showModal();
  button('manageModels').onclick=()=>manageModels(panel.modelSection,view,editor,focus=>panel.reloadModels(focus));
  button('open').onclick=()=>dialog('load').showModal();
  for(const b of buttons('[data-close]')) b.onclick=()=>b.closest('dialog')!.close();
  el('form').onsubmit=e=>{
    e.preventDefault();
    const name=el<HTMLInputElement>('title').value.trim();
    if(!name) {el<HTMLInputElement>('title').focus();return;}
    dialog('create').close();
    void replace(async()=>{
      const s=createRegion(Number(dimension.value));
      if(library.scales.length) s.scales=library.scales.filter(m=>!m.id.startsWith("tex-"));
      s.name=name;
      // Fora do cruzamento de quatro células, inclusive no mapa mínimo.
      s.spawns[0] = {...s.spawns[0]!,x:2,z:2};
      s.id=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
      return compileRegion(s);
    });
  };
  button('file').onclick=()=>file.click();
  file.onchange=()=>{
    const f=file.files?.[0];
    if(!f) return;
    dialog('load').close();
    file.value='';
    const incoming:CustomModel[]=[];
    void replace(async()=>{
      if(f.size>160*1024*1024) throw Error('Mapa acima de 160 MiB.');
      return openPackage(await f.text(),incoming);
    },incoming);
  };
  button('vale').onclick=()=>{ dialog('load').close(); void replace(example); };
  button('diagonals').onclick=()=>{ dialog('load').close(); void replace(()=>example('rampas-r33')); };
  button('demoPipeline').onclick=()=>{
    dialog('load').close();
    const incoming:CustomModel[]=[];
    void replace(()=>example('biblioteca-273e-r31c',incoming),incoming);
  };
  button('demoModels').onclick=()=>{
    dialog('load').close();
    const incoming:CustomModel[]=[];
    void replace(()=>example('modelos-273e-r31',incoming),incoming);
  };
  button('rocks').onclick=()=>{dialog('load').close();void replace(()=>example('rochas-273e-r3'));};
  button('decor').onclick=()=>{dialog('load').close();void replace(()=>example('objetos-273e'));};
  button('grove').onclick=()=>{dialog('load').close();void replace(()=>example('bosque-273d'));};
  button('vegetation').onclick=()=>{dialog('load').close();void replace(()=>example('vegetacao-273c'));};
  button('structures').onclick=()=>{dialog('load').close();void replace(()=>example('estruturas-273b'));};
  button('implantation').onclick=()=>{dialog('load').close();void replace(()=>example('implantacao-273a'));};
  button('save').onclick=save;
  button('portable').onclick=async()=>{
    const source=editor.map.source;
    try{
      download(await portableMap(source),source.id+'-portatil');
      editor.saved=source;
      info();
      notice('Mapa portátil exportado.');
    }catch(e){error(e);}
  };
  button('undo').onclick=()=>change(()=>editor.history(false));
  button('redo').onclick=()=>change(()=>editor.history(true));
  button('play').onclick=play;
  window.addEventListener('beforeunload',e=>{
    if(editor?.dirty){e.preventDefault();e.returnValue=true;}
  });
  window.addEventListener('keydown',e=>{
    if(panel.brush.drawing && e.key==='Escape'){finish(true);return;}
    if(anchor && e.key==='Escape'){finish(true);panel.cancel();return;}
    if(!editor || busy() || document.querySelector('dialog[open]')) return;
    if(e.target instanceof HTMLInputElement && e.target.type==='range' && e.key.startsWith('Arrow')) return;
    if(tool==='catalog' && e.key==='Escape'){panel.cancel();return;}
    if(shouldTriggerDuplicateShortcut(e,window.getSelection()?.toString()??'')){
      if(panel.duplicateSelection(cursor)) e.preventDefault();
      return;
    }
    if(isEditableField(e.target)) return;
    if(e.key==='Delete' && view.selection.size){panel.deleteSelection();return;}
    const k=e.key.toLowerCase();
    if(e.ctrlKey || e.metaKey) {
      const id= k==='s'?'save':k==='y'||(k==='z'&&e.shiftKey)?'redo':k==='z'?'undo':null;
      if(id){e.preventDefault();button(id).click();}
    } else if(k==='f'||k==='g') button(k==='f'?'fit':'grid').click();
    else if(/^[1-7]$/.test(k)) buttons('[data-tool]')[Number(k)-1]?.click();
    else if(['arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
      e.preventDefault();
      view.pan(k==='arrowleft'?28:k==='arrowright'?-28:0,k==='arrowup'?28:k==='arrowdown'?-28:0);
    }
  });
  bindView();
}
try {
  view=new View(el('view'),el<HTMLCanvasElement>('mini'));
  panel=new CatalogPanel(view,()=>{
    tool='catalog';
    selected=undefined;
    view.select();
    properties();
  },s=>change(()=>editor.commit(s)));
  setup();
  void initialize();
} catch(e) {
  notice('Falha ao iniciar o World Forge. Confira o suporte ao WebGL. '+String(e),true);
}
