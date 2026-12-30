// Adapters for the pinned standalone Three.js bundle from M2.5.7.
const [Mesh,Plane,Box,Basic,Shader,Texture,Scene,Vec,Target,Depth,Loader,Navigation,Instances,Group]=
  [X,sp,np,gu,fp,So,lc,W,To,Ef,n3,D,wd,tc]
const start={x:11.4,z:8.8,headingDegrees:45}
const state={start,plan,shade:{value:null},contact:{value:1},cast:{value:1},sprites,init,draw,
  mapTrees:()=>active.filter(t=>Math.max(Math.abs(t.x),Math.abs(t.z))<64)}
function plan(map){
  // Preserve normalized atlas pivots. The depth proxy and ground contact read these dimensions too.
  const homes=[[-7.1,3,1.72],[5.1,-10.3,2.25],[-16.3,-20.5,2.12],[13.6,5.3,1.6]]
  map.houses.forEach((h,i)=>{
    const [x,z,k]=homes[i]
    Object.assign(h,{x,z,width:h.width*k,depth:h.depth*k,height:h.height*k})
  })
  Object.assign(map.houses[3],{width:6.9,depth:4.65,height:9.3})
  map.trails[0].splice(5,4,[-23,-19],[-22,-15],[-16,-14],[-11,-14],[-6,-10])
  map.trails[2].splice(0,4,[-1,1],[-1.6,7.9],[-9,9],[-18,7])
  map.trails[3].splice(1,5,[4,-2],[12,-3],[14,-13],[12,-23],[4,-28])
  map.trails[4]=[[-16,-14],[-16,-16.45]]
  map.trails[5]=[[14.3,9.8],[14.1,7.75]]
  map.trails.push([[-7,8.6],[-7,6.8]],[[5,-2.1],[5,-5.15]])
  map.plots[0]=[-16,1,7,7]
  map.plots[3]=[-27,-13.7,6.5,8]
  map.plots[5]=[19,-5,3,4]
  map.fences.splice(0,4,[-9.65,7.65,2.35,.16],[11.5,-10,.16,4.4],[-12,1,.16,7.2],[-16,-2.7,6.1,.16])
  map.fences[6]=[-22.4,-21,.16,4.5]
  map.barrels.splice(0,6,[-2.6,4.73],[-2.6,3.91],[9,-4.45],[9.8,-4.45],[-12.7,-15.95],[9.45,6.66])
  map.barrels[7]=[-4.6,7.32]
  map.groves.splice(0,6,[-12.5,6.4,7.8,0],[-11.5,1,7.2,1],[-11.5,-1.8,6.4,2],[1,-16.8,7.6,0],[6,-16.7,7.2,1],[10.9,-6.7,6.8,2])
}
const panel=document.createElement('details')
panel.id='pinelab'
panel.open=true
panel.innerHTML=`<style>
#pinelab{position:fixed;z-index:99;right:14px;top:78px;width:244px;padding:12px 15px;background:#14211ff2;border:1px solid #c4ac7866;border-radius:9px;color:#eee6d5;font:13px/1.45 system-ui;box-shadow:0 6px 26px #0004;max-height:calc(100vh - 145px);overflow:auto}
#pinelab summary{color:#ffdc92;font:bold 17px Georgia;cursor:pointer}
#pinelab label{display:flex;align-items:center;justify-content:space-between;margin:6px 0}
#pinelab select,#pinelab button{background:#293634;color:inherit;border:1px solid #ffffff30;padding:4px;border-radius:4px;max-width:150px}
#pinelab button{width:auto;height:auto;display:inline-block;font:inherit;padding:3px 7px;cursor:pointer}
#pinelab input{accent-color:#dfa952}
#pinelab output{display:block;border-top:1px solid #ffffff24;margin-top:8px;padding-top:7px;color:#c6d6cd;font-size:12px;font-variant-numeric:tabular-nums}
#pinelab:not([open]){width:auto}
</style><summary>Bosque · M2.5.8</summary>
<label>Vegetação<select id="mode"><option value="sprite">Sprites</option><option value="full">3D integral</option><option value="lod" selected>3D com LOD</option></select></label>
<label>Material<select id="variant"><option value="A">A · PBR</option><option value="B" selected>B · PBR + AO</option><option value="C">C · Luz baked</option></select></label>
<label>Pinheiro<select id="kind"><option value="">Mistura natural</option></select></label>
<label>Detalhe<select id="level"><option value="-1">Automático</option><option value="0">LOD 0</option><option value="1">LOD 1</option><option value="2">LOD 2</option><option value="3">Billboard</option></select></label>
<label>Grade das árvores<select id="grid"><option value="0">Desligada</option><option value="48">48 px/m</option><option value="64">64 px/m</option><option value="80" selected>80 px/m</option></select></label>
<label>Árvores<select id="count"><option>1</option><option>25</option><option>100</option><option>300</option><option value="0" selected>Floresta</option></select></label>
<label>Folhagem<select id="filter"><option value="0.38">Recorte 38%</option><option value="0.55">Recorte 55%</option><option value="0.25">Recorte 25%</option><option value="nearest">Nearest 38%</option></select></label>
<label>Zoom<input id="zoomLab" type="range" min=".7" max="1.8" step=".1" value=".8"></label>
<label>AO das árvores<input type="checkbox" id="ao" checked></label>
<label>Sombras<input type="checkbox" id="sun" checked></label>
<label>Revelar avatar<input type="checkbox" id="reveal" checked></label>
<label>Colisores<input type="checkbox" id="boxes"></label>
<button id="grove">Bosque</button> <button id="village">Vila</button> <button id="house">Casa</button> · L oculta
<output>Carregando pinheiros…</output>
<small><a style="color:#bfb69b" href="https://sketchfab.com/3d-models/pine-trees-pack-lowpoly-game-ready-lods-e1e9c07b8e2e445c943fec660beefba2" target="_blank" rel="noopener">Pine Trees Pack</a> · LOLIPOP · <a style="color:#bfb69b" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>Escala, materiais e luz adaptados</small>`
document.body.append(panel)
const ui=Object.fromEntries([...panel.querySelectorAll('[id]')].map(el=>[el.id,el]))
const report=panel.querySelector('output')
const clearing={x:-40,z:-27,headingDegrees:60}
let renderer,scene,camera,light,hero,region,reset,zoom,house,reference,focus,art,atlas,all,active,base,guide
let rt,ortho,screen,uniforms,ready=false,last=0,prev=0,frames=[],loadTime=0
const spriteGroup=new Group()
let cacheKey='',dirty=true
const parts=new Map(),buckets=new Map(),mats=new Map(),scratch=new Group()
const categories=['sapling','small','medium','big','large']
const ranges=[[.8,2],[3,5],[6,9],[10,15],[15,22]]
const fract=x=>x-Math.floor(x)
function sprites(world,assets,data,size,list,point){
  art=assets;focus=point
  base=list.find(t=>t.key==='Timberstone')
  const rest=list.filter(t=>t!==base&&(t.building||t.small))
  d8(world,assets,rest,point)
  all=list.filter(t=>!t.building&&!t.small)
  all.sort((a,b)=>Math.hypot(a.x-clearing.x,a.z-clearing.z)-Math.hypot(b.x-clearing.x,b.z-clearing.z))
  for(const [i,t] of all.entries()){
    const r=fract(Math.sin(t.x*34.1+t.z*18.67)*8391)
    t.category=i===0?2:r<.08?0:r<.28?1:r<.76?2:r<.96?3:4
    t.seed=fract(Math.sin(i+128)*38521)
    t.form=1+(t.variant??i%3)
    t.last=-1
  }
  active=all
  const underlay=state.shade.value.image
  atlas=items=>r8(assets,data,size,items,underlay)
  world.add(spriteGroup)
  reference=new Group()
  d8(reference,assets,[base],point)
  world.add(reference)
}
function selectTree(t){
  const key=ui.kind.value||'Pine_'+categories[t.category]+'_'+t.form
  const cat=categories.indexOf(key.split('_')[1])
  const [lo,hi]=ranges[cat]
  t.treeKey=key
  t.meters=lo+(hi-lo)*t.seed
  t.last=-1
}
function configureMap(spawn){
  const count=+ui.count.value
  active=count?all.slice(0,count):all
  const objects=region.data.objects.filter(t=>t.kind!=='tree')
  const trunks=active.filter(t=>Math.max(Math.abs(t.x),Math.abs(t.z))<64).map(t=>({...t,width:t.width||.6,depth:t.depth||.6}))
  const nav=new Navigation(64,g.player.radius,[...objects,...region.data.exits,...trunks])
  state.nav=nav
  state.active=active
  const point=spawn||{x:hero.position.x,z:hero.position.z,headingDegrees:hero.rotation.y*180/Math.PI}
  reset(nav,nav.isWalkable(point)?point:clearing)
  state.refreshMap?.()
  if(guide){scene.remove(guide);guide.dispose();guide.geometry.dispose();guide.material.dispose()}
  const blocks=[...objects.filter(t=>t.kind==='house'),...trunks]
  guide=new Instances(new Box(),new Basic({color:0xffc158,wireframe:true,depthTest:false}),blocks.length)
  blocks.forEach((t,i)=>{
    scratch.scale.set(t.width,.32,t.depth)
    scratch.position.set(t.x,.17,t.z)
    scratch.updateMatrix()
    guide.setMatrixAt(i,scratch.matrix)
  })
  guide.renderOrder=999
  scene.add(guide)
}
function change(spawn){
  const sprite=ui.mode.value==='sprite'
  if(spawn||state.quantity!==ui.count.value){
    configureMap(spawn||clearing)
    state.quantity=ui.count.value
  }
  const key=ui.count.value+'-'+sprite
  if(cacheKey!==key){
    cacheKey=key
    const old=new Set()
    for(const obj of spriteGroup.children){obj.geometry.dispose();old.add(obj.material)}
    old.forEach(m=>m.dispose())
    spriteGroup.clear()
    if(sprite)d8(spriteGroup,art,active,focus)
    const {shade,blend}=atlas([{...base,model:true},...(sprite?active:[])])
    blend.dispose()
    state.shade.value.dispose()
    state.shade.value=shade
  }
  for(const el of [ui.grid,ui.kind,ui.filter,ui.variant])el.disabled=sprite
  ui.reveal.disabled=sprite
  ui.level.disabled=ui.mode.value!=='lod'
  ui.ao.disabled=sprite||ui.variant.value==='A'
  reveal.value=ui.reveal.checked
  guide.visible=ui.boxes.checked
  state.cast.value=+ui.sun.checked
  light.castShadow=ui.sun.checked
  for(const t of active)selectTree(t)
  for(const [original,set] of mats){
    const map=original.map
    const cut=original.userData.cut
    if(cut&&map.userData.filter!==ui.filter.value){
      map.userData.filter=ui.filter.value
      map.magFilter=ui.filter.value==='nearest'?wn:1006
      map.minFilter=ui.filter.value==='nearest'?1004:1008
      map.needsUpdate=true
    }
    for(const [name,m] of Object.entries(set)){
      m.alphaTest=cut?(+ui.filter.value||.38):0
      m.aoMap=name!=='A'&&ui.ao.checked?original.aoMap:null
      m.aoMapIntensity=.78
      m.needsUpdate=true
    }
  }
  dirty=true
  update()
}
const suppress={value:false},reveal={value:true}
function register(obj){
  const {pine,lod,part}=obj.userData
  if(!pine)throw Error('Pinheiro sem metadados')
  const key=pine+'/'+lod
  if(!parts.has(key))parts.set(key,[])
  parts.get(key).push(obj)
  const src=obj.material
  if(mats.has(src))return
  src.userData.cut=part==='leaf'
  const a=src.clone(),b=src.clone(),c=new Basic({map:src.map,side:src.side,vertexColors:true})
  for(const m of [a,b,c]){
    m.vertexColors=m===c
    m.transparent=false
    m.depthWrite=true
    m.shadowSide=2
    // Skip rasterization of tree colour in the main scene, keep the native depth shadow shader.
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{hidePine:suppress,reveal,pineFocus:{value:focus}})
      shader.vertexShader='varying vec3 pineDelta; uniform vec3 pineFocus;\n'+shader.vertexShader
      shader.fragmentShader='varying vec3 pineDelta; uniform bool reveal;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>',`#include <alphatest_fragment>
        if(reveal && pineDelta.z>.05) {
          float radius=length(pineDelta.xy*vec2(1.,.77));
          float threshold=smoothstep(.49,1.12,radius);
          float hash=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(threshold<hash+.001 && threshold<1.)discard;
        }`)
      shader.vertexShader='uniform bool hidePine;\n'+shader.vertexShader.replace(
        '#include <project_vertex>','#include <project_vertex>\npineDelta=mvPosition.xyz-(viewMatrix*vec4(pineFocus,1.)).xyz; if(hidePine)gl_Position=vec4(2.,2.,2.,1.);')
    }
  }
  mats.set(src,{A:a,B:b,C:c})
}
let anchorX=Infinity,anchorZ=Infinity,priorZoom=0
function choose(t,d){
  if(ui.mode.value==='full')return 0
  if(+ui.level.value>=0)return +ui.level.value
  const size=t.meters*camera.zoom*innerHeight/14
  const bias=size<100?5:size>540?-3:0
  const range=d+bias
  const limits=[8,15,23]
  let n=t.last<0?0:t.last
  while(n<3&&range>limits[n]+.75)n++
  while(n>0&&range<limits[n-1]-.75)n--
  return n
}
function update(){
  const pos=hero.position
  if(!dirty&&Math.hypot(anchorX-pos.x,anchorZ-pos.z)<.45&&priorZoom===camera.zoom)return
  anchorX=pos.x;anchorZ=pos.z;priorZoom=camera.zoom
  dirty=false
  const groups=new Map()
  const counts=[0,0,0,0]
  const sprite=ui.mode.value==='sprite'
  const half=(camera.right-camera.left)/2/camera.zoom
  const vertical=camera.top/camera.zoom
  if(!sprite)for(const t of active){
    const dx=t.x-pos.x,dz=t.z-pos.z
    // Include trees just outside the viewport that can still cast a shadow into it.
    const x=(dx-dz)*Math.SQRT1_2, drop=(dx+dz)/Math.sqrt(6)
    if(x>half+4+t.meters*.42||x< -half-4-t.meters*1.32||
      drop< -vertical-4-t.meters*.4||drop>vertical+4+t.meters*1.18)continue
    const level=choose(t,Math.hypot(dx,dz))
    if(level!==t.last&&t.last>=0)state.transitions++
    t.last=level
    counts[level]++
    const id=t.treeKey+'/'+level
    if(!groups.has(id))groups.set(id,[])
    groups.get(id).push(t)
  }
  for(const mesh of buckets.values())mesh.visible=false
  for(const [id,trees] of groups){
    for(const src of parts.get(id)){
      let mesh=buckets.get(src)
      if(!mesh||mesh.instanceMatrix.count<trees.length){
        if(mesh){scene.remove(mesh);mesh.dispose()}
        mesh=new Instances(src.geometry,src.material,Math.max(16,2**Math.ceil(Math.log2(trees.length))))
        mesh.layers.set(1)
        mesh.castShadow=true
        buckets.set(src,mesh)
        scene.add(mesh)
      }
      mesh.visible=true
      mesh.material=mats.get(src.material)[ui.variant.value]
      mesh.receiveShadow=ui.variant.value!=='C'
      mesh.count=trees.length
      trees.forEach((t,i)=>{
        scratch.scale.setScalar(t.meters)
        scratch.position.set(t.x,0,t.z)
        scratch.updateMatrix()
        mesh.setMatrixAt(i,scratch.matrix)
      })
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  state.lods=counts
}
async function init(data,restart,setZoom){
  region=data;reset=restart;zoom=setZoom
  try{
    const image=new Image()
    image.src=files.ao
    const [pine,cottage]=await Promise.all([new Loader().loadAsync(files.pines),new Loader().loadAsync(files.model),image.decode()])
    house=cottage.scene.children[0]
    const ao=new Texture(image)
    ao.channel=1;ao.flipY=false;ao.needsUpdate=true
    house.material.aoMap=ao
    house.material.aoMapIntensity=.68
    house.position.set(base.x,0,base.z)
    house.scale.setScalar(9.3/9)
    house.castShadow=house.receiveShadow=true
    reference.visible=false
    scene.add(house)
    pine.scene.children.forEach(register)
    if(parts.size!==60)throw Error('Inventário LOD incompleto')
    for(const [i,cat] of categories.entries())for(let j=1;j<=3;j++){
      const label=['Muda','Jovem','Médio','Adulto','Grande'][i]+' '+j
      ui.kind.add(new Option(label,'Pine_'+cat+'_'+j))
    }
    for(const obj of scene.children)if(obj.isLight)obj.layers.enable(1)
    camera.layers.enable(1)
    window.addEventListener('resize',()=>{dirty=true})
    panel.onchange=e=>{
      e.target.blur()
      if(e.target!==ui.zoomLab)change()
    }
    ui.zoomLab.oninput=()=>zoom(+ui.zoomLab.value)
    ui.grove.onclick=()=>reset(state.nav,clearing)
    ui.village.onclick=()=>reset(state.nav,{x:.4,z:.3,headingDegrees:42})
    ui.house.onclick=()=>reset(state.nav,start)
    window.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat)panel.hidden=!panel.hidden})
    Object.assign(state,{ui,scene,hero,light,camera,renderer,region,reset,parts,house,change,all,buckets,transitions:0})
    zoom(.8)
    change(start)
    window.forest=state
    ready=true
  }catch(e){report.textContent=e.message;console.error(e)}
}
/*shared*/
const pivot=new Vec()
function draw(r,world,cam,sun,avatar){
  renderer=r;scene=world;camera=cam;light=sun;hero=avatar
  if(!ready){r.render(world,cam);return}
  r.info.autoReset=false
  r.info.reset()
  update()
  const grid=+ui.grid.value
  if(!grid||ui.mode.value==='sprite'){
    state.ppm=0
    r.render(world,cam)
  }else{
    const width=2*Math.ceil((cam.right-cam.left)/cam.zoom/2+1)
    const height=2*Math.ceil(cam.top/cam.zoom+1)
    target(grid,width,height)
    suppress.value=true
    r.render(world,cam)
    suppress.value=false
    // Snap the viewport crop to an absolute world lattice, independent of zoom/DPR.
    pivot.set(0,0,0).applyMatrix4(cam.matrixWorldInverse)
    pivot.x-=Math.round(pivot.x*grid)/grid
    pivot.y-=Math.round(pivot.y*grid)/grid
    ortho.position.copy(cam.position)
    ortho.quaternion.copy(cam.quaternion)
    ortho.left=pivot.x-width/2;ortho.right=pivot.x+width/2
    ortho.top=pivot.y+height/2;ortho.bottom=pivot.y-height/2
    ortho.updateProjectionMatrix()
    r.shadowMap.autoUpdate=false
    r.setRenderTarget(rt)
    r.setClearColor(0,0)
    r.render(world,ortho)
    r.setRenderTarget(null)
    r.setClearColor(2436400)
    r.shadowMap.autoUpdate=true
    pivot.applyMatrix4(cam.projectionMatrix)
    uniforms.center.value.set(pivot.x,pivot.y)
    uniforms.extent.value.set(width*cam.zoom/(cam.right-cam.left),height*cam.zoom/(cam.top-cam.bottom))
    r.autoClear=false
    r.render(screen,cam)
    r.autoClear=true
    state.ppm=rt.height/(ortho.top-ortho.bottom)
  }
  const now=performance.now()
  if(!loadTime)loadTime=now
  if(prev)frames.push(now-prev)
  prev=now
  if(now-last<650||!frames.length)return
  last=now
  ui.zoomLab.value=cam.zoom
  const mean=frames.reduce((a,b)=>a+b,0)/frames.length
  const p95=frames.sort((a,b)=>a-b)[Math.floor(.95*frames.length)]
  frames=[]
  const {calls,triangles}=r.info.render
  state.stats={mean,p95,calls,triangles,textures:r.info.memory.textures,loadTime}
  report.innerHTML=`${(1000/mean).toFixed(1)} FPS · ${mean.toFixed(1)} ms · p95 ${p95.toFixed(1)} ms<br>
  ${triangles.toLocaleString('pt-BR')} tri · ${calls} draws · ${r.info.memory.textures} texturas<br>
  ${active.length} árvores · carga ${(loadTime/1000).toFixed(2)} s<br>
  LOD 0 / 1 / 2 / 3 · ${state.lods.join(' / ')}`
}
return state
