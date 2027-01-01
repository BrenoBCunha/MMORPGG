import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../src/forge/catalog.ts';
import {Editor} from '../src/forge/edit.ts';
import {compileRegion,createRegion,parseRegion} from '../src/forge/region.ts';
import {
  SCALE_MAX,SCALE_MIN,SCALE_STEP,YAW_MAX,YAW_MIN,YAW_STEP,
  commitTransform,degreesToYaw,isEditableField,percentToScale,
  scaleToPercent,shouldTriggerDuplicateShortcut,validateTransform,yawToDegrees,
} from '../src/forge/transform.ts';

const demo=()=>parseRegion(readFileSync('public/regions/objetos-273e.json','utf8'));

test('M2.7.3e-R1 | controles de escala (10% a 500%) e orientação (0° a 360°) em todas as categorias',()=>{
  const html=readFileSync('forge.html','utf8');
  assert.match(html,/id="assetScaleRange"[^>]*type="range"[^>]*min="10"[^>]*max="500"[^>]*step="1"/);
  assert.match(html,/id="assetScale"[^>]*type="number"[^>]*min="10"[^>]*max="500"[^>]*step="1"/);
  assert.match(html,/id="assetYawRange"[^>]*type="range"[^>]*min="0"[^>]*max="360"[^>]*step="1"/);
  assert.match(html,/id="assetYaw"[^>]*type="number"[^>]*min="0"[^>]*max="360"[^>]*step="1"/);
  assert.match(html,/id="assetYawHint"/);

  assert.equal(SCALE_MIN,10);
  assert.equal(SCALE_MAX,500);
  assert.equal(SCALE_STEP,1);
  assert.equal(YAW_MIN,0);
  assert.equal(YAW_MAX,360);
  assert.equal(YAW_STEP,1);

  for(const item of catalog){
    assert.equal(item.minScale,0.1);
    assert.equal(item.maxScale,5);
  }
  assert.equal(percentToScale(10),0.1);
  assert.equal(percentToScale(500),5);
  assert.equal(percentToScale(9),undefined);
  assert.equal(percentToScale(501),undefined);
  assert.equal(percentToScale(Number.NaN),undefined);
  assert.equal(scaleToPercent(1.25),125);

  assert.equal(degreesToYaw(0),0);
  assert.equal(degreesToYaw(360),0);
  assert.ok(Math.abs(degreesToYaw(90)!-Math.PI/2)<1e-12);
  assert.equal(degreesToYaw(-1),undefined);
  assert.equal(degreesToYaw(361),undefined);
  assert.equal(degreesToYaw(Number.NaN),undefined);
  assert.equal(yawToDegrees(0),0);
  assert.equal(yawToDegrees(Math.PI/2),90);
  assert.equal(yawToDegrees(-Math.PI/2),270);
  assert.equal(yawToDegrees(Math.PI*2),0);
});

test('M2.7.3e-R1 | histórico atômico por gesto no slider e preservação em alterações inválidas',()=>{
  const s=createRegion(64);
  s.objects=[
    {id:'fence-1',asset:'Fence',x:-12,z:0,scale:1,yaw:0},
    {id:'stone-near',asset:'Stone',x:-12,z:1.7,scale:1,yaw:0},
    {id:'house-fixed',asset:'Casa_01',x:12,z:12,scale:1,yaw:0},
  ];
  const editor=new Editor(compileRegion(s));

  // Gesto completo no slider de escala: várias prévias intermediárias, um único commit.
  const fence=editor.map.source.objects[0]!;
  for(const pct of [110,125,140,150]){
    const preview=validateTransform(editor.map,fence,{scale:percentToScale(pct)!});
    assert.equal(preview.error,'');
  }
  assert.equal(editor.undoStack.length,0);
  const applied=commitTransform(editor,fence,{scale:percentToScale(150)!});
  assert.deepEqual(applied,{committed:true,error:''});
  assert.equal(editor.undoStack.length,1);
  assert.equal(editor.map.source.objects[0]!.scale,1.5);

  // Gesto sem alteração efetiva (0° -> 360° em objeto já a 0°) não cria entrada de histórico.
  const noOp=commitTransform(editor,editor.map.source.objects[0]!,{yaw:degreesToYaw(360)!});
  assert.deepEqual(noOp,{committed:false,error:''});
  assert.equal(editor.undoStack.length,1);

  // Rotação válida em recurso suportado gera exatamente uma entrada de histórico.
  const rotated=commitTransform(editor,editor.map.source.objects[0]!,{yaw:degreesToYaw(15)!});
  assert.deepEqual(rotated,{committed:true,error:''});
  assert.equal(editor.undoStack.length,2);

  // Rotação inválida (colisão com pedra vizinha) preserva propriedades anteriores e histórico.
  const beforeInvalid=editor.map;
  const blockedYaw=commitTransform(editor,editor.map.source.objects[0]!,{yaw:degreesToYaw(90)!});
  assert.equal(blockedYaw.committed,false);
  assert.match(blockedYaw.error,/Conflito/);
  assert.equal(editor.map,beforeInvalid);
  assert.equal(editor.undoStack.length,2);

  // Escala inválida (500% colide com vizinho) preserva propriedades anteriores e histórico.
  const blockedScale=commitTransform(editor,editor.map.source.objects[0]!,{scale:percentToScale(500)!});
  assert.equal(blockedScale.committed,false);
  assert.match(blockedScale.error,/Conflito/);
  assert.equal(editor.map,beforeInvalid);
  assert.equal(editor.undoStack.length,2);

  // Recurso com orientação fixa rejeita rotação sem alterar mapa ou histórico.
  const house=editor.map.source.objects[2]!;
  const fixedReject=commitTransform(editor,house,{yaw:degreesToYaw(45)!});
  assert.equal(fixedReject.committed,false);
  assert.match(fixedReject.error,/Orientação fixa/);
  assert.equal(editor.map,beforeInvalid);
  assert.equal(editor.undoStack.length,2);

  // Desfazer desfaz cada gesto completo em um único passo.
  editor.history(false);
  assert.equal(editor.map.source.objects[0]!.yaw,0);
  assert.equal(editor.map.source.objects[0]!.scale,1.5);
  editor.history(false);
  assert.equal(editor.map.source.objects[0]!.scale,1);
});

test('M2.7.3e-R1 | atalho Ctrl+C respeita campos de texto e seleção de texto',()=>{
  const ctrlC=(target?:{tagName?:string;type?:string;isContentEditable?:boolean}|null)=>({
    key:'c',ctrlKey:true,metaKey:false,altKey:false,shiftKey:false,target,
  });

  // Deve acionar fora de campos editáveis (canvas, botões, sliders e caixas de seleção).
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC(null)),true);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'CANVAS'})),true);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'BUTTON'})),true);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT',type:'range'})),true);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT',type:'checkbox'})),true);
  assert.equal(shouldTriggerDuplicateShortcut({...ctrlC(null),key:'C',ctrlKey:false,metaKey:true}),true);

  // Não interfere na cópia de textos em campos de entrada ou com texto selecionado.
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT',type:'search'})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT',type:'number'})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT',type:'text'})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'INPUT'})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'TEXTAREA'})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'DIV',isContentEditable:true})),false);
  assert.equal(shouldTriggerDuplicateShortcut(ctrlC({tagName:'CANVAS'}),'texto selecionado'),false);
  assert.equal(shouldTriggerDuplicateShortcut({...ctrlC(null),shiftKey:true}),false);
  assert.equal(shouldTriggerDuplicateShortcut({...ctrlC(null),altKey:true}),false);

  assert.equal(isEditableField({tagName:'INPUT',type:'search'}),true);
  assert.equal(isEditableField({tagName:'INPUT',type:'number'}),true);
  assert.equal(isEditableField({tagName:'INPUT',type:'range'}),false);
});

test('M2.7.3e-R1 | mapa de demonstração 273e compatível com limites de escala e orientação',()=>{
  const map=demo();
  for(const o of map.source.objects){
    const pct=scaleToPercent(o.scale);
    assert.ok(pct>=SCALE_MIN && pct<=SCALE_MAX,o.id);
    const deg=yawToDegrees(o.yaw);
    assert.ok(deg>=YAW_MIN && deg<=YAW_MAX,o.id);
  }
});
