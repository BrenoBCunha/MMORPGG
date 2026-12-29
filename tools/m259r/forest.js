// Projection from light space for sun=(-24,31,18), independent of the game camera.
const L=Math.hypot(30,31), rise=31/L, run=30/L
const canvas=document.createElement('canvas')
canvas.width=canvas.height=4096
const canopy=new Texture(canvas)
canopy.flipY=false
canopy.generateMipmaps=false
canopy.minFilter=canopy.magFilter=1006
state.canopy={value:canopy}
state.weight={value:0}
const shadowTextures={},threshold={value:.38}
let lastMix=-1,painted=-1
function caster(geo,options={}){
  const mat=new Basic({side:2,...options})
  mat.shadowSide=2
  // The shadow depth material still draws these meshes.
  mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=vec4(2.,2.,2.,1.);')}
  return {geometry:geo,material:mat,proxy:true}
}
function branches(radius,foot){
  const points=[],idx=[]
  function triangle(a,b,c){
    const i=points.length/3
    points.push(...a,...b,...c);idx.push(i,i+1,i+2)
  }
  for(let k=0;k<7;k++){
    const base=foot+(1-foot)*k/7,r=radius*(1-.12*k)
    for(let j=0;j<9;j++){
      const a=j*.698+k*1.9,rr=r*(.77+.23*Math.sin(11*j+37*k))
      const edge=(t,s,y)=>[rr*s*Math.cos(t),y,rr*s*Math.sin(t)]
      const tip=edge(a,1,base-.035)
      for(const s of [-1,1])triangle([0,Math.min(1,base+.22),0],tip,edge(a+s*.31,.71,base+.018))
    }
  }
  for(let i=0;i<5;i++){
    const p=(j,y)=>[.016*Math.cos(1.257*j),y,.016*Math.sin(1.257*j)]
    triangle(p(i,0),p(i+1,0),p(i,.75));triangle(p(i,.75),p(i+1,0),p(i+1,.75))
  }
  const g=new Plane()
  g.deleteAttribute('uv');g.deleteAttribute('normal')
  g.setAttribute('position',new Y(points,3));g.setIndex(idx)
  return caster(g)
}
function alphaCaster(id,map){
  const {w,h,x,y}=files.sun[id]
  const g=new Plane(w,h)
  g.translate(x,y,0)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)
    p.setXYZ(i,.6*u,v/run-.008,.8*u)
  }
  g.computeBoundingBox();g.computeBoundingSphere()
  return {...caster(g,{map,alphaTest:.52}),solar:true}
}
async function loadForest(){
  await Promise.all(Object.keys(files.sun).map(async id=>{
    const [tree,tex]=await Promise.all([card(id+'_80'),raster(files.sun[id].image,false)])
    shadowTextures[id]=tex
    const pine=id.startsWith('ph2')||id.startsWith('ph3')
    const cut=alphaCaster(id,tex)
    const tiers=branches(pine?.155:Math.min(.32,files.sun[id].w*.35),pine?.41:.14)
    parts.set(id,[tree,tiers,cut])
  }))
  models.push(...files.dimensions.map(([height,rx,rz,sink])=>({height,rx,rz,sink})))
}
function mixForest(){
  const ratio=+ui.mix.value
  ui.ratio.textContent=ratio+' / '+(100-ratio)+' %'
  if(lastMix!==ratio){
    lastMix=ratio
    let n=0
    for(const t of all){
      const lol=t.rank<Math.round(all.length*ratio/100)
      if(lol)n++
      t.key=lol?'lol'+(t.meters<2.8?3:t.meters<5.9?2:t.angle>3.14?1:0):'ph'+Math.floor(4*t.angle/6.283)
      const seed=t.angle/6.283
      t.tint.setRGB(.86+.21*seed,.92+.13*seed,.96+.15*(1-seed))
      if(lol)t.tint.multiplyScalar(1.11)
      else t.tint.multiply(new J().setRGB(.96,1.035,1.065))
    }
    state.mix=[n,all.length-n]
  }
  const maskMode=ui.tech.value==='ground'&&ui.sun.checked
  state.weight.value=maskMode?.83:0
  if(maskMode&&painted!==ratio){
    // Composite by maximum opacity. Rebuild only on distribution changes.
    const ctx=canvas.getContext('2d',{alpha:false}),k=canvas.width/(2*extent)
    ctx.resetTransform()
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='black';ctx.fillRect(0,0,4096,4096)
    ctx.globalCompositeOperation='lighten'
    for(const t of all){
      const m=files.sun[t.key],s=k*t.meters
      const a=m.x-m.w/2,b=(m.y+m.h/2-.008*run)/rise
      ctx.setTransform(.6*s,.8*s,-.8*s/rise,.6*s/rise,
        (t.x+extent)*k+s*(.6*a+.8*b),(t.z+extent)*k+s*(.8*a-.6*b))
      ctx.drawImage(shadowTextures[t.key].image,0,0,m.w,m.h)
    }
    canopy.needsUpdate=true
    painted=ratio
  }
}
function prepareTrees(){
  const template=new Box()
  template.computeBoundingBox()
  template.boundingBox.min.set(-.7,-.05,-.7)
  template.boundingBox.max.set(.7,1.1,.7)
  for(const [i,t] of all.entries()){
    t.box=template.boundingBox
    t.random=fract(Math.sin(t.x*87.11+t.z*13.37+i*1.31)*9348)
    t.solarMatrix=t.transform.clone().makeScale(t.meters,t.meters,t.meters).setPosition(t.x,t.y,t.z)
  }
  ;[...all].sort((a,b)=>a.random-b.random).forEach((t,i)=>t.rank=i)
  template.dispose()
}
