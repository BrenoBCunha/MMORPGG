// All thresholds and collision rectangles use metres in Three XZ.
const buildings=files.arch
const layout=buildings.flatMap(m=>m.boxes.map(([u,v,w,d])=>[m.id,m.x+u,m.z+v,w,d,m.height]))
layout.push(['Cottage',13.6,5.3,6.9,4.65,9.3])
const entries=files.access
const items=files.items
function plan(map){
  map.houses=layout.map(([model,x,z,width,depth,height],i)=>({id:model+i,model,x,z,width,depth,height}))
  map.trails[0].splice(5,4,[-24.8,-19],[-24,-15],[-17,-14],[-11,-14],[-6,-10])
  map.trails[1].splice(6,2,[22,23],[22,29],[20,32])
  map.trails[2].splice(0,4,[-1,1],[-1.6,7.9],[-9,9],[-18,7])
  map.trails[3].splice(1,5,[4,-2],[12.8,-3],[12.8,-14],[12,-23],[4,-28])
  map.trails[4]=[[-21,-14.58],[-21.03,-17.9]]
  map.trails[5]=[[14.3,9.8],[14.1,8.25]]
  map.trails[6]=[[4,15],[0,18.6],[-10,19.4],[-20.8,20],[-22,15],[-24,8]]
  map.trails.push([[-10,8.8],[-10.6,4.9]],[[4,-2],[2,-5.45]],[[12.8,-3],[14,0],[18,.3],[18,-3.07]],
    [[20,32],[17,30.05],[17,28.62]],[[8.6,-2.45],[8.6,-7.1]],
    [[-31,6.4],[-31,3.1]],[[-13,19.55],[-13,17.05]],[[-7,19.2],[-7,16.75]],
    [[18,-3.07],[17.32,-7.6],[17.32,-12.42]],
    [[-10,19.4],[-10,28],[-9,34],[-5,37],[-.58,37],[-.58,35.04]],[[12,17],[11.2,26],[11.5,34],[7,37],[-.58,35.04]])
  map.plots=[[-18,1,7,7],[-16,26,7,5],[22,-25,6,6],[-22,-7,6.5,8],[21,5.6,5,7],[24,-5,3,4]]
  map.fences=[[-12.5,7.35,2,.16],[14,-10,.16,4.4],[-14,1,.16,7.2],[-18,-2.7,6.1,.16],
    [-16,29,7,.16],[25.5,-25,.16,6],[-23.7,-21,.16,4.5],[23.8,5.5,.16,7.3]]
  map.barrels=[]
  map.groves.splice(0,6,[-13.7,6.4,7.8,0],[-13.7,1,7.2,1],[-13.7,-1.8,6.4,2],[1,-16.8,7.6,0],[6,-16.7,7.2,1],[12,-6.7,6.8,2])
}
const foundation={value:null},strength={value:0},reach={value:.95}
const saturation={value:.22},density={value:96},debugZ={value:false},real={value:true}
const facades=[],batches=[]
Object.assign(state,{foundation,strength,reach,entries,buildings,items,facades,saturation})
function contactSettings(){
  strength.value=ui.foundation.checked?+ui.strength.value/100:0
  reach.value=+ui.reach.value/100
  saturation.value=+ui.chroma.value/100
  ui.strengthText.textContent=ui.strength.value+'%'
  ui.reachText.textContent=ui.reach.value+' cm'
  ui.chromaText.textContent=ui.chroma.value+'%'
}
function applyPalette(){
  contactSettings()
  homes[0].children[0].material.aoMapIntensity=.68*ao.value
  real.value=ui.mode.value==='B'
  density.value=+ui.res.value
  debugZ.value=ui.debugZ.checked
}
async function loadContact(){
  const atlas=document.createElement('canvas')
  atlas.width=2560;atlas.height=2304
  const ctx=atlas.getContext('2d',{alpha:false})
  ctx.fillStyle='white';ctx.fillRect(0,0,atlas.width,atlas.height)
  ctx.globalCompositeOperation='darken'
  for(const m of buildings){
    const image=new Image()
    image.src=(m.res?ambientPNG:architecturePNG)[m.id+'_contact']
    await image.decode()
    ctx.drawImage(image,Math.round((m.x+40)*32-image.width/2),Math.round((m.z+32)*32-image.height/2))
  }
  const tex=new Texture(atlas)
  tex.flipY=false;tex.generateMipmaps=false
  tex.minFilter=tex.magFilter=1006
  tex.needsUpdate=true
  foundation.value=tex
}
async function loadVillage(load){
  ui.chroma.oninput=ui.strength.oninput=ui.reach.oninput=ui.foundation.oninput=contactSettings
  const [ref,tex]=await Promise.all([load(files.Cottage[0]),raster(files.Cottage[1],false),loadContact()])
  tex.channel=1;tex.flipY=false
  const h=ref.scene
  h.name='Cottage';h.position.set(13.6,-.075,5.3);h.scale.setScalar(9.3/9)
  h.children[0].material.aoMap=tex
  h.children[0].castShadow=h.children[0].receiveShadow=true
  scene.add(h);homes.push(h)
  for(const entry of entries){
    if(ui[entry.button])ui[entry.button].onclick=()=>reset(state.nav,{...entry,headingDegrees:45})
  }
  ui.dense.onclick=()=>reset(state.nav,{x:-16,z:-49,headingDegrees:45})
  ui.lookout.onclick=()=>reset(state.nav,{x:12,z:20,headingDegrees:45})
}
function naturalDetails(){
  let seed=2511
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const fixed=[...region.data.objects.filter(o=>o.kind!=='tree'),...active]
  const decor=[]
  for(let i=0;i<2600;i++){
    const x=random()*130-65,z=random()*130-65,d=o8(x,z),bank=Math.abs(x-29.5)
    const wet=bank>2.05&&bank<4.5&&Math.abs(z-10)>4
    const id=wet?(random()<.6?'Moss':'Stone'):d<4.5?(random()<.65?'Grass':'Herb'):
      Math.hypot(x,z)<23?'Grass':random()<.27?'Bush':random()<.45?'Fern':'Grass'
    const m=files.outdoors[id],s=(.72+.55*random())*(wet?.42:1)
    const radius=Math.hypot(m.xyz[0],m.xyz[2])*s/2
    if(d<1.65+radius||bank<1.92+radius||s8(x,z,radius)||(!wet&&Math.hypot(x,z)<7))continue
    if(fixed.some(t=>Math.abs(t.x-x)<t.width/2+radius+.18&&Math.abs(t.z-z)<t.depth/2+radius+.18))continue
    if(decor.some(t=>(t.x-x)**2+(t.z-z)**2<(t.radius+radius+.15)**2))continue
    decor.push({id,x,z,s,radius})
    if(decor.length>=890)break
  }
  state.decor=decor
  return decor
}
function stamp(points){
  const tex=state.shade.value,ctx=tex.image.getContext('2d'),k=tex.image.width/(2*extent)
  ctx.save();ctx.setTransform(k,0,0,k,k*extent,k*extent)
  ctx.globalCompositeOperation='lighten'
  for(const t of points){
    const m=files.outdoors[t.id],w=t.width||m.xyz[0]*t.s,d=t.depth||m.xyz[2]*t.s
    ctx.save();ctx.translate(t.x,t.z);ctx.scale(.67*w+.08,.67*d+.08)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,t.radius?'#005600':'#009a00');g.addColorStop(1,'#000')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  ctx.restore();tex.needsUpdate=true
}
async function placeEnvironment(load){
  const details=[...items,...naturalDetails()]
  stamp(details)
  await Promise.all(buildings.map(m=>makeCard(m,[{x:m.x,z:m.z,s:1}],true)))
  for(const [id,m] of Object.entries(files.outdoors)){
    const group=details.filter(t=>t.id===id)
    if(!group.length)continue
    if(!m.live){await makeCard(m,group,false);continue}
    const gltf=await load(ambientPNG[id])
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(obj=>{
      if(!obj.isMesh)return
      const geometry=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
      geometry.computeBoundingBox()
      const box=geometry.boundingBox,center=box.getCenter(new Vec())
      geometry.translate(-center.x,-box.min.y,-center.z)
      const scale=m.height/(box.max.y-box.min.y)
      geometry.scale(scale,scale,scale)
      const mesh=new Instances(geometry,obj.material,group.length)
      mesh.name=id;mesh.castShadow=mesh.receiveShadow=true
      group.forEach((t,i)=>{
        scratch.rotation.y=t.yaw||0
        scratch.scale.setScalar(t.s)
        scratch.position.set(t.x,-.012,t.z)
        scratch.updateMatrix();mesh.setMatrixAt(i,scratch.matrix)
      })
      mesh.computeBoundingSphere();scene.add(mesh)
    })
  }
  scratch.rotation.set(0,0,0)
}
async function makeCard(m,points,house){
  const pack=m.variants?architecturePNG:ambientPNG
  const [rgb,depthRG,solar]=await Promise.all([
    raster(pack[m.id+(m.variants?'_B':'')],true),raster(pack[m.id+(m.variants?'_96_depth':'_depth')],false),raster(pack[m.id+'_sun'],false)])
  const geo=new Plane(m.width,m.span)
  geo.translate(m.cx,m.cy,0)
  const mat=new Shader({
    depthTest:true,depthWrite:true,toneMapped:false,
    uniforms:{rgb:{value:rgb},depthRG:{value:depthRG},bounds:{value:new U(...m.range)},house:{value:house},
      flatZ:{value:(m.span/2-m.cy)*Math.SQRT2+m.sink*Math.sqrt(3)},saturation,density,debugZ,real},
    vertexShader:`
      varying vec2 st,depthScale;
      void main(){
        st=uv;
        float scale=instanceMatrix[0][0];
        vec4 clip=projectionMatrix*(modelViewMatrix*instanceMatrix[3]+vec4(position.xy*scale,0.,0.));
        gl_Position=clip;
        depthScale=vec2(.5+.5*clip.z,.5*projectionMatrix[2][2]*scale);
      }`,
    fragmentShader:`
      uniform sampler2D rgb,depthRG;
      uniform vec2 bounds;
      uniform bool real,debugZ,house;
      uniform int density;
      uniform float saturation,flatZ;
      varying vec2 st,depthScale;
      // ENRICH
      void main(){
        ivec2 source=textureSize(rgb,0);
        ivec2 size=house?source*density/96:source;
        ivec2 pixel=clamp(ivec2(st*vec2(size)),ivec2(0),size-1);
        ivec2 ij=(2*pixel+1)*source/(2*size);
        vec4 c=texelFetch(rgb,ij,0);
        if(c.a<.38)discard;
        vec2 rg=floor(texelFetch(depthRG,ij,0).rg*255.+.5);
        float code=dot(rg,vec2(256.,1.));
        if(code<.5)discard;
        float t=(code-1.)/65534.;
        float offset=real||!house?mix(bounds.x,bounds.y,t):flatZ;
        gl_FragDepth=depthScale.x+offset*depthScale.y;
        gl_FragColor=vec4(debugZ?vec3(t):house?enrich(c.rgb):c.rgb,1.);
        #include <colorspace_fragment>
      }`
  })
  const {w,h,x,y}=m.sun
  const plane=new Plane(w,h),p=plane.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)+x,b=p.getY(i)+y,lift=Math.max(0,m.sink-b/run)
    p.setXYZ(i,.6*a-24/31*lift,b/run+lift,.8*a+18/31*lift)
  }
  const shadow=new Instances(plane,caster(plane,{map:solar,alphaTest:.5}).material,points.length)
  const card=new Instances(geo,mat,points.length)
  card.name=m.id;shadow.name=m.id+'_sun'
  card.frustumCulled=shadow.frustumCulled=false
  shadow.castShadow=true
  scene.add(card,shadow)
  const batch={m,card,shadow,points:points.map(t=>{
    const matrix=scratch.matrix.clone().makeScale(t.s,t.s,t.s).setPosition(t.x,-m.sink*t.s,t.z)
    return {matrix,x:t.x,z:t.z,r:t.s*Math.hypot(m.width,m.span)}
  })}
  batches.push(batch)
  if(house)facades.push(batch)
}
function updateDetails(cam){
  const p=cam.matrixWorldInverse.elements,w=cam.right/cam.zoom+.6,h=cam.top/cam.zoom+.6
  for(const {card,shadow,points} of batches){
    let n=0
    for(const t of points){
      if(Math.abs(p[0]*t.x+p[8]*t.z+p[12])>w+t.r||Math.abs(p[1]*t.x+p[9]*t.z+p[13])>h+t.r)continue
      card.setMatrixAt(n,t.matrix);shadow.setMatrixAt(n,t.matrix);n++
    }
    card.count=shadow.count=n
    card.visible=n>0;shadow.visible=n>0&&ui.sun.checked
    card.instanceMatrix.needsUpdate=shadow.instanceMatrix.needsUpdate=true
  }
}
