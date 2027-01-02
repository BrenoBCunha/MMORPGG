import {CanvasTexture, Color, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, NearestFilter, NearestMipmapNearestFilter, OrthographicCamera, PlaneGeometry, Scene, Vector3, DirectionalLight} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {rockPose} from '../forge/rock.ts';
import {rockContact,pack,treeCard,raster,alphaCaster,structure,liveGeometry,contactImage} from './pinavia-assets.js';
import {fenceParts} from './village-ground.js';
import {published} from '../forge/catalog.ts';
import village from '../data/regions/village.json' with {type:'json'};
import {footprint} from '../forge/placement.ts';

// Mantém apenas as peças decodificadas em uso. Os pacotes JSON são indivisíveis.
const isStandaloneGlb=item=>item.file.endsWith('.glb');
const packageName=item=>isStandaloneGlb(item)?null:item.file.split('/')[1].split('.')[0];
function applyRetroFilter(material){
  for(const mat of [material].flat()) if(mat?.map){
    mat.map.generateMipmaps=true;
    mat.map.magFilter=NearestFilter;
    mat.map.minFilter=NearestMipmapNearestFilter;
  }
}
const LOL_TINT=new Color(0.86*1.11,0.92*1.11,1.11*1.11);
const PH_TINT=new Color(0.86*0.96,0.92*1.035,1.11*1.065);
const SECTOR=16;
const sectorKey=(gx,gz)=>gx+','+gz;

async function load(item,renderer,data){
  const key=item.file.split('#')[1];
  const parts=[];
  let image,contact;
  if(item.category==='tree'){
    const card=await treeCard(data,key.split('/')[1],{value:.38});
    parts.push(card,alphaCaster(data,item.id,await raster(data.sun[item.id].image,false)));
    image=card.material.uniforms.rgb.value.image;
  }else if(item.render==='Depth Impostor' && item.category!=='building'){
    const model=village.outdoors[item.id];
    const {geo,mat,plane,shadowMat}=await structure(model,data,false,{
      saturation:{value:0},density:{value:80},debugZ:{value:false},real:{value:true}});
    parts.push({geometry:geo,material:mat,card:true},{geometry:plane,material:shadowMat,proxy:true});
    image=mat.uniforms.rgb.value.image;
  }else if(item.category==='building'){
    const model=village.arch.find(m=>m.id===item.id);
    const {geo,mat,plane,shadowMat}=await structure(model,data,true,{
      saturation:{value:.22},density:{value:96},debugZ:{value:false},real:{value:true}});
    parts.push({geometry:geo,material:mat,card:true},{geometry:plane,material:shadowMat,proxy:true});
    image=mat.uniforms.rgb.value.image;
    contact=new Image();
    contact.src=data[item.ao];
    await contact.decode();
  }else if(item.id==='Fence'){
    parts.push(...fenceParts(data,item));
  }else if(item.id.startsWith('glb-')){
    const {customParts}=await import('./custom-model.ts');
    parts.push(...await customParts(item.id));
  }else if(isStandaloneGlb(item)){
    const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+item.file);
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(o.isMesh){
        applyRetroFilter(o.material);
        parts.push({geometry:liveGeometry(o,village.outdoors[item.id]),material:o.material});
        o.geometry.dispose();
      }
    });
  }else{
    const {scene}=await new GLTFLoader().loadAsync(data[key]);
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(o.isMesh){
        parts.push({geometry:liveGeometry(o,village.outdoors[item.id]),material:o.material});
        o.geometry.dispose();
      }
    });
  }
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  canvas.width=canvas.height=128;
  if(image){
    const scale=124/Math.max(image.width,image.height);
    const w=image.width*scale,h=image.height*scale;
    ctx.drawImage(image,(128-w)/2,(128-h)/2,w,h);
  }else{
    const scene=new Scene(),cam=new OrthographicCamera(-1,1,1,-1,.1,30);
    cam.zoom=1.75/Math.hypot(...item.xyz);
    cam.updateProjectionMatrix();
    cam.position.set(3,2.7,4);
    if(item.id.startsWith('glb-')){
      const span=Math.hypot(...item.xyz);
      cam.position.normalize().multiplyScalar(span*2).y+=item.xyz[1]/2;
      cam.near=span*.01;
      cam.far=span*4;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(0,item.xyz[1]/2,0);
    const light=new DirectionalLight(0xffe6c4,2.22);
    light.position.set(-24,31,18);
    scene.add(light,new HemisphereLight(0xe4eefc,0x877556,1.06));
    for(const part of parts) scene.add(new Mesh(part.geometry,part.material));
    const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;
    const side=Math.min(w,h);
    renderer.setViewport(0,0,side,side);
    renderer.render(scene,cam);
    renderer.setViewport(0,0,w,h);
    const size=side*renderer.getPixelRatio();
    ctx.drawImage(renderer.domElement,0,renderer.domElement.height-size,size,size,0,0,128,128);
  }
  const thumbnail=canvas.toDataURL();
  let alpha;
  if(image){
    ctx.clearRect(0,0,128,128);
    ctx.drawImage(image,0,0,128,128);
    alpha=ctx.getImageData(0,0,128,128).data;
  }
  function dispose(){
    const textures=new Set();
    for(const {geometry,material} of parts){
      geometry.dispose();
      for(const mat of [material].flat()){
        for(const v of Object.values(mat)) if(v?.isTexture) textures.add(v);
        for(const u of Object.values(mat.uniforms??{})) if(u.value?.isTexture) textures.add(u.value);
        mat.dispose();
      }
    }
    if(item.id!=='Fence') for(const t of textures) t.dispose();
  }
  return {parts,alpha,contact,thumbnail,dispose};
}

export class ForgeAssets {
  cache=new Map();
  group=new Group();
  marker=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({transparent:true,opacity:.55,depthTest:false}));
  ao=new CanvasTexture(document.createElement('canvas'));
  shade=new CanvasTexture(document.createElement('canvas'));
  sectors=new Map();
  constructor(view){
    this.view=view;
    this.marker.visible=false;
    this.marker.rotation.x=-Math.PI/2;
    this.marker.renderOrder=10;
    view.scene.add(this.group,this.marker);
    this.ao.flipY=false;
    this.ao.image.width=this.ao.image.height=1024;
    this.shade.flipY=false;
    this.shade.image.width=this.shade.image.height=1024;
  }
  packages=new Map();
  thumbnails=new Map();
  data(item){
    if(item.id==='Fence') return this.view.textures;
    if(isStandaloneGlb(item)) return Promise.resolve(null);
    const name=packageName(item);
    if(!this.packages.has(name)){
      const controller=new AbortController();
      const ready=pack(name,controller.signal).catch(error=>{
        if(this.packages.get(name)?.ready===ready) this.packages.delete(name);
        throw error;
      });
      this.packages.set(name,{ready,controller});
    }
    return this.packages.get(name).ready;
  }
  thumbnail(item){
    if(this.cache.has(item.id)) return this.acquire(item.id);
    // Miniaturas inativas só decodificam a cor, sem criar recursos WebGL.
    if(!this.thumbnails.has(item.id)){
      const ready=this.data(item).then(async data=>{
        if(item.render==='3D'){
          const temp=await load(item,this.view.renderer,data);
          temp.dispose();
          this.view.draw();
          return temp.thumbnail;
        }
        const image=new Image();
        const key=item.file.split('#')[1];
        image.src=item.category==='tree'
          ? key.split('/').reduce((node,k)=>node[k],data).color
          : data[item.preview];
        await image.decode();
        const canvas=document.createElement('canvas');
        const k=124/Math.max(image.width,image.height);
        canvas.width=canvas.height=128;
        const w=image.width*k,h=image.height*k;
        canvas.getContext('2d').drawImage(image,(128-w)/2,(128-h)/2,w,h);
        return canvas.toDataURL();
      }).catch(()=>{this.thumbnails.delete(item.id);});
      this.thumbnails.set(item.id,ready);
    }
    return this.thumbnails.get(item.id);
  }
  acquire(id){
    if(!this.cache.has(id)){
      const entry={},item=published.get(id);
      this.cache.set(id,entry);
      entry.ready=this.data(item).then(data=>{
        if(this.cache.get(id)===entry) return load(item,this.view.renderer,data);
      }).then(resource=>{
        if(!resource) return;
        if(this.cache.get(id)!==entry){resource.dispose();return;}
        entry.resource=resource;
        this.rebuild(id);
        return resource.thumbnail;
      }).catch(e=>{
        if(this.cache.get(id)!==entry) return;
        this.cache.delete(id);
        console.error(e);
        document.getElementById('notice').textContent='Não foi possível carregar '+published.get(id).name+'.';
      });
    }
    return this.cache.get(id).ready;
  }
  sync(map,active){
    const same=this.map===map && active===this.active;
    this.active=active;
    this.map=map;
    if(same && !this.preview && !this.batch){
      this.marker.visible=false;
      this.view.draw();
      return;
    }
    this.batch=undefined;
    this.preview=undefined;
    this.marker.visible=false;
    const needed=new Set(map.source.objects.map(p=>p.asset).filter(id=>published.has(id)));
    if(active) needed.add(active);
    for(const [id,entry] of this.cache) if(!needed.has(id)){
      this.cache.delete(id);
      for(const part of entry.resource?.parts??[]) if(part.mesh){
        this.group.remove(part.mesh);
        part.mesh.dispose();
      }
      entry.resource?.dispose();
    }
    const files=new Set([...needed].map(id=>packageName(published.get(id))).filter(Boolean));
    const section=published.get(active)?.section;
    if(section){
      for(const m of published.values()) if(m.section===section){
        const pkg=packageName(m);
        if(pkg) files.add(pkg);
      }
    }
    for(const [name,entry] of this.packages) if(!files.has(name)){
      entry.controller.abort();
      this.packages.delete(name);
    }
    for(const id of needed) this.acquire(id);
    this.rebuild();
  }
  indexed=new Set();
  updateSectors(objects){
    const next=new Set(objects);
    const dirty=new Set();
    const visit=(o,add)=>{
      const {area}=footprint(o);
      const hx=Math.max(.3,area.width/2),hz=Math.max(.3,area.depth/2);
      for(let gx=Math.floor((o.x-hx)/SECTOR);gx<=Math.floor((o.x+hx)/SECTOR);gx++){
        for(let gz=Math.floor((o.z-hz)/SECTOR);gz<=Math.floor((o.z+hz)/SECTOR);gz++){
          const key=sectorKey(gx,gz);
          if(!add){dirty.add(key);continue;}
          let list=this.sectors.get(key);
          if(!list){list=[];this.sectors.set(key,list);}
          list.push(o);
        }
      }
    };
    for(const o of this.indexed) if(!next.has(o)) visit(o,false);
    for(const key of dirty){
      const keep=this.sectors.get(key).filter(o=>next.has(o));
      if(keep.length) this.sectors.set(key,keep);
      else this.sectors.delete(key);
    }
    for(const o of next) if(!this.indexed.has(o)) visit(o,true);
    this.indexed=next;
  }
  updateShade(){
    const size=this.map.source.size;
    const sctx=this.shade.image.getContext('2d');
    sctx.setTransform(1,0,0,1,0,0);
    sctx.globalCompositeOperation='source-over';
    sctx.fillStyle='black';
    sctx.fillRect(0,0,1024,1024);
    const k=1024/size;
    sctx.setTransform(k,0,0,k,512,512);
    sctx.globalCompositeOperation='lighten';

    this.updateSectors(this.map.source.objects.filter(o=>published.has(o.asset)));
    for(const o of this.map.source.objects){
      const item=published.get(o.asset);
      if(!item) continue;
      if(item.category==='tree'){
        sctx.save();
        sctx.translate(o.x,o.z);
        sctx.scale(item.xyz[0]*o.scale*1.12+.13,item.xyz[2]*o.scale*.96+.12);
        const g=sctx.createRadialGradient(0,0,0,.08,-.06,1);
        g.addColorStop(0,'#009000');
        g.addColorStop(.35,'#005000');
        g.addColorStop(1,'#000');
        sctx.fillStyle=g;
        sctx.fillRect(-1,-1,2.2,2.2);
        sctx.restore();
      }else if(item.category==='rock'){
        rockContact(sctx,o,this.map.field.height);
      }else if(item.section==='prop' || item.category==='plant'){
        sctx.save();
        sctx.translate(o.x,o.z);
        if(o.yaw) sctx.rotate(-o.yaw);
        const pad=.08*o.scale;
        sctx.scale(.67*item.xyz[0]*o.scale+pad,.67*item.xyz[2]*o.scale+pad);
        const g=sctx.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,o.decorative || item.category==='plant'?'#005600':'#009a00');
        g.addColorStop(1,'#000');
        sctx.fillStyle=g;
        sctx.fillRect(-1,-1,2,2);
        sctx.restore();
      }
    }

    this.shade.needsUpdate=true;
  }
  rebuild(loaded){
    const {size,objects}=this.map.source;
    const ctx=this.ao.image.getContext('2d');
    if(!loaded){
      this.updateShade();
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='white';
      ctx.fillRect(0,0,1024,1024);
    }
    ctx.globalCompositeOperation='darken';
    for(const [id,{resource}] of this.cache){
      if(!resource || (loaded && loaded!==id)) continue;
      const rows=objects.filter(o=>o.asset===id);
      for(const p of rows) if(resource.contact)
        contactImage(ctx,resource.contact,size,p.x,p.z,p.scale);
      for(const part of resource.parts){
        this.reserve(part,id,rows,rows.length+1);
      }
    }
    this.ao.needsUpdate=true;
    this.instances(loaded?new Set([loaded]):undefined);
  }
  reserve(part,id,rows,count){
    if(!part.mesh || part.mesh.instanceMatrix.count<count){
      if(part.mesh){
        this.group.remove(part.mesh);
        part.mesh.dispose();
      }
      const capacity=2**Math.ceil(Math.log2(count));
      const mesh=new InstancedMesh(part.geometry,part.material,capacity);
      mesh.frustumCulled=false;
      mesh.castShadow=!part.card;
      mesh.receiveShadow=!part.proxy;
      this.group.add(mesh);
      part.mesh=mesh;
    }
    part.mesh.userData={id,rows,part};
    return part.mesh;
  }
  showGroup(rows,ids){
    const changed=new Set(this.batch?.byAsset.keys());
    this.batch=undefined;
    if(rows){
      const byAsset=new Map();
      for(const o of rows){
        const list=byAsset.get(o.asset)??[];
        list.push(o);
        changed.add(o.asset);
        byAsset.set(o.asset,list);
      }
      this.batch={byAsset,ids};
    }
    if(changed.size) this.instances(changed);
  }
  instances(changed){
    const matrix=new Matrix4();
    for(let mesh of [...this.group.children]){
      const {id,rows,part}=mesh.userData;
      if(changed && !changed.has(id)) continue;
      const item=published.get(id);
      const extra=this.batch?.byAsset.get(id);
      const list=extra?rows.filter(o=>!this.batch.ids.has(o.id)):rows.filter(o=>o.id!==this.preview?.id);
      if(extra){
        for(const o of extra) list.push(o);
        if(list.length>mesh.instanceMatrix.count) mesh=this.reserve(part,id,rows,list.length);
      }
      if(this.preview?.asset===id && (item.category==='rock' || !list.some(o=>o.x===this.preview.x && o.z===this.preview.z)))
        list.push(this.preview);
      mesh.count=list.length;
      // Sem instâncias não há atributo instanceColor para o shader da copa.
      mesh.visible=list.length>0;
      list.forEach((p,i)=>{
        const scale=p.scale*(item.category==='tree'?item.xyz[1]:1);
        const y=this.map.field.height(p.x,p.z)-item.sink*p.scale;
        if(item.category==='rock') rockPose(p,this.map.field.height(p.x,p.z)).matrix(matrix);
        else matrix.makeRotationY(p.yaw).scale(new Vector3(scale,scale,scale)).setPosition(p.x,y,p.z);
        mesh.setMatrixAt(i,matrix);
        if(part.card && item.category==='tree') mesh.setColorAt(i,item.id.startsWith('lol')?LOL_TINT:PH_TINT);
      });
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
      mesh.boundingSphere=null;
    }
    this.view.draw();
  }
  mark(p,color){
    this.marker.visible=!!p;
    if(p){
      const {area}=footprint(p);
      this.marker.material.color.set(color);
      this.marker.scale.set(area.width,area.depth,1);
      this.marker.position.set(p.x,this.map.field.height(p.x,p.z)+.03,p.z);
    }
    this.view.draw();
  }
  show(p,error){
    if(this.preview || p){
      const changed=new Set([this.preview?.asset,p?.asset]);
      this.preview=p;
      this.instances(changed);
    }
    this.mark(p,error?0xff3636:0x41ff98);
  }
  // A câmera superior usa a projeção física desenhada pelo editor. Na isométrica,
  // a placa é orientada no shader, por isso o teste de alfa usa o plano da câmera.
  pick(p){
    const {camera,ray,top}=this.view;
    let nearest=Infinity,found;
    if(!top) for(const mesh of this.group.children){
      const {part,rows,id}=mesh.userData;
      if(part.proxy) continue;
      if(!part.card){
        const hit=ray.intersectObject(mesh,false)[0];
        if(hit && hit.distance<nearest){found=rows[hit.instanceId];nearest=hit.distance;}
        continue;
      }
      const geo=part.geometry;
      if(!geo.boundingBox) geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      const alpha=this.cache.get(id).resource.alpha;
      const matrix=new Matrix4();
      rows.forEach((o,i)=>{
        mesh.getMatrixAt(i,matrix);
        const origin=new Vector3().setFromMatrixPosition(matrix);
        const distance=origin.clone().sub(ray.ray.origin).dot(ray.ray.direction);
        if(distance>=nearest) return;
        const delta=ray.ray.origin.clone().sub(origin).applyQuaternion(camera.quaternion.clone().invert());
        const u=(delta.x/matrix.elements[0]-min.x)/(max.x-min.x);
        const v=(max.y-delta.y/matrix.elements[0])/(max.y-min.y);
        if(u>=0 && u<1 && v>=0 && v<1 && alpha[4*(Math.floor(v*128)*128+Math.floor(u*128))+3]>96){
          found=o;nearest=distance;
        }
      });
    }
    if(found) return found;
    const candidates=this.sectors.get(sectorKey(Math.floor(p.x/SECTOR),Math.floor(p.z/SECTOR)))??[];
    let best,bestDistance=Infinity;
    for(const o of candidates){
      const {area}=footprint(o);
      if(Math.abs(o.x-p.x)<=Math.max(.3,area.width/2) && Math.abs(o.z-p.z)<=Math.max(.3,area.depth/2)){
        const dist=Math.hypot(o.x-p.x,o.z-p.z);
        if(dist<bestDistance){best=o;bestDistance=dist;}
      }
    }
    return best;
  }
}
