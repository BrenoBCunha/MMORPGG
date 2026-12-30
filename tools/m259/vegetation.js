const alternatives=new Map(),threshold={value:.38}
const modes={lol:4,ph:4,gravy:6,crow:5,zen:2}
async function raster(url,srgb){
  const img=new Image()
  img.src=url
  await img.decode()
  const tex=new Texture(img)
  tex.magFilter=tex.minFilter=wn
  tex.generateMipmaps=false
  if(srgb)tex.colorSpace='srgb'
  tex.needsUpdate=true
  return tex
}
function shadowProxy(radius,base){
  // Only the standard Three depth material sees this closed, tapered proxy.
  const vertices=[],indices=[]
  for(const [y,r] of [[-.01,.016],[base,.014],[base+.03,radius],[.69,radius*.67],[.98,.004]]){
    for(let i=0;i<6;i++)vertices.push(r*Math.cos(i*Math.PI/3),y,r*Math.sin(i*Math.PI/3))
  }
  for(let i=0;i<24;i++){
    const b=i%6===5?i-5:i+1
    indices.push(i,i+6,b,b,i+6,b+6)
  }
  const geo=new Plane()
  geo.deleteAttribute('uv');geo.deleteAttribute('normal')
  geo.setAttribute('position',new Y(vertices,3));geo.setIndex(indices)
  const mat=new Basic({side:2})
  mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=vec4(2.,2.,2.,1.);')}
  return {geometry:geo,material:mat,proxy:true}
}
async function card(id){
  const {height,width,span,cx,cy,color,z}=files.sprites[id]
  const [rgb,depth]=await Promise.all([raster(color,true),raster(z,false)])
  const geo=new Plane(width/height,span/height)
  geo.translate(cx/height,cy/height-.008,0)
  geo.computeBoundingSphere()
  geo.boundingSphere.center.set(0,0,0);geo.boundingSphere.radius=1.6
  const mat=new Shader({
    uniforms:{rgb:{value:rgb},depthRG:{value:depth},heroDepth:mask,invSize:pixel,revealAvatar:enabled,cut:threshold},
    vertexShader:`
      varying vec2 st;
      varying vec2 zScale;
      varying vec3 tone;
      void main(){
        st=uv;
        tone=instanceColor;
        float h=length(instanceMatrix[1].xyz);
        vec4 anchor=modelViewMatrix*instanceMatrix[3];
        vec4 clip=projectionMatrix*(anchor+vec4(position.xy*h,0.,0.));
        gl_Position=clip;
        zScale=vec2(.5+.5*clip.z,.5*projectionMatrix[2][2]*h);
      }`,
    fragmentShader:`
      uniform sampler2D rgb,depthRG,heroDepth;
      uniform vec2 invSize;
      uniform bool revealAvatar;
      uniform float cut;
      varying vec2 st,zScale;
      varying vec3 tone;
      void main(){
        vec4 c=texture2D(rgb,st);
        if(c.a<cut)discard;
        vec2 rg=floor(texture2D(depthRG,st).rg*255.+.5);
        float code=dot(rg,vec2(256.,1.));
        if(code<.5)discard;
        float offset=(code-16384.)/32767.-.5;
        float z=zScale.x+offset*zScale.y;
        if(revealAvatar){
          float avatar=texture2D(heroDepth,gl_FragCoord.xy*invSize).r;
          if(avatar<1. && z<avatar)discard;
        }
        gl_FragDepth=z;
        gl_FragColor=vec4(c.rgb*tone,1.);
        #include <colorspace_fragment>
      }`
  })
  const pine=id.startsWith('ph2')||id.startsWith('ph3')
  return [{geometry:geo,material:mat,card:true},shadowProxy(pine?.135:Math.min(.29,width/height*.29),pine?.38:.14)]
}
async function lowTree(url){
  const {scene:root}=await new Loader().loadAsync(url)
  root.updateMatrixWorld(true)
  let bounds
  const meshes=[]
  root.traverse(m=>{
    if(!m.isMesh)return
    meshes.push(m)
    const g=m.geometry
    g.applyMatrix4(m.matrixWorld)
    g.computeBoundingBox()
    bounds=bounds?bounds.union(g.boundingBox):g.boundingBox.clone()
    const mat=m.material
    mat.transparent=false;mat.depthWrite=true;mat.side=mat.shadowSide=2
    mat.alphaTest=.5
    if(mat.map){mat.map.magFilter=wn;mat.map.minFilter=1008;mat.map.needsUpdate=true}
    revealMaterial(mat)
  })
  const h=bounds.max.y-bounds.min.y
  const foot=[]
  for(const m of meshes){
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)<bounds.min.y+h*.025)foot.push([p.getX(i),p.getZ(i)])
  }
  const center=k=>(Math.min(...foot.map(p=>p[k]))+Math.max(...foot.map(p=>p[k])))/2
  for(const m of meshes){
    m.geometry.translate(-center(0),-bounds.min.y-.013*h,-center(1))
    m.geometry.scale(1/h,1/h,1/h)
    m.geometry.computeBoundingSphere()
    m.geometry.computeBoundingBox()
  }
  return meshes
}
async function prepareAlternatives(){
  await Promise.all([
    ...Object.keys(files.sprites).map(async id=>alternatives.set(id,await card(id))),
    ...Object.entries(files.low).map(async ([id,url])=>alternatives.set(id,await lowTree(url)))
  ])
  for(const t of all){
    t.original=t.box
    const b=t.original.clone()
    b.min.set(-.7,-.05,-.7);b.max.set(.7,1.1,.7)
    t.cover=b
  }
  state.alternatives=alternatives
}
function altKey(t,mode){
  if(mode==='lol')return mode+(t.meters<2.8?3:t.meters<5.9?2:t.angle>3.14?1:0)+'_'+ui.source.value
  const i=Math.min(modes[mode]-1,Math.floor(t.angle/6.283*modes[mode]))
  return mode+i+((mode==='ph'||mode==='lol')?'_'+ui.source.value:'')
}
