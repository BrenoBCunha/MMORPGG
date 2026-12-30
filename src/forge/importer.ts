import { groups, processImage, type Custom } from './custom.ts';
import type { Surface } from './terrain.ts';

export function importTexture(add:(item:Custom,scale:number,targets:Surface[])=>void) {
  const dialog=document.querySelector<HTMLDialogElement>('#importTexture')!;
  const form=dialog.querySelector('form')!;
  const preview=form.querySelector('img')!;
  const message=form.querySelector('output')!;
  const submit=form.querySelector<HTMLButtonElement>('.primary')!;
  const file=form.querySelector<HTMLInputElement>('input[type=file]')!;
  const category=form.querySelector('select')!;
  const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
  category.replaceChildren(...groups.map(g=>new Option(g,g)));
  form.reset();
  preview.hidden=true;
  submit.disabled=true;
  message.textContent='';
  let processed:Awaited<ReturnType<typeof processImage>>|undefined;
  file.onchange=async()=>{
    submit.disabled=true;
    preview.hidden=true;
    processed=undefined;
    const selected=file.files?.[0];
    if(!selected) return;
    message.textContent='Processando…';
    try {
      const next=await processImage(selected);
      if(selected!==file.files?.[0]) return;
      processed=next;
      preview.src=next.preview;
      preview.hidden=false;
      field('title').value=selected.name.replace(/\.[^.]+$/,'').slice(0,80);
      submit.disabled=false;
      message.textContent='';
    } catch(e){ if(selected===file.files?.[0]) message.textContent=(e as Error).message; }
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(!processed) return;
    const targets=(['ground','cliff','ramp'] as Surface[]).filter(k=>field(k).checked);
    const value=(key:string)=>field(key).value.trim();
    try {
      if(!targets.length) throw Error('Escolha uma superfície.');
      if(!value('title') || !value('origin') || !value('license')) throw Error('Preencha nome, origem e licença.');
      add({targets,id:processed.id,rgb:processed.rgb,name:value('title'),origin:value('origin'),
        license:value('license'),group:category.value},field('scale').valueAsNumber,targets);
      dialog.close();
    } catch(reason){ message.textContent=(reason as Error).message; }
  };
  dialog.onclose=()=>{
    preview.removeAttribute('src');
    processed=undefined;
    file.value='';
  };
  dialog.showModal();
}
