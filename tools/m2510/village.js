const buildings=files.arch
const layout=buildings.flatMap(m=>m.boxes.map(([u,v,w,d])=>[m.id,m.x+u,m.z+v,w,d,m.height]))
layout.push(['Cottage',13.6,5.3,6.9,4.65,9.3])
const real={value:true},debugZ={value:false}
const facades=[]
const grade={value:1}
const foundation={value:null},strength={value:0},reach={value:.56}
Object.assign(state,{foundation,strength,reach})
async function loadContact(){
  // World XZ [-32,32] x [-28,36], 32 samples/m, white = at least one metre.
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=2048
  const ctx=atlas.getContext('2d',{alpha:false})
  ctx.fillStyle='white';ctx.fillRect(0,0,2048,2048)
  ctx.globalCompositeOperation='darken'
  for(const m of buildings){
    const image=new Image()
    image.src=architecturePNG[m.id+'_contact']
    await image.decode()
    ctx.drawImage(image,Math.round((m.x+24)*32),Math.round((m.z+20)*32))
  }
  const tex=new Texture(atlas)
  tex.flipY=false;tex.generateMipmaps=false
  tex.minFilter=tex.magFilter=1006
  tex.needsUpdate=true
  foundation.value=tex
}
function contactSettings(){
  strength.value=ui.foundation.checked?+ui.strength.value/100:0
  reach.value=+ui.reach.value/100
  ui.strengthText.textContent=ui.strength.value+'%'
  ui.reachText.textContent=ui.reach.value+' cm'
}
// Layer 2 stores the closest surface. Alpha zero marks an architectural
// blocker so a tree cannot cut a silhouette around an already hidden hero.
const visibilityPass={value:false},heroCoverage={value:null}
// Only the avatar silhouette can trigger a cut. Cull the mask pass alone,
// with a conservative two metre margin for the avatar and its animation.
function visibilityLayers(hero){
  for(const {card,m} of facades){
    const dx=hero.position.x-m.x,dz=hero.position.z-m.z
    const u=(dx-dz)/Math.SQRT2,v=(2*(hero.position.y+m.sink)-dx-dz)/Math.sqrt(6)
    const overlap=Math.abs(u-m.cx)<m.width/2+2&&Math.abs(v-m.cy)<m.span/2+2
    if(overlap)card.layers.enable(2)
    else card.layers.disable(2)
  }
  const ref=homes[0],mesh=ref.children[0]
  if(ref.position.distanceTo(hero.position)<20)mesh.layers.enable(2)
  else mesh.layers.disable(2)
}
function applyPalette(){
  grade.value=ui.grade.selectedIndex
  contactSettings()
  homes[0].children[0].material.aoMapIntensity=.68*ao.value
  real.value=ui.mode.value==='B'
  debugZ.value=ui.debugZ.checked
  for(const {card,shadow,images} of facades){
    const [color,z]=images[ui.res.value]
    card.material.uniforms.rgb.value=color
    card.material.uniforms.depthRG.value=z
    shadow.visible=ui.sun.checked
  }
}
async function structure(m){
  const images={}
  const calibrated=await raster(architecturePNG[m.id+'_B'],true)
  await Promise.all(Object.keys(m.variants).map(async ppm=>{
    const stem=m.id+'_'+ppm
    images[ppm]=await Promise.all([raster(architecturePNG[stem],true),raster(architecturePNG[stem+'_depth'],false)])
  }))
  const geometry=new Plane(m.width,m.span)
  geometry.translate(m.cx,m.cy,0)
  const material=new Shader({
    depthTest:true,depthWrite:true,toneMapped:false,
    uniforms:{rgb:{value:images[64][0]},depthRG:{value:images[64][1]},real,debugZ,grade,calibrated:{value:calibrated},
      flatZ:{value:(m.span/2-m.cy)*Math.SQRT2+m.sink*Math.sqrt(3)},
      bounds:{value:new U(...m.range)},visibilityPass},
    vertexShader:`
      varying vec2 st,depthScale;
      void main(){
        st=uv;
        vec4 clip=projectionMatrix*(modelViewMatrix[3]+vec4(position.xy,0.,0.));
        gl_Position=clip;
        depthScale=vec2(.5+.5*clip.z,.5*projectionMatrix[2][2]);
      }`,
    fragmentShader:`
      uniform sampler2D rgb,depthRG,calibrated;
      uniform int grade;
      uniform vec2 bounds;
      uniform bool real,debugZ,visibilityPass;
      uniform float flatZ;
      varying vec2 st,depthScale;
      vec3 enrich(vec3 c){
        float y=dot(c,vec3(.2126,.7152,.0722));
        float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
        float boost=.18*smoothstep(.009,.06,y)*(1.-smoothstep(.32,.72,y))
          *(1.-smoothstep(.14,.38,hi-lo));
        float limit=min(lo/max(y-lo,.00001),(1.-hi)/max(hi-y,.00001));
        return c+min(boost,limit)*(c-y);
      }
      void main(){
        vec4 c=texture2D(rgb,st);
        if(c.a<.38)discard;
        if(grade!=0&&!debugZ&&!visibilityPass){
          // Same bottom-up integer centre sampling as variants() in bake.py.
          ivec2 size=textureSize(rgb,0);
          ivec2 pixel=clamp(ivec2(st*vec2(size)),ivec2(0),size-1);
          ivec2 source=(2*pixel+1)*textureSize(calibrated,0)/(2*size);
          c.rgb=texelFetch(calibrated,source,0).rgb;
          if(grade==2)c.rgb=enrich(c.rgb);
        }
        float offset=flatZ;
        if(real||debugZ){
          float code=dot(floor(texture2D(depthRG,st).rg*255.+.5),vec2(256.,1.));
          float t=(code-1.)/65534.;
          if(real)offset=mix(bounds.x,bounds.y,t);
          if(debugZ)c.rgb=vec3(t);
        }
        float z=depthScale.x+offset*depthScale.y;
        gl_FragDepth=z;
        gl_FragColor=vec4(c.rgb,visibilityPass?0.:1.);
        #include <colorspace_fragment>
      }`
  })
  const card=new Mesh(geometry,material)
  card.name=m.id
  card.position.set(m.x,-m.sink,m.z)
  card.frustumCulled=false
  // Same basis as alphaCaster. Shift along the sun ray to lift the lower edge.
  const {w,h,x,y}=m.sun
  const plane=new Plane(w,h),p=plane.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)+x,b=p.getY(i)+y
    const lift=Math.max(0,m.sink-b/run)
    p.setXYZ(i,.6*a-24/31*lift,b/run+lift,.8*a+18/31*lift)
  }
  const map=await raster(architecturePNG[m.id+'_sun'],false)
  const shadow=new Mesh(plane,caster(plane,{map,alphaTest:.5}).material)
  shadow.position.copy(card.position)
  shadow.frustumCulled=false
  shadow.castShadow=true
  scene.add(card,shadow)
  homes.push(card)
  facades.push({card,shadow,images,m})
}
async function loadVillage(load){
  ui.strength.oninput=ui.reach.oninput=ui.foundation.oninput=contactSettings
  await loadContact()
  for(const m of buildings){
    const option=document.createElement('option')
    option.textContent=option.value=m.id
    ui.asset.append(option)
  }
  ui.savePNG.onclick=()=>{
    const link=document.createElement('a')
    const key=ui.asset.value+(ui.layer.value==='sun'?'_sun':'_'+ui.res.value+ui.layer.value)
    link.href=architecturePNG[key]
    link.download=key+'.png'
    link.click()
  }
  const [ref,tex]=await Promise.all([load(files.Cottage[0]),raster(files.Cottage[1],false)])
  tex.channel=1;tex.flipY=false
  const h=ref.scene
  h.name='Cottage';h.position.set(13.6,-.075,5.3);h.scale.setScalar(9.3/9)
  h.children[0].material.aoMap=tex
  h.children[0].castShadow=h.children[0].receiveShadow=true
  h.children[0].material.onBeforeCompile=s=>{
    s.uniforms.visibilityPass=visibilityPass
    s.fragmentShader='uniform bool visibilityPass;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
      '#include <opaque_fragment>\nif(visibilityPass) gl_FragColor.a=0.;')
  }
  scene.add(h);homes.push(h)
  await Promise.all(buildings.map(structure))
  for(const [i,m] of buildings.entries()){
    ui[['hut','hall','shop','watch'][i]].onclick=()=>reset(state.nav,{x:m.x+m.door[0],z:m.z+m.door[1],headingDegrees:45})
  }
  ui.dense.onclick=()=>reset(state.nav,{x:-16,z:-49,headingDegrees:45})
  ui.lookout.onclick=()=>reset(state.nav,{x:12,z:20,headingDegrees:45})
  Object.assign(state,{buildings,facades})
}
function plan(map){
  map.houses=layout.map(([model,x,z,width,depth,height],i)=>({id:model+i,model,x,z,width,depth,height}))
  map.trails[0].splice(5,4,[-24.8,-19],[-24,-15],[-17,-14],[-11,-14],[-6,-10])
  map.trails[1].splice(6,2,[22,23],[22,29],[20,32])
  map.trails[2].splice(0,4,[-1,1],[-1.6,7.9],[-9,9],[-18,7])
  map.trails[3].splice(1,5,[4,-2],[12.8,-3],[12.8,-14],[12,-23],[4,-28])
  map.trails[4]=[[-21,-14.58],[-21.03,-17.9]]
  map.trails[5]=[[14.3,9.8],[14.1,8.25]]
  map.trails.push([[-10,8.8],[-10.6,4.9]],[[4,-2],[2,-5.45]],[[12.8,-3],[14,0],[18,.3],[18,-3.07]],
    [[20,32],[17,30.05]],[[8.6,-2.45],[8.6,-7.1]])
  map.plots[0]=[-18,1,7,7]
  map.plots[3]=[-29,-13.7,6.5,8]
  map.plots[5]=[23,-5,3,4]
  map.fences.splice(0,4,[-12.5,7.35,2,.16],[14,-10,.16,4.4],[-14,1,.16,7.2],[-18,-2.7,6.1,.16])
  map.fences[6]=[-23.7,-21,.16,4.5]
  map.barrels.splice(0,8,[-3,4.73],[-3,3.91],[9.7,-4.55],[10.5,-4.55],[-13,-15.95],[9.45,6.66],[20.8,23.7],[-5,7.3])
  map.groves.splice(0,6,[-13.7,6.4,7.8,0],[-13.7,1,7.2,1],[-13.7,-1.8,6.4,2],[1,-16.8,7.6,0],[6,-16.7,7.2,1],[12,-6.7,6.8,2])
}
