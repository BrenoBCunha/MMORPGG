import {materials,vegetationCatalog} from './catalog.ts';
import {forestWeights,paintVegetation,type Brush} from './vegetation.ts';
import type {View} from './view.ts';
import type {Point} from './terrain.ts';
import type {CompiledRegion,ForgeSource} from './region.ts';

const el=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>el(id) as HTMLInputElement;
function option(name:string,id:string,parent:string){
  const label=document.createElement('label'),check=document.createElement('input');
  check.type='checkbox';
  check.value=id;
  label.append(check,name);
  el(parent).append(label);
  return {label,check};
}

export class BrushPanel {
  mode?:'plant'|'erase';
  private weights=vegetationCatalog.map(m=>{
    const {label,check}=option(m.name,m.id,'weights');
    const weight=document.createElement('input');
    Object.assign(weight,{type:'number',min:'1',max:'1000',value:'1'});
    weight.setAttribute('aria-label','Peso · '+m.name);
    label.append(weight);
    check.onchange=()=>weight.disabled=!check.checked;
    return {check,weight};
  });
  private custom?:ForgeSource['custom'];
  private paths:HTMLInputElement[]=[];
  private points?:Point[];
  private view:View;
  constructor(view:View){
    this.view=view;
    const preset=()=>{
      const values=forestWeights();
      for(const {check,weight} of this.weights){
        check.checked=!!values[check.value];
        weight.value=String(values[check.value]||1);
        weight.disabled=!check.checked;
      }
    };
    el('forest').onclick=preset;
    preset();
    input('eraseAll').onchange=()=>el('species').hidden=input('eraseAll').checked;
  }
  refresh(s:ForgeSource){
    if(!this.paths.length || this.custom!==s.custom){
      const existing=new Map(this.paths.map(c=>[c.value,c.checked]));
      this.custom=s.custom;
      el('paths').replaceChildren();
      this.paths=[...materials,...s.custom??[]].map(m=>{
        const {check}=option(m.name,m.id,'paths');
        check.checked=existing.get(m.id)??['earth','stone','gravel','pebbles'].includes(m.id);
        return check;
      });
    }
    const erase=this.mode==='erase';
    el('tool').textContent=erase?'Apagar vegetação':'Plantar vegetação';
    el('help').textContent='Arraste para pintar. Solte para confirmar. Esc cancela.';
    el('plantOptions').hidden=erase;
    el('eraseOptions').hidden=!erase;
    el('species').hidden=erase && input('eraseAll').checked;
    for(const {weight} of this.weights) weight.hidden=erase;
    el('brushStatus').textContent='';
  }
  private options():Brush{
    const number=(id:string)=>{
      const field=input(id);
      if(!field.checkValidity() || !Number.isFinite(field.valueAsNumber)) throw Error('Confira os limites do pincel.');
      return field.valueAsNumber;
    };
    const weights:Record<string,number>={};
    for(const {check,weight} of this.weights) if(check.checked){
      if(this.mode==='plant' && (!weight.checkValidity() || !weight.value)) throw Error('Informe pesos de 1 a 1000.');
      weights[check.value]=this.mode==='plant'?weight.valueAsNumber:1;
    }
    const erase=this.mode==='erase';
    return {weights,mode:erase?(input('eraseAll').checked?'erase':'eraseSelected'):'plant',
      diameter:number('diameter'),density:erase?0:number('density'),scale:erase?1:number('baseScale')/100,
      variation:erase?0:number('variation'),spacing:erase?0:number('spacing'),
      preserve:input('protectPaths').checked,paths:this.paths.filter(c=>c.checked).map(c=>c.value)};
  }
  get drawing(){return !!this.points;}
  begin(p:Point){this.points=[{x:p.x,z:p.z}];}
  hover(p?:Point){
    if(p && this.points){
      const last=this.points.at(-1)!;
      if(last.x!==p.x || last.z!==p.z) this.points.push({x:p.x,z:p.z});
    }
    const radius=Math.max(2,Math.min(32,input('diameter').valueAsNumber/2||2));
    this.view.brush=p?{p,radius,erase:this.mode==='erase'}:undefined;
    this.view.drawGuides();
  }
  finish(map:CompiledRegion,commit:(s:ForgeSource)=>boolean,cancel:boolean){
    const path=this.points;
    this.points=undefined;
    if(!path || cancel) return;
    const status=el('brushStatus');
    try{
      const next=paintVegetation(map,path,this.options());
      if(next===map.source) status.textContent='Nenhuma alteração nesta área.';
      else if(commit(next)) status.textContent='Gesto concluído.';
    }catch(e){status.textContent=(e as Error).message;}
  }
}
