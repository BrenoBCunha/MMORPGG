import {published} from './catalog.ts';
import type {Editor} from './edit.ts';
import {placeObject,placementError,type Placement} from './placement.ts';
import type {CompiledRegion} from './region.ts';

export const SCALE_MIN=10;
export const SCALE_MAX=500;
export const SCALE_STEP=1;
export const YAW_MIN=0;
export const YAW_MAX=360;
export const YAW_STEP=1;

const DEGREES=180/Math.PI;
const NON_TEXT_INPUT_TYPES=new Set(['range','checkbox','radio','button','submit','reset']);

export function scaleToPercent(scale:number){
  return Number((scale*100).toFixed(4));
}

export function percentToScale(percent:number,minPercent=SCALE_MIN,maxPercent=SCALE_MAX){
  if(!Number.isFinite(percent) || percent<minPercent || percent>maxPercent) return undefined;
  return percent/100;
}

export function yawToDegrees(yaw:number){
  if(!Number.isFinite(yaw) || yaw===0) return 0;
  const normalized=(((yaw*DEGREES)%360)+360)%360;
  const rounded=Number(normalized.toFixed(4));
  return rounded===360?0:rounded;
}

export function degreesToYaw(degrees:number){
  if(!Number.isFinite(degrees) || degrees<YAW_MIN || degrees>YAW_MAX) return undefined;
  const normalized=degrees===YAW_MAX?0:degrees;
  return normalized/DEGREES;
}

export type Transform=Partial<Pick<Placement,'scale'|'yaw'|'pitch'|'roll'|'offset'>>;
export const unchanged=(a:Placement,b:Placement)=>a.scale===b.scale && a.yaw===b.yaw &&
  (a.pitch??0)===(b.pitch??0) && (a.roll??0)===(b.roll??0) && (a.offset??0)===(b.offset??0);

export function validateTransform(map:CompiledRegion,target:Placement,next:Transform){
  const item=published.get(target.asset);
  const scale=next.scale??target.scale;
  const yaw=next.yaw??target.yaw;
  const placement:Placement={...target,...next,scale,yaw};
  if(item?.rotation==='fixed' && yaw!==0) return {placement,error:'Orientação fixa para esta captura.'};
  return {placement,error:placementError(map,placement)};
}

export function commitTransform(editor:Editor,target:Placement,next:Transform){
  const {placement,error}=validateTransform(editor.map,target,next);
  if(error) return {committed:false,error};
  if(unchanged(placement,target)) return {committed:false,error:''};
  try{
    editor.commit(placeObject(editor.map.source,placement));
    return {committed:true,error:''};
  }catch(reason){
    return {committed:false,error:reason instanceof Error?reason.message:'Alteração inválida.'};
  }
}

export type ShortcutTarget={
  tagName?:string;
  type?:string;
  isContentEditable?:boolean;
};

export function isEditableField(target:EventTarget|ShortcutTarget|null|undefined){
  if(!target || typeof target!=='object') return false;
  const candidate=target as ShortcutTarget;
  if(candidate.isContentEditable) return true;
  const tag=candidate.tagName?.toUpperCase();
  if(tag==='TEXTAREA') return true;
  if(tag==='INPUT'){
    const type=(candidate.type||'text').toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

export type ShortcutEvent={
  key:string;
  ctrlKey:boolean;
  metaKey:boolean;
  altKey:boolean;
  shiftKey:boolean;
  target?:EventTarget|ShortcutTarget|null;
};

export function shouldTriggerDuplicateShortcut(event:ShortcutEvent,selectedText=''){
  if(!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return false;
  if(event.key.toLowerCase()!=='c') return false;
  if(selectedText.length>0) return false;
  if(isEditableField(event.target)) return false;
  return true;
}
