import {Box3,LoadingManager,Mesh,NearestFilter,NearestMipmapNearestFilter,Texture,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {models} from '../forge/models.ts';
import {requireModel} from '../forge/glb.ts';

async function decode(bytes:ArrayBuffer){
  const manager=new LoadingManager();
  manager.setURLModifier(url=>{
    requireModel(url.startsWith('blob:'),'Referências externas proibidas.');
    return url;
  });
  let failed=false;
  manager.onError=()=>{failed=true;};
  const {scene}=await new GLTFLoader(manager).parseAsync(bytes,'');
  scene.updateMatrixWorld(true);
  const box=new Box3(),meshes:Mesh[]=[];
  scene.traverse(o=>{
    if(o instanceof Mesh){
      meshes.push(o);
      box.expandByObject(o,true);
    }
  });
  const size=box.getSize(new Vector3()).toArray();
  const center=box.getCenter(new Vector3());
  requireModel(!failed && meshes.length && size.every(n=>Number.isFinite(n)&&n>0),'Confira dimensões e texturas do modelo 3D.');
  return {meshes,center,base:box.min.y,size};
}
export async function measure(bytes:ArrayBuffer){
  const {meshes,size}=await decode(bytes);
  const images=new Set<ImageBitmap>();
  for(const o of meshes){
    o.geometry.dispose();
    for(const m of [o.material].flat()){
      for(const t of Object.values(m)) if(t instanceof Texture){images.add(t.image);t.dispose();}
      m.dispose();
    }
  }
  for(const i of images) i?.close?.();
  return size;
}
export async function customParts(id:string){
  const {bytes,meta:{factor,section}}=models.get(id)!;
  const {meshes,center,base}=await decode(bytes);
  const processed=new Set<Texture>();
  return meshes.map(o=>{
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
    geometry.translate(-center.x,-base,-center.z).scale(factor,factor,factor);
    if(!geometry.attributes.normal) geometry.computeVertexNormals();
    o.geometry.dispose();
    for(const m of [o.material].flat()) for(const t of Object.values(m)){
      if(!(t instanceof Texture) || processed.has(t)) continue;
      processed.add(t);
      const img=t.image as ImageBitmap;
      if(section==='prop' && Math.max(img.width,img.height)>256){
        const canvas=document.createElement('canvas');
        const k=256/Math.max(img.width,img.height);
        canvas.width=Math.max(1,Math.round(img.width*k));
        canvas.height=Math.max(1,Math.round(img.height*k));
        canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);
        t.image=canvas;
      }
      t.magFilter=NearestFilter;
      t.minFilter=NearestMipmapNearestFilter;
      t.generateMipmaps=true;
      t.needsUpdate=true;
    }
    return {geometry,material:o.material};
  });
}
