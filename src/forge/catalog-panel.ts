import type {BatchFocus} from './batch-import.ts';
import {PlacementGroup} from './group.ts';
import {BrushPanel} from './brush-panel.ts';
import {defaults} from './models.ts';
import {allowsDetail,catalog,catalogBuckets,published,type Section} from './catalog.ts';
import {footprint,placeObject,placementError,removeObject,type Placement} from './placement.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';
import type {Point} from './terrain.ts';
import {unchanged,degreesToYaw,percentToScale,scaleToPercent,validateTransform,yawToDegrees,YAW_MAX,YAW_MIN,YAW_STEP} from './transform.ts';
import type {View} from './view.ts';

const rockFields=['pitch','roll','offset'] as const;
type Axis='scale'|'yaw'|typeof rockFields[number];
const el=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>el(id) as HTMLInputElement;
const select=(id:string)=>el(id) as HTMLSelectElement;
const buttons=()=>document.querySelectorAll<HTMLButtonElement>('[data-category]');

export class CatalogPanel {
  readonly brush:BrushPanel;
  private section:Section='tree';
  private subgroup='';
  private selected?:string;
  private repeat=false;
  private copying=false;
  private draft?:Placement;
  private group?:PlacementGroup;
  private current=catalog[0]!;
  private active=false;
  private map!:CompiledRegion;
  private view:View;
  private commit:(s:ForgeSource)=>boolean;
  private activate:()=>void;

  constructor(view:View,activate:()=>void,commit:(s:ForgeSource)=>boolean){
    this.view=view;
    this.brush=new BrushPanel(view);
    el('individual').onclick=()=>this.start();
    for(const mode of ['plant','erase'] as const) el(mode).onclick=()=>{
      this.select();
      this.brush.mode=mode;
      this.refresh();
    };
    for(const id of ['moveMany','copyMany']) el(id).onclick=()=>{
      this.stopGroup();
      this.group=new PlacementGroup(this.map,view.selection,id==='copyMany');
      this.refresh();
    };
    el('deleteMany').onclick=()=>this.deleteSelection();
    this.activate=activate;
    this.commit=commit;
    for(const b of buttons()) b.onclick=()=>{
      this.section=b.dataset.category as Section;
      this.subgroup='';
      input('findAsset').value='';
      this.current=catalog.find(m=>m.section===this.section)!;
      this.start();
      activate();
    };
    input('findAsset').oninput=()=>this.list();
    select('filterSubgroup').onchange=()=>{
      this.subgroup=select('filterSubgroup').value;
      this.list();
    };
    el('placeAsset').onclick=()=>this.start();
    el('pickAsset').onclick=()=>this.select();
    el('moveAsset').onclick=()=>this.start(this.object);
    el('copyAsset').onclick=()=>this.start(this.object,true);
    input('decoration').onchange=()=>{
      const p=this.draft??this.object;
      if(!p || !allowsDetail(p.asset)) return;
      const next={...p};
      if(input('decoration').checked) next.decorative=true;
      else delete next.decorative;
      if(this.draft) this.draft=next;
      else this.commit(placeObject(this.map.source,next));
      this.refresh();
    };
    el('deleteAsset').onclick=()=>{
      if(this.object && this.commit(removeObject(this.map.source,this.object.id))) this.select();
    };
    const scaleRange=input('assetScaleRange'),scaleNumber=input('assetScale');
    const yawRange=input('assetYawRange'),yawNumber=input('assetYaw');
    scaleRange.oninput=()=>{
      const pct=scaleRange.valueAsNumber;
      scaleNumber.value=String(pct);
      scaleRange.setAttribute('aria-valuetext',pct+'%');
      this.previewTransform('scale',pct);
    };
    scaleRange.onchange=()=>this.commitTransform('scale',scaleRange.valueAsNumber);
    scaleNumber.oninput=()=>{
      const pct=scaleNumber.valueAsNumber;
      if(percentToScale(pct,100*this.current.minScale,100*this.current.maxScale)===undefined) return;
      scaleRange.value=String(Math.round(pct));
      scaleRange.setAttribute('aria-valuetext',pct+'%');
      this.previewTransform('scale',pct);
    };
    scaleNumber.onchange=()=>this.commitTransform('scale',scaleNumber.valueAsNumber);
    yawRange.oninput=()=>{
      const deg=yawRange.valueAsNumber;
      yawNumber.value=String(deg);
      yawRange.setAttribute('aria-valuetext',deg+'°');
      this.previewTransform('yaw',deg);
    };
    yawRange.onchange=()=>this.commitTransform('yaw',yawRange.valueAsNumber);
    yawNumber.oninput=()=>{
      const deg=yawNumber.valueAsNumber;
      if(degreesToYaw(deg)===undefined) return;
      yawRange.value=String(Math.round(deg));
      yawRange.setAttribute('aria-valuetext',deg+'°');
      this.previewTransform('yaw',deg);
    };
    yawNumber.onchange=()=>this.commitTransform('yaw',yawNumber.valueAsNumber);
    for(const key of rockFields){
      const range=input(key+'Range'),number=input(key);
      range.oninput=()=>{number.value=range.value;this.previewTransform(key,number.valueAsNumber);};
      number.oninput=()=>{range.value=number.value;this.previewTransform(key,number.valueAsNumber);};
      range.onchange=number.onchange=()=>this.commitTransform(key,number.valueAsNumber);
    }
  }
  private get object(){return this.map.source.objects.find(p=>p.id===this.selected);}
  get selecting(){return !this.group && !this.draft && !this.brush.mode;}
  finishBrush(cancel:boolean){this.brush.finish(this.map,this.commit,cancel);}
  private stopGroup(){
    if(!this.group) return;
    this.group=undefined;
    this.view.groupPreview=undefined;
    this.view.models.showGroup();
    this.view.draw();
  }
  private previewGroup(point?:Point){
    const group=this.group!;
    const preview=point?group.preview(point):undefined;
    this.view.groupPreview=preview;
    // Em posições recusadas mostramos as fundações, sem sobrepor malhas aos originais.
    this.view.models.showGroup(preview?.reason?undefined:preview?.rows,group.ids);
    const status=el('groupStatus');
    status.classList.toggle('invalid',!!preview?.reason);
    status.textContent=preview?.reason || (point?'Destino válido · Clique para confirmar.':'Aponte o centro do grupo no terreno.');
    this.view.draw();
    return preview;
  }
  private stopBrush(){
    this.stopGroup();
    this.brush.mode=undefined;
    this.view.brush=undefined;
  }
  deleteSelection(){
    if(this.group) return;
    const ids=this.view.selection;
    if(!ids.size) return;
    const s=this.map.source;
    if(this.commit({...s,objects:s.objects.filter(o=>!ids.has(o.id))})) this.select();
  }
  rectangle(add:boolean,point?:Point){
    const r=this.view.marquee;
    const ids=new Set(add?this.view.selection:[]);
    if(r){
      for(const o of this.map.source.objects){
        if(!published.has(o.asset)) continue;
        const p=this.view.projectPoint(o.x,o.z);
        if(p.x>=r.x && p.x<=r.x+r.w && p.y>=r.y && p.y<=r.y+r.h) ids.add(o.id);
      }
    }else if(point){
      const hit=this.view.models.pick(point);
      if(hit) ids.add(hit.id);
    }
    this.view.selection=ids;
    this.selected=ids.size===1?ids.values().next().value:undefined;
    if(this.object) this.select(this.object);
    else this.refresh();
    if(ids.size && !this.active) this.activate();
  }
  private location(p:Placement){
    const ground=this.map.field.height(p.x,p.z);
    const xyz='X '+p.x.toFixed(2)+' · Z '+p.z.toFixed(2)+' · '+ground.toFixed(2)+' m';
    if(this.current.section!=='rock') return xyz;
    const boxes=footprint(p,{size:this.map.source.size,height:this.map.field.height}).boxes;
    return xyz+' · ΔY '+(p.offset??0).toFixed(2)+' m'+(!p.decorative && !boxes.length?' · Sem contato navegável':'');
  }
  private updateAssetInfo(scale:number,decorative?:boolean){
    const m=this.current;
    const dims=m.xyz.map(x=>(x*scale).toFixed(2)).join(' × ')+' m';
    const detail=m.category==='tree'
      ? m.subgroup+' · Tronco e altura '+dims
      : m.category==='plant'
        ? m.subgroup+' · '+dims+' · Sem colisão'
        : dims;
    el('assetInfo').textContent=m.render+' · '+detail+(m.rotation==='fixed'?' · Orientação fixa':'');
    if(m.section==='prop' || m.section==='rock') el('assetInfo').textContent+=decorative?' · Decorativo, sem colisão':' · Sólido, com colisão';
  }
  private parseTransform(kind:Axis,raw:number){
    if(kind==='scale'){
      const scale=percentToScale(raw,100*this.current.minScale,100*this.current.maxScale);
      return scale===undefined?undefined:{scale};
    }
    if(kind!=='yaw'){
      if(this.current.section!=='rock' || !Number.isFinite(raw) || !input(kind).checkValidity()) return undefined;
      return {[kind]:kind==='offset'?raw:raw*Math.PI/180};
    }
    if(this.current.rotation==='fixed') return undefined;
    const yaw=degreesToYaw(raw);
    return yaw===undefined?undefined:{yaw};
  }
  private previewTransform(kind:Axis,raw:number){
    const p=this.draft??this.object;
    if(!p) return;
    const delta=this.parseTransform(kind,raw);
    if(!delta) return;
    const next:Placement={...p,...delta};
    this.updateAssetInfo(next.scale,next.decorative);
    if(this.draft){
      this.draft=next;
      this.hover();
      return;
    }
    const status=el('assetPoint');
    if(unchanged(next,p)){
      this.view.models.show();
      this.view.models.mark(p,0x60ccff);
      status.classList.remove('invalid');
      status.textContent=this.location(p);
      return;
    }
    const {error}=validateTransform(this.map,p,delta);
    this.view.models.show(next,error);
    status.classList.toggle('invalid',!!error);
    status.textContent=error || this.location(next);
  }
  private commitTransform(kind:Axis,raw:number){
    const p=this.draft??this.object;
    if(!p) return;
    const status=el('assetPoint');
    if(kind==='yaw' && this.current.rotation==='fixed'){
      this.refresh();
      status.classList.add('invalid');
      status.textContent='Orientação fixa para esta captura.';
      return;
    }
    const delta=this.parseTransform(kind,raw);
    if(!delta){
      this.refresh();
      status.classList.add('invalid');
      status.textContent='Valor fora dos limites.';
      return;
    }
    const next:Placement={...p,...delta};
    if(this.draft){
      this.draft=next;
      this.refresh();
      return;
    }
    if(unchanged(next,p)){
      this.refresh();
      return;
    }
    const {error}=validateTransform(this.map,p,delta);
    if(error){
      this.refresh();
      status.classList.add('invalid');
      status.textContent=error;
      return;
    }
    const ok=this.commit(placeObject(this.map.source,next));
    this.refresh();
    if(!ok){
      status.classList.add('invalid');
      status.textContent='Alteração inválida; propriedades anteriores preservadas.';
    }
  }
  duplicateSelection(point?:Point){
    if(this.brush.mode) return false;
    if(this.view.selection.size>1){
      this.stopGroup();
      this.group=new PlacementGroup(this.map,this.view.selection,true);
      this.refresh();
      if(point) this.previewGroup(point);
      return true;
    }
    if(this.object && !this.draft){
      this.start(this.object,true);
      if(point) this.hover(point);
      return true;
    }
    return false;
  }
  private start(p?:Placement,copy=false){
    this.stopBrush();
    this.view.selection.clear();
    this.repeat=!p;
    this.copying=copy;
    this.selected=p && !copy?p.id:undefined;
    this.draft={asset:this.current.id,x:0,z:0,scale:this.current.scale,yaw:this.current.orientation,...(p??defaults(this.current.id)),
      id:this.selected??crypto.randomUUID()};
    this.refresh();
  }
  private select(p?:Placement){
    this.stopBrush();
    this.repeat=false;
    this.copying=false;
    this.draft=undefined;
    this.selected=p?.id;
    this.view.selection=new Set(p?[p.id]:[]);
    if(p){
      this.current=published.get(p.asset)!;
      this.section=this.current.section;
      this.subgroup='';
      input('findAsset').value='';
    }
    this.refresh();
  }
  reset(){
    this.stopBrush();
    this.view.selection.clear();
    this.repeat=false;
    this.copying=false;
    this.draft=undefined;
    this.selected=undefined;
    this.active=false;
  }
  sync(map:CompiledRegion,active:boolean){
    const changed=this.map!==map;
    if(changed) this.stopGroup();
    if(!active) this.reset();
    if(changed && this.map && !this.repeat) this.draft=undefined;
    if(changed && this.view.selection.size){
      this.view.selection=new Set(map.source.objects.filter(o=>this.view.selection.has(o.id)).map(o=>o.id));
      if(this.selected && !this.view.selection.has(this.selected)) this.selected=undefined;
    }
    this.map=map;
    this.active=active;
    this.refresh();
  }
  get modelSection(){return this.section==='rock'?'rock' as const:'prop' as const;}
  reloadModels(focus?:BatchFocus){
    delete el('choicesAsset').dataset.key;
    delete select('filterSubgroup').dataset.sig;
    if(focus?.section) this.section=focus.section;
    if(focus?.libraryId){
      this.subgroup='lib:'+focus.libraryId;
      input('findAsset').value='';
    }else if(focus?.unassigned){
      this.subgroup='unassigned';
      input('findAsset').value='';
    }
    const buckets=catalogBuckets(this.section);
    const activeBucket=this.subgroup?buckets.find(b=>b.key===this.subgroup):undefined;
    if(activeBucket?.items.length){
      this.current=activeBucket.items[0]!;
    }else if(!published.has(this.current.id) || this.current.section!==this.section){
      this.current=catalog.find(m=>m.section===this.section)!;
    }
    this.select();
  }
  private syncSubgroups(){
    const filter=select('filterSubgroup');
    const buckets=catalogBuckets(this.section);
    filter.hidden=buckets.length<=1;
    const sig=JSON.stringify([this.section,buckets.map(b=>[b.key,b.label])]);
    if(filter.dataset.sig!==sig){
      filter.dataset.sig=sig;
      filter.replaceChildren(new Option('Todas as subcategorias',''));
      for(const bucket of buckets) filter.add(new Option(bucket.label,bucket.key));
    }
    if(this.subgroup && !buckets.some(b=>b.key===this.subgroup)) this.subgroup='';
    filter.value=this.subgroup;
    return buckets;
  }
  private list(){
    const buckets=this.syncSubgroups();
    const grouped=buckets.length>1;
    const results=el('choicesAsset');
    const query=input('findAsset').value.trim().toLocaleLowerCase();
    const visibleBuckets=this.subgroup?buckets.filter(b=>b.key===this.subgroup):buckets;
    const key=JSON.stringify([
      this.section,this.subgroup,query,this.current.id,
      visibleBuckets.map(b=>[b.key,b.label,b.items.map(i=>i.id)]),
    ]);
    if(results.childElementCount && results.dataset.key===key) return;
    results.dataset.key=key;
    results.replaceChildren();
    for(const bucket of visibleBuckets){
      const matched=bucket.items.filter(item=>{
        if(!query) return true;
        const haystack=(item.name+' '+item.id+' '+bucket.label+' '+item.species+' '+item.author+' '+item.origin).toLocaleLowerCase();
        return haystack.includes(query);
      });
      if(!matched.length) continue;
      if(grouped && !this.subgroup){
        const heading=document.createElement('h4');
        heading.className='subgroup';
        heading.textContent=bucket.label;
        results.append(heading);
      }
      for(const item of matched){
        const b=document.createElement('button'),img=document.createElement('img');
        b.setAttribute('aria-pressed',String(item===this.current));
        b.title=bucket.label+' · '+item.author+' · '+item.license;
        img.alt='';
        b.append(img,item.name);
        b.onclick=()=>{this.current=item;this.start();};
        results.append(b);
        void this.view.models.thumbnail(item).then((url:string|undefined)=>{if(url && b.isConnected) img.src=url;});
      }
    }
    if(!results.childElementCount) results.textContent='Nenhum resultado.';
  }
  private refresh(){
    const m=this.current;
    const v=this.view.models;
    const count=this.view.selection.size;
    el('multi').hidden=!count;
    el('groupActions').hidden=count<2;
    el('deleteMany').hidden=!!this.group;
    el('groupStatus').hidden=!this.group;
    el('moveMany').setAttribute('aria-pressed',String(this.group?.copy===false));
    el('copyMany').setAttribute('aria-pressed',String(this.group?.copy===true));
    el('countSelected').textContent=count===1?'1 selecionado':count+' selecionados';
    el('catalog').hidden=!this.active || count>1;
    for(const b of buttons()) b.setAttribute('aria-pressed',String(this.active && b.dataset.category===this.section));
    v.sync(this.map,this.active?m.id:undefined);
    if(!this.active || count>1){
      if(count>1){
        el('tool').textContent='Seleção múltipla';
        el('help').textContent='Shift adiciona · Ctrl+C duplica · Esc limpa · Del exclui';
        if(this.group){
          el('tool').textContent=this.group.copy?'Duplicar seleção':'Mover seleção';
          el('help').textContent='Verde permite confirmar. Vermelho indica impedimento. Esc cancela.';
          this.previewGroup();
        }
      }
      el('choicesAsset').replaceChildren();
      return;
    }
    const mode=this.brush.mode;
    el('manageModels').hidden=!['rock','prop'].includes(this.section);
    el('vegModes').hidden=this.section!=='tree';
    for(const name of ['individual','plant','erase']) el(name).setAttribute('aria-pressed',String(name===(mode??'individual')));
    el('singleAsset').hidden=!!mode;
    el('vegetationBrush').hidden=!mode;
    if(mode){
      this.brush.refresh(this.map.source);
      return;
    }
    this.list();
    const p=this.draft??this.object;
    const s=p?.scale??1;
    el('tool').textContent=this.draft?(this.copying?'Duplicar':this.selected?'Mover':'Posicionar'):'Selecionar';
    el('help').textContent=this.draft?'Clique no terreno para confirmar. Esc cancela.':'Clique ou arraste para selecionar. Shift adiciona. Ctrl+C duplica.';
    this.updateAssetInfo(s,p?.decorative);
    el('detailOption').hidden=!allowsDetail(m.id);
    el('rockControls').hidden=m.section!=='rock';
    document.querySelector('label[for="assetYaw"]')!.textContent=m.section==='rock'?'Rotação Y (0° a 360°)':'Orientação (0° a 360°)';
    for(const key of rockFields){
      const raw=(p?.[key]??0)*(key==='offset'?1:180/Math.PI);
      const number=input(key),range=input(key+'Range');
      number.value=range.value=String(Number(raw.toFixed(4)));
      number.disabled=range.disabled=!p;
    }
    input('decoration').checked=!!p?.decorative;
    input('decoration').disabled=!p;
    el('assetInfo').title=m.author+' · '+m.origin+' · '+m.license;
    const scaleRange=input('assetScaleRange'),scale=input('assetScale');
    const yawRange=input('assetYawRange'),yaw=input('assetYaw');
    const minPct=String(100*m.minScale),maxPct=String(100*m.maxScale);
    const scaleValue=scaleToPercent(s);
    scaleRange.min=scale.min=minPct;
    scaleRange.max=scale.max=maxPct;
    scaleRange.value=String(Math.round(scaleValue));
    scale.value=String(scaleValue);
    scaleRange.setAttribute('aria-valuetext',scaleValue+'%');
    scaleRange.disabled=scale.disabled=!p;
    const fixedYaw=m.rotation==='fixed';
    const yawValue=fixedYaw?0:yawToDegrees(p?.yaw??0);
    yawRange.min=yaw.min=String(YAW_MIN);
    yawRange.max=yaw.max=String(YAW_MAX);
    yawRange.step=yaw.step=String(YAW_STEP);
    yawRange.value=String(Math.round(yawValue));
    yaw.value=String(yawValue);
    yawRange.setAttribute('aria-valuetext',yawValue+'°');
    yawRange.disabled=yaw.disabled=!p || fixedYaw;
    el('assetYawHint').hidden=!fixedYaw;
    el('actionsAsset').hidden=!this.object || !!this.draft;
    el('placeAsset').setAttribute('aria-pressed',String(!!this.draft));
    el('pickAsset').setAttribute('aria-pressed',String(!this.draft));
    this.hover();
  }
  cancel(){
    if(this.group){this.stopGroup();this.refresh();}
    else this.select();
  }
  hover(point?:Point){
    if(this.group){this.previewGroup(point);return;}
    if(this.brush.mode) return this.brush.hover(point);
    const status=el('assetPoint');
    const p=this.draft && point?{...this.draft,x:point.x,z:point.z}:undefined;
    const reason=p?placementError(this.map,p):'';
    this.view.models.show(p,reason);
    if(!p) this.view.models.mark(this.object,0x60ccff);
    status.classList.toggle('invalid',!!reason);
    const at=p??this.object;
    status.textContent=reason || (at?this.location(at):'');
  }
  click(point:Point){
    if(this.group){
      const group=this.group;
      if(this.previewGroup(point)?.reason) return true;
      if(this.commit(group.apply(point))){
        this.view.selection=new Set(group.ids);
        this.refresh();
      }
      return true;
    }
    if(this.active && this.draft){
      if(!this.view.models.cache.get(this.current.id)?.resource){
        el('assetPoint').textContent='Aguarde o carregamento do recurso.';
        return true;
      }
      const p={...this.draft,x:point.x,z:point.z};
      if(this.commit(placeObject(this.map.source,p))){
        if(!this.repeat) this.select(p);
        else {
          this.draft={...p,id:crypto.randomUUID()};
          this.hover(point);
        }
      }
      return true;
    }
    const hit=this.view.models.pick(point) as Placement|undefined;
    if(!this.active && !hit) return false;
    this.select(hit);
    if(!this.active) this.activate();
    return true;
  }
}
