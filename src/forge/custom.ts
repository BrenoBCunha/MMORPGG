import { materials, paintCodes } from './catalog.ts';
import type { ForgeSource } from './region.ts';

export const alphabet='0123456789abcdefghijklmnopqrstuvwxyz';
export const capacity=alphabet.length-paintCodes.length;
export const groups=[...new Set(materials.map(m=>m.group))];
export type Custom={id:string;name:string;group:string;origin:string;license:string;rgb:string;targets?:("ground"|"cliff"|"ramp")[]};
const bytes=256*256*3;
export function validCustom(items:Custom[]) {
  return Array.isArray(items) && items.length<=capacity &&
    new Set(items.map(m=>m?.id)).size===items.length &&
    items.every(m=>m && typeof m.id==='string' && /^tex-[a-f0-9]{64}$/.test(m.id) &&
      (m.targets===undefined || (Array.isArray(m.targets) && m.targets.length<=3 &&
        m.targets.every(t=>['ground','cliff','ramp'].includes(t)))) &&
      groups.includes(m.group) && [m.name,m.origin,m.license].every(v=>typeof v==='string' && v.trim() && v.length<=200) &&
      typeof m.rgb==='string' && m.rgb.length===bytes*4/3 && !/[^A-Za-z0-9+/]/.test(m.rgb));
}

export async function textureId(rgb:string) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(rgb));
  return 'tex-'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}

export async function verifyTextures(items:Custom[]=[]){
  for(const item of items) if(await textureId(item.rgb)!==item.id)
    throw Error('Conteúdo incompatível com o identificador de '+item.name);
}

export function textureCanvas(item:Custom) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  const image=ctx.createImageData(256,256);
  const raw=atob(item.rgb);
  for(let i=0,j=0;i<bytes;i+=3,j+=4){
    image.data[j]=raw.charCodeAt(i);
    image.data[j+1]=raw.charCodeAt(i+1);
    image.data[j+2]=raw.charCodeAt(i+2);
    image.data[j+3]=255;
  }
  ctx.putImageData(image,0,0);
  return canvas;
}

function checkSize(width:number,height:number){
  if(Math.min(width,height)<16 || Math.max(width,height)>4096)
    throw Error('Use dimensões de 16 a 4096 px por eixo.');
}

// Limita a alocação antes de entregar a imagem ao decodificador.
function checkHeader(data:DataView,format:string){
  if(data.byteLength<30) throw Error('Cabeçalho incompleto.');
  if(format==='image/png') return checkSize(data.getUint32(16),data.getUint32(20));
  if(format==='image/webp'){
    const codec=data.getUint32(12);
    if(codec===0x56503858) return checkSize(1+(data.getUint32(24,true)&0xffffff),1+(data.getUint32(26,true)>>>8));
    if(codec===0x5650384c){
      const bits=data.getUint32(21,true);
      return checkSize(1+(bits&0x3fff),1+((bits>>>14)&0x3fff));
    }
    if(codec===0x56503820) return checkSize(data.getUint16(26,true)&0x3fff,data.getUint16(28,true)&0x3fff);
  }
  if(format==='image/jpeg'){
    let pos=2;
    while(pos+9<data.byteLength && data.getUint8(pos)===255){
      pos++;
      if(data.getUint8(pos)===255) continue;
      const marker=data.getUint8(pos++);
      if(marker>=0xc0 && marker<=0xcf && ![0xc4,0xc8,0xcc].includes(marker))
        return checkSize(data.getUint16(pos+5),data.getUint16(pos+3));
      const length=data.getUint16(pos);
      if(length<2 || marker===0xda) break;
      pos+=length;
    }
  }
  throw Error('Cabeçalho de imagem inválido.');
}

export async function processImage(file:File) {
  if(!file.size || file.size>8*1024*1024) throw Error('Escolha um arquivo de até 8 MiB.');
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const signature=String.fromCharCode(...header);
  const format=signature.startsWith('\x89PNG\r\n\x1a\n')?'image/png':
    signature.startsWith('\xff\xd8\xff')?'image/jpeg':
    signature.startsWith('RIFF') && signature.endsWith('WEBP')?'image/webp':'';
  if(!format || (file.type && file.type!==format)) throw Error('Use PNG, JPG ou WebP válido.');
  checkHeader(new DataView(await file.arrayBuffer()),format);
  const image=await createImageBitmap(file).catch(()=>{throw Error('Imagem inválida ou corrompida.');});
  try {
    checkSize(image.width,image.height);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d',{alpha:false})!;
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,256,256);
    ctx.imageSmoothingEnabled=image.width>256 || image.height>256;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,256,256);
    const data=ctx.getImageData(0,0,256,256).data;
    let raw='';
    for(let i=0;i<data.length;i+=4) raw+=String.fromCharCode(data[i]!,data[i+1]!,data[i+2]!);
    const rgb=btoa(raw);
    return {rgb,id:await textureId(rgb),preview:canvas.toDataURL()};
  } finally {image.close();}
}

// A sequência dos materiais no mapa é a tabela de códigos portátil.
export function compact(source:ForgeSource) {
  const items=source.custom;
  if(!items?.length) return source;
  const used=new Set([source.cliff,...source.ground.flat(),...source.walls?.map(w=>w.material)??[]]);
  const codes=new Set<string>();
  function scan(row=''){
    for(const c of row) if(c>='c') codes.add(c);
  }
  source.groundPaint?.forEach(scan);
  source.fine?.forEach(scan);
  for(const p of source.joins??[]){
    scan(p.paint);
    p.fine?.forEach(scan);
  }
  for(const ramp of source.ramps){
    if(ramp.material) used.add(ramp.material);
    scan(ramp.paint);
    ramp.fine?.forEach(scan);
  }
  const mapping=new Map<string,string>();
  const keep:Custom[]=[];
  items.forEach((item,i)=>{
    const code=alphabet[materials.length+i]!;
    if(used.has(item.id) || codes.has(code)){
      mapping.set(code,alphabet[materials.length+keep.length]!);
      keep.push(item);
    }
  });
  if(keep.length===items.length) return source;
  const rewrite=(row:string)=>row.replace(/[c-z]/g,c=>mapping.get(c)!);
  const scales=source.scales?.filter(s=>!s.id.startsWith('tex-') || keep.some(m=>m.id===s.id));
  return {...source,custom:keep.length?keep:undefined,scales:scales?.length?scales:undefined,
    groundPaint:source.groundPaint?.map(rewrite),fine:source.fine?.map(rewrite),
    joins:source.joins?.map(p=>({...p,paint:p.paint && rewrite(p.paint),fine:p.fine?.map(rewrite)})),
    ramps:source.ramps.map(r=>({...r,paint:r.paint && rewrite(r.paint),fine:r.fine?.map(rewrite)}))};
}
