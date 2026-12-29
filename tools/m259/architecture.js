const library={},palette=new Map()
async function loadVillage(load){
  await Promise.all(Object.entries(files.tex).map(async ([key,url])=>{
    const image=new Image()
    image.src=url
    await image.decode()
    const map=new Texture(image)
    map.colorSpace='srgb';map.flipY=false;map.wrapS=map.wrapT=1000
    map.magFilter=wn;map.minFilter=1008;map.needsUpdate=true
    library[key]=map
  }))
  await Promise.all([...layout,['Watch',17.5,25.5]].map(async ([key,x,z])=>{
    const asset=files[key],reference=key==='Cottage'
    const h=(await load(reference?asset[0]:asset)).scene
    if(reference){
      const image=new Image()
      image.src=asset[1];await image.decode()
      const tex=new Texture(image)
      tex.channel=1;tex.flipY=false;tex.needsUpdate=true
      h.children[0].material.aoMap=tex
      h.scale.setScalar(9.3/9)
    }
    h.name=key
    h.position.set(x,reference?-.075:-.032,z)
    h.traverse(m=>{
      if(!m.isMesh)return
      m.castShadow=m.receiveShadow=true
      if(!reference){
        const id=m.material.name
        if(!palette.has(id))palette.set(id,m.material)
        m.material=palette.get(id)
        m.material.vertexColors=true
      }
      revealMaterial(m.material)
    })
    scene.add(h);homes.push(h)
  }))
  for(const [id,x,z] of [['hut',-7.8,7.5],['hall',4,-5],['shop',-17,-14],['watch',17.5,21.5]]){
    ui[id].onclick=()=>reset(state.nav,{x,z,headingDegrees:45})
  }
  state.palette=palette
}
function applyPalette(){
  for(const [name,mat] of palette){
    const tex=library[name+ui.res.value]
    if(!tex)throw Error('Material ausente '+name)
    mat.map=tex
  }
  for(const h of homes)if(h.name==='Cottage')h.children[0].material.aoMapIntensity=.68*ao.value
}
