// Subconjunto estático e autocontido de GLB 2.0. Verificar antes do GLTFLoader.
export const limit=16*1024*1024;
export function requireModel(ok:unknown,message='GLB inválido ou incompatível.'):asserts ok {
  if(!ok) throw Error(message);
}
const allowed=new Set(['KHR_materials_specular','KHR_materials_unlit','KHR_texture_transform','KHR_materials_ior']);
function inspect(value:unknown,depth=0){
  requireModel(depth<32);
  if(typeof value==='number') requireModel(Number.isFinite(value));
  if(!value || typeof value!=='object') return;
  for(const [key,v] of Object.entries(value)){
    requireModel(!['__proto__','prototype','constructor','uri','sparse','skin','weights','targets','camera'].includes(key),
      'Dependência externa ou atributo incompatível com GLB estático.');
    if(key==='extensions') requireModel(Object.keys(v).every(id=>allowed.has(id)),'Extensão GLB não suportada.');
    inspect(v,depth+1);
  }
}
function dimensions(view:DataView,mime:string){
  if(mime==='image/png'){
    requireModel(view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a && view.getUint32(12)===0x49484452);
    return [view.getUint32(16),view.getUint32(20)] as const;
  }
  requireModel(mime==='image/jpeg' && view.getUint16(0)===0xffd8,'Use PNG ou JPEG incorporado.');
  for(let i=2;i+9<view.byteLength;){
    requireModel(view.getUint8(i++)===255);
    const marker=view.getUint8(i++);
    if([192,193,194].includes(marker)) return [view.getUint16(i+5),view.getUint16(i+3)] as const;
    const size=view.getUint16(i);
    requireModel(size>=2);
    i+=size;
  }
  throw Error('JPEG inválido.');
}
const index=(n:number,list:unknown[])=>Number.isInteger(n)&&n>=0&&n<list.length;
export function inspectGlb(bytes:ArrayBuffer){
  const data=new DataView(bytes), u=(i:number)=>data.getUint32(i,true);
  requireModel(bytes.byteLength>=32 && bytes.byteLength<=limit && u(0)===0x46546c67 && u(4)===2 &&
    u(8)===bytes.byteLength && u(16)===0x4e4f534a,'Use GLB 2.0 de até 16 MiB.');
  const size=u(12),start=28+size;
  requireModel(size<=2**20 && size%4===0 && start<bytes.byteLength && u(start-4)===0x004e4942 &&
    u(start-8)%4===0 && start+u(start-8)===bytes.byteLength);
  const doc=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(new Uint8Array(bytes,20,size)));
  inspect(doc);
  const {asset,buffers,bufferViews,accessors,nodes,meshes,scenes,images=[],textures=[],materials=[],samplers=[]}=doc;
  for(const list of [buffers,bufferViews,accessors,nodes,meshes,scenes,images,textures,materials,samplers]) requireModel(Array.isArray(list));
  requireModel(asset.version==='2.0' && !doc.animations && !doc.skins && !doc.cameras &&
    [...doc.extensionsUsed??[],...doc.extensionsRequired??[]].every(k=>allowed.has(k)) &&
    buffers.length===1 && scenes.length===1 && (doc.scene??0)===0 && nodes.length<=256 && meshes.length<=128 &&
    images.length<=16 && textures.length<=32 && materials.length<=64,'Use uma cena estática sem rig, câmeras ou animações.');
  const length=buffers[0].byteLength;
  requireModel(Number.isInteger(length) && length<=u(start-8) && length>u(start-8)-4);
  for(const v of bufferViews){
    const off=v.byteOffset??0;
    requireModel(v.buffer===0 && Number.isInteger(off) && off>=0 && Number.isInteger(v.byteLength) && v.byteLength>0 &&
      off+v.byteLength<=length && (!('byteStride' in v) || (v.byteStride>=4 && v.byteStride<=252 && v.byteStride%4===0)));
  }
  let budget=0;
  const rows=accessors.map((a:any)=>{
    const view=bufferViews[a.bufferView],off=a.byteOffset??0;
    const unit=({5120:1,5121:1,5122:2,5123:2,5125:4,5126:4} as Record<string,number>)[a.componentType];
    const width=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4} as Record<string,number>)[a.type];
    requireModel(unit && width && index(a.bufferView,bufferViews) && Number.isInteger(a.count) && a.count>0 && Number.isInteger(off) && off>=0);
    const stride=view.byteStride??width*unit,base=start+(view.byteOffset??0)+off;
    budget+=a.count*width;
    requireModel(budget<=6000000 && base%unit===0 && stride>=width*unit && off+(a.count-1)*stride+width*unit<=view.byteLength);
    if(a.componentType===5126) for(let i=0;i<a.count;i++) for(let j=0;j<width;j++)
      requireModel(Number.isFinite(data.getFloat32(base+i*stride+j*4,true)));
    return {base,stride,unit};
  });
  let triangles=0,parts=0,vertices=0;
  const visited=new Set<number>();
  function visit(n:number){
    requireModel(index(n,nodes) && !visited.has(n));
    visited.add(n);
    const node=nodes[n];
    for(const [key,count] of Object.entries({matrix:16,rotation:4,scale:3,translation:3}))
      if(key in node) requireModel(Array.isArray(node[key]) && node[key].length===count && node[key].every(Number.isFinite));
    if('mesh' in node){
      requireModel(index(node.mesh,meshes));
      for(const p of meshes[node.mesh].primitives){
        const pos=accessors[p.attributes.POSITION];
        requireModel(++parts<=128 && (p.mode??4)===4 && pos?.type==='VEC3' && pos.componentType===5126 &&
          (p.material===undefined || index(p.material,materials)));
        vertices+=pos.count;
        requireModel(vertices<=600000);
        for(const [key,a] of Object.entries(p.attributes)){
          requireModel(/^(POSITION|NORMAL|TANGENT|TEXCOORD_[01]|COLOR_0)$/.test(key) && index(a as number,accessors) && accessors[a as number].count===pos.count);
          const type=accessors[a as number].type;
          requireModel(key==='COLOR_0'?['VEC3','VEC4'].includes(type):
            type===(key.startsWith('TEXCOORD')?'VEC2':key==='TANGENT'?'VEC4':'VEC3'));
        }
        const count=p.indices===undefined?pos.count:accessors[p.indices].count;
        triangles+=count/3;
        requireModel(count%3===0 && triangles<=200000,'Limite de 200 mil triângulos por modelo.');
        if(p.indices!==undefined){
          const a=accessors[p.indices],{base,stride,unit}=rows[p.indices];
          requireModel(index(p.indices,accessors) && a.type==='SCALAR' && [5121,5123,5125].includes(a.componentType));
          for(let i=0;i<count;i++){
            const o=base+i*stride;
            requireModel((unit===4?u(o):unit===2?data.getUint16(o,true):data.getUint8(o))<pos.count);
          }
        }
      }
    }
    for(const child of node.children??[]) visit(child);
  }
  for(const n of scenes[0].nodes) visit(n);
  requireModel(triangles>0 && visited.size===nodes.length);
  for(const t of textures) requireModel(index(t.source,images) && (t.sampler===undefined || index(t.sampler,samplers)));
  for(const m of materials){
    requireModel(m && typeof m==='object' && ['OPAQUE','MASK','BLEND'].includes(m.alphaMode??'OPAQUE'));
    for(const [arr,n] of [[m.emissiveFactor,3],[m.pbrMetallicRoughness?.baseColorFactor,4]] as const)
      if(arr!==undefined) requireModel(Array.isArray(arr) && arr.length===n);
    for(const group of [m,m.pbrMetallicRoughness??{},m.extensions?.KHR_materials_specular??{}]){
      requireModel(group && typeof group==='object' && !Array.isArray(group));
      for(const [k,v] of Object.entries(group)){
        if(k.endsWith('Texture')) requireModel(index((v as {index:number}).index,textures));
        if(k.endsWith('Factor')) requireModel((Array.isArray(v)?v:[v]).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
      }
    }
  }
  let pixels=0;
  const ranges:{offset:number;length:number;mime:string}[]=[];
  for(const im of images){
    requireModel(index(im.bufferView,bufferViews));
    const v=bufferViews[im.bufferView],offset=start+(v.byteOffset??0);
    const [w,h]=dimensions(new DataView(bytes,offset,v.byteLength),im.mimeType);
    pixels+=w*h;
    requireModel(w>0 && h>0 && Math.max(w,h)<=2048 && pixels<=16777216,'Textura inválida ou acima de 2048 px.');
    if(!ranges.some(r=>r.offset===offset && r.length===v.byteLength)) ranges.push({offset,length:v.byteLength,mime:im.mimeType});
  }
  ranges.sort((a,b)=>a.offset-b.offset);
  ranges.forEach((r,i)=>{if(i) requireModel(r.offset>=ranges[i-1]!.offset+ranges[i-1]!.length);});
  return {ranges,triangles,copyright:String(asset.copyright??'')};
}
