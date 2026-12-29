// Loaded in the v4 module. Keep bundle-specific bindings here.
const [Mesh, Plane, Box, Basic, Shader, Texture, Scene, Vec, Target, Depth, Loader, Navigation] =
  [X, sp, np, gu, fp, So, lc, W, To, Ef, n3, D]
const start={x:11.4,z:8.8,headingDegrees:45}
const state={start,shade:{value:null},contact:{value:1},cast:{value:1},sprites,init,draw}
const panel=document.createElement('details')
panel.open=true
panel.innerHTML=`<style>
#timber{position:fixed;z-index:99;right:14px;top:78px;width:234px;padding:12px 15px;background:#141f1ff2;border:1px solid #c4ac785e;border-radius:9px;color:#ede7d6;font:13px/1.55 system-ui;box-shadow:0 5px 26px #0004;max-height:calc(100vh - 150px);overflow:auto}
#timber button{width:auto;height:auto;display:inline-block;font:inherit;margin:8px 6px 0 0;padding:3px 9px} #timber summary#timber summary{color:#ffdc92;font:bold 16px Georgia;cursor:pointer}
#timber label{display:flex;align-items:center;justify-content:space-between;margin-top:7px}
#timber select,#timber button{background:#293536;color:inherit;border:1px solid #ffffff30;padding:4px;border-radius:4px}
#timber input{accent-color:#dfa952}#timber output{display:block;border-top:1px solid #ffffff24;margin-top:10px;padding-top:8px;color:#c6d6cd;font-size:12px;font-variant-numeric:tabular-nums}
#timber:not([open]){width:auto}
</style><summary>Timberstone · M2.5.7</summary>
<label>Variante<select id="variant"><option value="S">Sprite v4</option><option value="A">A · PBR</option><option value="B">B · PBR + AO</option><option value="C" selected>C · Completo</option></select></label>
<label>Bake<select id="res"><option>2048</option><option>4096</option></select></label>
<label>Grade<select id="grid"><option value="0">Desligada</option><option value="48">48 px/m</option><option value="64" selected>64 px/m</option><option value="80">80 px/m</option></select></label>
<label>Escala<select id="scale"><option value="1">Original</option><option value="2">Humana</option></select></label>
<label>Comparar<select id="pair"><option value="0">Uma casa</option><option value="1">+ Sprite</option><option value="2">+ 3D</option></select></label>
<label>Zoom<input id="zoomLab" type="range" min=".7" max="1.8" step=".1" value="1"></label>
<label>Oclusão ambiente<input type="checkbox" id="ao" checked></label>
<label>Sombras<input type="checkbox" id="sun" checked></label>
<label>Colisores<input type="checkbox" id="boxes"></label>
<button id="homeLab">Voltar à casa</button> · L oculta
<output>Preparando materiais…</output>`
panel.id='timber'
document.body.append(panel)
const ui=Object.fromEntries([...panel.querySelectorAll('[id]')].map(el=>[el.id,el]))
const report=panel.querySelector('output')
let renderer,scene,camera,light,hero,source,materials,region,reset,original,reference,remote
let homes=[],guides=[],atlas,layout,stamp='',serial=0,ready=false,loadTime=0
let rt,ortho,screen,uniforms,prev=0,frames=[],last=0,bytes=0
const cache=new Map(), decoded=new Set()
function sprites(world,art,data,size,list,focus){
  original=list.find(x=>x.key==='Timberstone')
  layout=list.filter(x=>x!==original)
  d8(world,art,layout,focus)
  const underlay=state.shade.value.image
  atlas=items=>r8(art,data,size,items,underlay)
  for(let i=0;i<2;i++){
    const group=new tc()
    d8(group,art,[original],focus)
    world.add(group)
    if(i) remote=group
    else reference=group
  }
}
async function texture(kind,res){
  const key=kind+res
  if(!cache.has(key))cache.set(key,(async()=>{
    const image=new Image()
    image.src=files[key]
    await image.decode()
    const map=new Texture(image)
    map.channel=1
    map.flipY=false
    if(kind==='DIFFUSE')map.colorSpace=ba
    map.needsUpdate=true
    decoded.add(map)
    return map
  })())
  return cache.get(key)
}
function place(){
  const factor=ui.scale.value==='1'?5.81/9:1
  const pair=+ui.pair.value, sprite=ui.variant.value==='S'
  const ratio=factor*9/5.81
  const gap=ratio*6.25
  const list=[0,...(pair?[1]:[])].map(i=>({
    ...original,x:original.x-gap*i,z:original.z+gap*i,
    width:(i?pair===2:!sprite)?6.68*factor:original.width*ratio,depth:(i?pair===2:!sprite)?4.5*factor:original.depth*ratio,
    w:original.w*ratio,h:original.h*ratio,model:i?pair===2:!sprite
  }))
  for(const [i,object] of [reference,remote].entries()){
    const item=list[i]
    object.visible=!!item&&!item.model
    if(!item)continue
    object.scale.setScalar(ratio)
    object.position.set(item.x-original.x*ratio,0,item.z-original.z*ratio)
  }
  homes.forEach((mesh,i)=>{
    mesh.visible=!!list[i]?.model
    if(mesh.visible){
      mesh.scale.setScalar(factor)
      mesh.position.set(list[i].x,0,list[i].z)
    }
  })
  guides.forEach((mesh,i)=>{
    mesh.visible=!!list[i]&&ui.boxes.checked
    if(list[i]){
      mesh.scale.set(list[i].width,.25,list[i].depth)
      mesh.position.set(list[i].x,.14,list[i].z)
    }
  })
  const mask=list.map(x=>[x.x,x.width,x.model]).join('/')
  if(stamp!==mask){
    stamp=mask
    const {shade,blend}=atlas(list)
    blend.dispose()
    state.shade.value.dispose()
    state.shade.value=shade
  }
  const {data,trees}=region
  const nav=new Navigation(data.halfSize,g.player.radius,[
    ...data.objects.filter(x=>x.id!=='Timberstone'),...data.exits,...trees,...list])
  const point={x:hero.position.x,z:hero.position.z,headingDegrees:hero.rotation.y*180/Math.PI}
  state.nav=nav
  state.list=list
  reset(nav,nav.isWalkable(point)?point:start)
}
async function change(){
  const ticket=++serial
  report.textContent='Aplicando…'
  const variant=ui.variant.value,res=ui.res.value
  const baked=variant==='C', partial=variant==='B'
  ui.res.disabled=!(baked||partial)
  ui.grid.disabled=variant==='S'&&ui.pair.value!=='2'
  const [ao,color]=await Promise.all([
    (partial||baked)&&ui.ao.checked?texture('AO',res):null,
    baked?texture('DIFFUSE',res):null])
  if(ticket!==serial)return
  const mat=materials[variant==='S'?'A':variant]
  if(baked)mat.map=color
  mat.aoMap=ao
  mat.aoMapIntensity=baked?.18:.68
  mat.needsUpdate=true
  for(const mesh of homes){
    mesh.material=mat
    mesh.receiveShadow=!baked
  }
  state.contact.value=+ui.ao.checked
  state.cast.value=+ui.sun.checked
  light.castShadow=ui.sun.checked
  place()
  ready=true
  state.applied=ticket

}
async function init(data,restart,zoom){
  region=data
  reset=restart
  try{
    const model=await new Loader().loadAsync(files.model)
    source=model.scene.children[0]
    const base=source.material
    if(!base.isMeshStandardMaterial||!source.geometry.attributes.uv1||!base.normalMap)throw Error('GLB incompatível')
    materials={A:base,B:base.clone(),C:new Basic({side:base.side})}
    for(let i=0;i<2;i++){
      const mesh=source.clone()
      mesh.layers.set(1)
      mesh.castShadow=true
      homes.push(mesh)
      const guide=new Mesh(new Box(),new Basic({color:0xffbe49,wireframe:true,depthTest:false}))
      guide.renderOrder=999
      guides.push(guide)
      scene.add(mesh,guide)
    }
    for(const obj of scene.children)if(obj.isLight)obj.layers.enable(1)
    camera.layers.enable(1)
    panel.onchange=e=>{
      e.target.blur()
      if(e.target!==ui.zoomLab)change().catch(fail)
    }
    ui.zoomLab.oninput=()=>zoom(+ui.zoomLab.value)
    ui.homeLab.onclick=()=>reset(state.nav,start)
    window.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat)panel.hidden=!panel.hidden})
    Object.assign(state,{light,change,homes,materials,hero,renderer,camera,scene,ui,reset})
    window.timber=state
    zoom(.7)
    await change()
  }catch(e){fail(e)}
}
function fail(e){console.error(e);report.textContent=String(e)}
// Fixed orthographic crop in projected metres. Camera translation changes
// the quad's screen position but never the sampling phase on the house.
function target(ppm,width){
  const w=width*ppm,h=16*ppm
  if(rt?.width===w&&rt.height===h)return
  rt?.dispose()
  rt=new Target(w,h,{depthTexture:new Depth(w,h),magFilter:wn,minFilter:1008,generateMipmaps:true})
  rt.texture.generateMipmaps=true
  ortho=camera.clone()
  ortho.layers.set(1)
  ortho.zoom=1
  screen?.children[0].material.dispose()
  screen?.children[0].geometry.dispose()
  screen=new Scene()
  uniforms={colorTex:{value:rt.texture},zTex:{value:rt.depthTexture},
    center:{value:new U()},extent:{value:new U()}}
  const quad=new Mesh(new Plane(2,2),new Shader({
    uniforms,
    vertexShader:`uniform vec2 center,extent;
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(center+position.xy*extent,0.,1.);}`,
    fragmentShader:`uniform sampler2D colorTex,zTex;
      varying vec2 coord;
      void main(){
        float z=texture2D(zTex,coord).r;
        vec4 sampleColor=texture2D(colorTex,coord);
        if(z>=1. || sampleColor.a<.001)discard;
        gl_FragDepth=z;
        gl_FragColor=vec4(sampleColor.rgb/sampleColor.a,1.);
        #include <colorspace_fragment>
      }`
  }))
  quad.frustumCulled=false
  screen.add(quad)
  state.rt=rt
}
const pivot=new Vec()
function draw(r,world,cam,sun,avatar){
  renderer=r;scene=world;camera=cam;light=sun;hero=avatar
  if(!ready){r.render(world,cam);return}
  r.info.autoReset=false
  r.info.reset()
  const grid=+ui.grid.value
  if(!grid||!homes.some(m=>m.visible)){
    state.ppm=0
    r.render(world,cam)
  }else{
    const two=homes[1].visible,width=two?30:14
    target(grid,width)
    const mat=homes[0].material
    // Standard shadow pass with full geometry. Suppress only its main colour/depth.
    mat.colorWrite=mat.depthWrite=false
    r.render(world,cam)
    mat.colorWrite=mat.depthWrite=true
    pivot.copy(two?homes[1].position:homes[0].position)
    if(two&&homes[0].visible)pivot.lerp(homes[0].position,.5)
    pivot.y=4
    pivot.applyMatrix4(cam.matrixWorldInverse)
    ortho.position.copy(cam.position)
    ortho.quaternion.copy(cam.quaternion)
    ortho.left=pivot.x-width/2;ortho.right=pivot.x+width/2
    ortho.top=pivot.y+8;ortho.bottom=pivot.y-8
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
    uniforms.extent.value.set(width*cam.zoom/(cam.right-cam.left),16*cam.zoom/(cam.top-cam.bottom))
    r.autoClear=false
    r.render(screen,cam)
    r.autoClear=true
    state.ppm=rt.height/(ortho.top-ortho.bottom)
  }
  const now=performance.now()
  if(!loadTime)loadTime=now
  if(prev)frames.push(now-prev)
  prev=now
  if(now-last<600)return
  last=now
  ui.zoomLab.value=cam.zoom
  if(!frames.length)return
  const mean=frames.reduce((a,b)=>a+b,0)/frames.length
  const p95=frames.sort((a,b)=>a-b)[Math.floor(.95*frames.length)]
  frames=[]
  const {calls,triangles}=r.info.render
  const textures=new Set()
  scene.traverse(obj=>{

    for(const value of Object.values(obj.material||{}))if(value?.isTexture)textures.add(value)
  })
  for(const map of Object.values(materials.A))if(map?.isTexture)textures.add(map)
  for(const map of decoded)textures.add(map)
  const geom=source.geometry
  bytes=[geom.index,...Object.values(geom.attributes)].reduce((s,a)=>s+a.array.byteLength,0)
  for(const map of textures)if(map.image)bytes+=map.image.width*map.image.height*4*4/3
  if(rt)bytes+=rt.width*rt.height*(4+4*4/3)
  state.stats={mean,p95,calls,triangles,textures:r.info.memory.textures,loadTime}
  report.innerHTML=`${(1000/mean).toFixed(1)} FPS · ${mean.toFixed(1)} ms · p95 ${p95?.toFixed(1)}<br>
  ${triangles.toLocaleString('pt-BR')} tri · ${calls} draws · ${r.info.memory.textures} texturas<br>
  ≈ ${(bytes/1048576).toFixed(1)} MiB parciais¹ · ${(loadTime/1000).toFixed(2)} s<br>
  <small>¹ Mapas + malha e alvo da casa. Estimativa, sem leitura de VRAM.</small>`
}
return state
