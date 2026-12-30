// Private standalone adapters for the pinned Bosque bundle.
const [Mesh,Plane,Box,Basic,Shader,Texture,Scene,Vec,Target,Depth,Loader,Navigation,Instances,Group]=
  [X,sp,np,gu,fp,So,lc,W,To,Ef,n3,D,wd,tc]
const start={x:11.4,z:8.8,headingDegrees:45},clearing={x:-40,z:-27,headingDegrees:60}
const state={start,plan,sprites,init,draw,shade:{value:null},contact:{value:1},cast:{value:1},
  mapTrees:()=>active.filter(t=>Math.max(Math.abs(t.x),Math.abs(t.z))<64)}
const layout=[
 ['Rustic',-7.9,3,10.28,7.22,7.78],
 ['Medieval',5,-10.3,9.55,7.28,9.73],
 ['Manor',-17,-21,9.18,8.87,10.63],
 ['Cottage',13.6,5.3,6.9,4.65,9.3],
 ['Market',18,-4.7,5.74,6.42,4.89]
]
function plan(map){
  map.houses.push({id:'Market'})
  map.houses.forEach((h,i)=>{
    const [model,x,z,width,depth,height]=layout[i]
    Object.assign(h,{model,x,z,width,depth,height})
  })
  map.trails[0].splice(5,4,[-24,-19],[-23,-15],[-17,-14],[-11,-14],[-6,-10])
  map.trails[2].splice(0,4,[-1,1],[-1.6,7.9],[-9,9],[-18,7])
  map.trails[3].splice(1,5,[4,-2],[12,-3],[12,-14],[12,-23],[4,-28])
  map.trails[4]=[[-18,-14],[-18,-16.6]]
  map.trails[5]=[[14.3,9.8],[14.1,7.75]]
  map.trails.push([[-8.6,8.9],[-8.6,6.6]],[[3.7,-2.1],[3.7,-6.6]],[[12,-3],[14,0],[18,.3],[18,-1.5]])
  map.plots[0]=[-18,1,7,7]
  map.plots[3]=[-28,-13.7,6.5,8]
  map.plots[5]=[23,-5,3,4]
  map.fences.splice(0,4,[-11,7.65,2.35,.16],[11,-10,.16,4.4],[-14,1,.16,7.2],[-18,-2.7,6.1,.16])
  map.fences[6]=[-23.4,-21,.16,4.5]
  map.barrels.splice(0,6,[-2,4.73],[-2,3.91],[9,-4.45],[9.8,-4.45],[-13,-15.95],[9.45,6.66])
  map.barrels[7]=[-4.6,7.52]
  map.groves.splice(0,6,[-14,6.4,7.8,0],[-13.7,1,7.2,1],[-13.7,-1.8,6.4,2],[1,-16.8,7.6,0],[6,-16.7,7.2,1],[10.9,-6.7,6.8,2])
}
const panel=document.createElement('details')
panel.id='pinelab'
panel.open=true
panel.innerHTML=`/*style*/<summary>Pinávia · Revisão</summary>
<label>Floresta<select id="mode"><option value="full">3D integral</option><option value="lod">3D com LOD</option></select></label>
<label>Grade<select id="grid"><option value="0">Desligada</option><option value="64">64 px/m</option><option value="80" selected>80 px/m</option><option value="96">96 px/m</option></select></label>
<label>Recorte alfa <span id="alpha"></span><input id="cut" type="range" min=".15" max=".75" step=".01" value=".38"></label>
<label>Zoom<input id="zoomLab" type="range" min=".7" max="1.8" step=".1" value=".8"></label>
<label>PBR · AO<input type="checkbox" id="ao" checked></label>
<label>Sombras projetadas<input type="checkbox" id="sun" checked></label>
<label>Contato<input type="checkbox" id="contact" checked></label>
<label>Revelar avatar<input type="checkbox" id="reveal" checked></label>
<label>Colisores<input type="checkbox" id="boxes"></label>
<button id="grove">Bosque</button> <button id="village">Vila</button> <button id="house">Casa</button> <button id="market">Feira</button>
<output>Carregando Pinávia…</output>
<small>L · ocultar painel &nbsp; M · mapa<br>
<a style="color:#dfc99a" href="https://sketchfab.com/3d-models/realistic-fir-trees-pack-lods-gameready-f58e8b6d733e4b0586e5b7db847b89e7" target="_blank" rel="noopener">Realistic fir trees pack (LODS, gameready)</a> · LOLIPOP · <a style="color:#dfc99a" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>Escala, implantação, materiais e iluminação adaptados</small>`
document.body.append(panel)
const ui=Object.fromEntries([...panel.querySelectorAll('[id]')].map(el=>[el.id,el]))
const report=panel.querySelector('output')
let renderer,scene,camera,light,hero,region,reset,guide,all,active,ready=false,extent
const scratch=new Group(),parts=new Map(),buckets=new Map(),homes=[],models=[]
const fract=x=>x-Math.floor(x)
const ground=(x,z)=>0 // flat pilot. Contact lives in the terrain material's XZ coordinates.
function sprites(world,assets,data,size,list,point){
  extent=size
  d8(world,assets,list.filter(t=>t.small),point)
  active=all=list.filter(t=>!t.building&&!t.small)
}
/*nav*/
const mask={value:null},pixel={value:new U()},enabled={value:true},ao={value:1}
function revealMaterial(m,tree=false){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{heroDepth:mask,invSize:pixel,revealAvatar:enabled,localAO:ao})
    s.fragmentShader='uniform sampler2D heroDepth; uniform vec2 invSize; uniform bool revealAvatar; uniform float localAO;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(revealAvatar){
        float z=texture2D(heroDepth,gl_FragCoord.xy*invSize).r;
        if(z<1. && gl_FragCoord.z<z)discard;
      }`)
    if(tree){
      s.vertexShader='attribute float shelter; varying float ambient;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nambient=shelter;')
      s.fragmentShader='varying float ambient;\n'+s.fragmentShader.replace('#include <aomap_fragment>','#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=1.-localAO*ambient;')
    }
  }
  m.customProgramCacheKey=()=>tree?'firAO':'houseAO'
}
function registerFir(root){
  root.updateMatrixWorld(true)
  const groups=[]
  root.traverse(o=>{if(/^(Large|Medium|Small)/.test(o.name))groups.push(o)})
  if(groups.length!==9)throw Error('Inventário de coníferas inválido')
  for(const [id,parent] of groups.entries()){
    let minY=Infinity,maxY=-Infinity,rx=0,rz=0,cx=0,cz=0
    const geo=[]
    parent.children.forEach((node,level)=>{
      const meshes=[]
      node.traverse(m=>{
        if(!m.isMesh)return
        const g=m.geometry
        // Sketchfab lays levels out 10 m apart. Keep basis, discard gallery offsets.
        g.applyMatrix4(m.matrixWorld.clone().setPosition(0,0,0))
        g.computeBoundingBox()
        if(level===0){
          maxY=Math.max(maxY,g.boundingBox.max.y)
          if(m.material.name.startsWith('Bark')){
            const p=g.attributes.position
            minY=g.boundingBox.min.y
            const xs=[],zs=[]
            for(let i=0;i<p.count;i++)if(p.getY(i)<minY+.035*g.boundingBox.max.y){
              xs.push(p.getX(i));zs.push(p.getZ(i))
            }
            cx=(Math.max(...xs)+Math.min(...xs))/2
            cz=(Math.max(...zs)+Math.min(...zs))/2
            rx=Math.max(...xs)-cx;rz=Math.max(...zs)-cz
          }
        }
        meshes.push(m);geo.push(g)
      })
      parts.set(id+'/'+level,meshes)
    })
    if(!rx||parent.children.length!==4)throw Error('Base ou LOD ausente')
    const height=maxY-minY,sink=Math.min(.018*height,.52*Math.min(rx,rz))
    let bounds
    for(const g of geo){
      g.translate(-cx,-minY-sink,-cz)
      g.scale(1/height,1/height,1/height)
      g.computeBoundingBox();g.computeBoundingSphere()
      bounds=bounds?bounds.union(g.boundingBox):g.boundingBox.clone()
      // The source MR red channel is white. Estimate ambient shelter near the crown axis.
      const p=g.attributes.position,a=new Float32Array(p.count)
      for(let i=0;i<p.count;i++){
        const r=Math.hypot(p.getX(i),p.getZ(i))
        a[i]=.31*Math.max(0,1-r/Math.max(.025,.29*(1-p.getY(i))))*(1-Math.max(0,p.getY(i)))
      }
      g.setAttribute('shelter',new Y(a,1))
    }
    models.push({height,rx:rx/height,rz:rz/height,sink:sink/height,bounds})
  }
  for(const m of new Set([...parts.values()].flat().map(o=>o.material))){
    m.transparent=false;m.depthWrite=true;m.shadowSide=2
    revealMaterial(m,true)
  }
}
function plant(){
  const canvas=state.shade.value.image,ctx=canvas.getContext('2d')
  ctx.save()
  ctx.setTransform(1,0,0,1,0,0)
  ctx.scale(canvas.width/(extent*2),canvas.height/(extent*2))
  ctx.translate(extent,extent)
  ctx.globalCompositeOperation='lighten'
  for(const [i,t] of all.entries()){
    const seed=fract(Math.sin(i*12.87+8)*3981)
    const r=fract(Math.sin(t.x*34.1+t.z*18.67)*8391)+.09*Math.sin(t.x*.27+t.z*.4)
    const trail=o8(t.x,t.z)
    const opening=Math.hypot(t.x+40,t.z+27)<6||Math.hypot(t.x-14,t.z-12)<4
    const small=r<.095||opening,adult=!small&&r>.52&&trail>3.2
    t.tint=new J().setRGB(.86+.21*seed,.92+.13*seed,.96+.15*(1-seed))
    t.idFir=(small?6:adult?0:3)+i%3
    const m=models[t.idFir]
    t.meters=m.height*(small?1+seed*.9:adult?.94+seed*.48:1+seed*.46)
    t.angle=seed*6.283
    t.last=-1
    t.y=ground(t.x,t.z)
    const x=m.rx*t.meters,z=m.rz*t.meters
    t.width=t.depth=Math.max(.18,2*Math.max(x,z))
    scratch.position.set(t.x,t.y,t.z)
    scratch.rotation.y=t.angle
    scratch.scale.setScalar(t.meters)
    scratch.updateMatrix()
    t.transform=scratch.matrix.clone()
    t.box=m.bounds
    ctx.save()
    ctx.translate(t.x,t.z);ctx.rotate(-t.angle)
    ctx.scale(x*3.5+.13,z*3+.12)
    const g=ctx.createRadialGradient(0,0,0,.08,-.06,1)
    g.addColorStop(0,'#009000');g.addColorStop(.35,'#005000');g.addColorStop(1,'#000')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2.2,2.2)
    ctx.rotate(1.2);ctx.scale(1.22,.57);ctx.fillRect(-1,-1,2.2,2.2)
    ctx.restore()
  }
  for(const [,x,z,w,d] of layout){
    for(let i=12;i>=0;i--){
      const b=i*.06
      ctx.fillStyle='rgb(0,'+Math.round(119*(1-i/13)**2)+',0)'
      ctx.fillRect(x-w/2-b,z-d/2-b,w+2*b,d+2*b)
    }
  }
  scratch.rotation.set(0,0,0)
  ctx.restore()
  state.shade.value.needsUpdate=true
}
const viewModel=scratch.matrix.clone()
const boxPoint=new Vec(),sunEnd=new Vec(),limit=new Vec()
function intersects(t,cam){
  let l=Infinity,b=l,n=l,r=-l,u=-l,f=-l
  const {min,max}=t.box
  viewModel.multiplyMatrices(cam.matrixWorldInverse,t.transform)
  for(let i=0;i<8;i++){
    boxPoint.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z).applyMatrix4(viewModel)
    l=Math.min(l,boxPoint.x);r=Math.max(r,boxPoint.x)
    b=Math.min(b,boxPoint.y);u=Math.max(u,boxPoint.y)
    n=Math.min(n,-boxPoint.z);f=Math.max(f,-boxPoint.z)
  }
  const pad=.32
  const x0=cam.left/cam.zoom-pad,x1=cam.right/cam.zoom+pad
  const y0=cam.bottom/cam.zoom-pad,y1=cam.top/cam.zoom+pad
  if(n<=cam.far&&f>=cam.near&&r>=x0&&l<=x1&&u>=y0&&b<=y1)return 1
  if(!light.castShadow)return 0
  // Extrude the box along sunlight all the way to the ground.
  const h=max.y*t.meters
  return r+Math.max(0,sunEnd.x*h)>=x0&&l+Math.min(0,sunEnd.x*h)<=x1&&
    u+Math.max(0,sunEnd.y*h)>=y0&&b+Math.min(0,sunEnd.y*h)<=y1?2:0
}
function choose(t){
  if(ui.mode.value==='full')return 0
  const d=Math.hypot(hero.position.x-t.x,hero.position.z-t.z)*camera.zoom
  let l=Math.max(0,t.last)
  const steps=[8,16] // retain author's LOD3 for inspection, no billboard in 3D
  while(l<2&&d>steps[l]+.75)l++
  while(l>0&&d<steps[l-1]-.75)l--
  return l
}
let dirty=true,priorZoom=0
function update(cam){
  if(!dirty&&limit.equals(cam.position)&&priorZoom===camera.zoom)return
  limit.copy(cam.position);priorZoom=camera.zoom;dirty=false
  sunEnd.copy(light.target.position).sub(light.position)
  sunEnd.multiplyScalar(-1/sunEnd.y).applyQuaternion(scratch.quaternion.copy(cam.quaternion).invert())
  const groups=new Map(),counts=[0,0,0],visible=[]
  for(const t of active){
    const hit=intersects(t,cam)
    if(!hit)continue
    if(hit===1)visible.push(t)
    const level=choose(t)
    if(t.last>=0&&t.last!==level)state.transitions++
    t.last=level
    const key=t.idFir+'/'+level
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(t)
    counts[level]++
  }
  for(const mesh of buckets.values())mesh.visible=false
  for(const [key,trees] of groups)for(const src of parts.get(key)){
    let mesh=buckets.get(src)
    if(!mesh||mesh.instanceMatrix.count<trees.length){
      if(mesh){scene.remove(mesh);mesh.dispose()}
      mesh=new Instances(src.geometry,src.material,Math.max(16,2**Math.ceil(Math.log2(trees.length))))
      mesh.castShadow=mesh.receiveShadow=true
      buckets.set(src,mesh);scene.add(mesh)
    }
    mesh.visible=true;mesh.count=trees.length
    trees.forEach((t,i)=>{mesh.setMatrixAt(i,t.transform);mesh.setColorAt(i,t.tint)})
    mesh.instanceColor.needsUpdate=true
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingBox();mesh.computeBoundingSphere()
  }
  state.visible=visible;state.lods=counts
}
function change(){
  enabled.value=ui.reveal.checked
  guide.visible=ui.boxes.checked
  state.contact.value=+ui.contact.checked
  state.cast.value=+ui.sun.checked
  light.castShadow=ui.sun.checked
  ao.value=+ui.ao.checked
  for(const h of homes)h.material.aoMapIntensity=.68*ao.value
  ui.alpha.textContent=Number(ui.cut.value).toFixed(2)
  for(const list of parts.values())for(const {material:m} of list)
    if(!m.name.startsWith('Bark'))m.alphaTest=+ui.cut.value
  dirty=true
}
async function init(data,restart,setZoom){
  region=data;reset=restart
  try{
    const load=src=>new Loader().loadAsync(src)
    await Promise.all(layout.map(async ([key,x,z,,,height])=>{
      const [url,png]=files[key],image=new Image()
      image.src=png
      const [model]=await Promise.all([load(url),image.decode()])
      const h=model.scene.children[0],map=new Texture(image)
      map.channel=1;map.flipY=false;map.needsUpdate=true
      h.material.aoMap=map
      h.position.set(x,ground(x,z)-.075,z)
      if(key==='Market')h.rotation.y=Math.PI/2
      if(key==='Cottage')h.scale.setScalar(height/9)
      h.name=key;h.castShadow=h.receiveShadow=true
      revealMaterial(h.material)
      scene.add(h);homes.push(h)
    }).concat(load(files.fir).then(f=>registerFir(f.scene))))
    plant()
    configureMap(start)
    hero.traverse(o=>o.layers.enable(2))
    for(const obj of scene.children)if(obj.isLight)obj.layers.enable(2)
    window.addEventListener('resize',()=>{dirty=true})
    panel.onchange=e=>{e.target.blur();change()}
    ui.cut.oninput=change
    ui.zoomLab.oninput=()=>setZoom(+ui.zoomLab.value)
    ui.grove.onclick=()=>reset(state.nav,clearing)
    ui.village.onclick=()=>reset(state.nav,{x:.4,z:.3,headingDegrees:42})
    ui.house.onclick=()=>reset(state.nav,start)
    ui.market.onclick=()=>reset(state.nav,{x:18,z:.5,headingDegrees:0})
    window.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat)panel.hidden=!panel.hidden})
    Object.assign(state,{ui,scene,hero,light,camera,renderer,region,reset,parts,homes,change,all,buckets,models,transitions:0})
    setZoom(.8);change()
    window.forest=state
    ready=true
  }catch(e){report.textContent=e.message;console.error(e)}
}
const screen=new Scene(),screenCam=new sh(-1,1,1,-1,0,2)
const copy=new Basic({depthTest:false,depthWrite:false})
const quad=new Mesh(new Plane(2,2),copy)
quad.position.z=-1;screen.add(quad)
let rt,depth,ortho,prev=0,last=0,frames=[],loadTime=0
const pivot=new Vec()
function draw(r,world,cam,sun,avatar){
  renderer=r;scene=world;camera=cam;light=sun;hero=avatar
  if(!ready){r.render(world,cam);return}
  r.info.autoReset=false;r.info.reset()
  cam.updateMatrixWorld()
  const grid=+ui.grid.value
  let view=cam,w=r.domElement.width,h=r.domElement.height
  if(grid){
    const half=(cam.right-cam.left)/2/cam.zoom,top=cam.top/cam.zoom
    w=2*Math.ceil((half+.25)*grid);h=2*Math.ceil((top+.25)*grid)
    if(!rt){
      rt=new Target(w,h,{magFilter:wn,minFilter:1008,generateMipmaps:true})
      rt.texture.generateMipmaps=true
      ortho=cam.clone()
      copy.map=rt.texture
    }
    rt.setSize(w,h)
    pivot.set(0,0,0).applyMatrix4(cam.matrixWorldInverse)
    const x=pivot.x-Math.round(pivot.x*grid)/grid,y=pivot.y-Math.round(pivot.y*grid)/grid
    const a=w/(2*grid),b=h/(2*grid)
    Object.assign(ortho,{zoom:1,left:x-a,right:x+a,bottom:y-b,top:y+b,near:cam.near,far:cam.far})
    ortho.position.copy(cam.position);ortho.quaternion.copy(cam.quaternion)
    ortho.updateProjectionMatrix();ortho.updateMatrixWorld()
    quad.scale.set(a/half,b/top,1);quad.position.set(x/half,y/top,-1)
    view=ortho
  }
  update(view)
  if(!depth)depth=new Target(w,h,{depthTexture:new Depth(w,h)})
  depth.setSize(w,h)
  if(enabled.value){
    r.shadowMap.autoUpdate=false
    const layers=view.layers.mask
    view.layers.set(2)
    r.setRenderTarget(depth);r.render(world,view)
    view.layers.mask=layers
    r.shadowMap.autoUpdate=true
  }
  mask.value=depth.depthTexture;pixel.value.set(1/w,1/h)
  r.setRenderTarget(grid?rt:null)
  r.render(world,view)
  if(grid){r.setRenderTarget(null);r.render(screen,screenCam)}
  state.ppm=grid;state.view=view;state.depth=depth;state.rt=rt
  const now=performance.now()
  if(!loadTime)loadTime=now
  if(prev)frames.push(now-prev)
  prev=now
  if(now-last<650||!frames.length)return
  last=now
  if(document.activeElement!==ui.zoomLab)ui.zoomLab.value=cam.zoom
  const mean=frames.reduce((a,b)=>a+b,0)/frames.length
  const p95=frames.sort((a,b)=>a-b)[Math.floor(.95*frames.length)]
  frames=[]
  const {calls,triangles}=r.info.render
  state.stats={mean,p95,calls,triangles,textures:r.info.memory.textures,loadTime}
  report.innerHTML=`${(1000/mean).toFixed(1)} FPS · ${mean.toFixed(1)} ms · P95 ${p95.toFixed(1)} ms<br>
  ${triangles.toLocaleString('pt-BR')} tri · ${calls} chamadas · ${r.info.memory.textures} texturas<br>
  ${state.visible.length} árvores em quadro · carga ${(loadTime/1000).toFixed(2)} s<br>
  LOD 0 / 1 / 2 com sombras · ${state.lods.join(' / ')}`
}
return state

