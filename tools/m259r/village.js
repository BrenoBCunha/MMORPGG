const templates=new Map(),palette=new Map(),cache=new Map(),batches=new Map()
const layout=[
 ['Hut',-7.9,2.35,6.38,6.42,6.5],
 ['Hall',5,-10.3,9.34,6.45,9.6],
 ['Workshop',-17,-19.77,9.4,8.16,7.1],
 ['Cottage',13.6,5.3,6.9,4.65,9.3],
 ['Stall',18,-4.7,5.92,3.1,3.45]
]
const plan3D=[]
function build(key,x,z){
  if(key==='Workshop')z-=.83 // collider includes the workbench and front supports
  const house=new Group()
  house.name=key;house.position.set(x,-.04,z)
  homes.push(house)
  function put(id,u,h,v,yaw=0,sx=1,sy=1,sz=1,bank=0,tilt=0){
    const obj=new Group()
    obj.position.set(x+u,h-.04,z+v)
    obj.scale.set(sx,sy,sz)
    obj.rotation.set(tilt,yaw,bank,'YXZ')
    obj.updateMatrix()
    if(!batches.has(id))batches.set(id,[])
    batches.get(id).push(obj.matrix)
    plan3D.push({house:key,id,x:u,y:h,z:v,yaw,sx,sy,sz,bank,tilt})
  }
  // C01/C02 not supplied. Oak framing and dark recesses are temporary infill.
  const pi=Math.PI
  function wood(u,h,v,w,height,d,bank=0,tilt=0){
    put('oak',u,h,v,0,w,height,d,bank,tilt)
  }
  function side(angle,r,base,styles,stone){
    const c=Math.cos(angle),s=Math.sin(angle)
    const panel=(id,u,h,depth=0,sx=1,sy=1)=>put(id,u*c+(r+depth)*s,base+h,(r+depth)*c-u*s,angle,sx,sy,id==='oak'?.23:1)
    const prefix=stone?'A01_':'B01_'
    styles.forEach((kind,i)=>{
      const u=(i-(styles.length-1)/2)*3
      panel(kind==='brace'?'B02_brace':prefix+(kind==='plain'?stone?'stone':'frame':kind),u,0,0,1.012,1.012)
      if(kind==='window'){
        const a=stone?.21:.11
        panel('dark',u,1.64,a-.045,1.04,1.1)
        panel(i%2||key==='Hut'?'E01_shutters':'E01_window',u,1.065,a+.025)
      }
      if(kind==='entry'){
        panel(key==='Workshop'?'E01_gate':'E01_door',u,0,stone?.225:.128)
        panel('F01_step',u,.025,.37)
      }
    })
    for(let i=0;i<=styles.length;i++){
      const u=(i-styles.length/2)*3
      if(stone)panel('A02_pilaster',u,0,0,.74,1.012)
      else panel('oak',u,1.49,0,.17,3.04)
    }
    panel('oak',0,2.99,0,3*styles.length+.28,.17)
  }
  function walls(w,base,front,stone){
    side(0,3,base,front,stone)
    side(pi,3,base,front.map(()=> 'plain'),stone)
    side(pi/2,w/2,base,['window','plain'],stone)
    side(-pi/2,w/2,base,['plain','window'],stone)
  }
  function roof(w,top,reed,attic=false){
    const n=w/3,prefix=reed?'D02_':'D01_'
    const step=(w+.6)/n
    for(const sign of [1,-1]){
      const yaw=sign===1?0:pi
      for(let i=0;i<n;i++){
        const u=(i-(n-1)/2)*step
        const dormer=attic&&sign===1&&i===1
        put(prefix+(dormer?'dormer':reed?'reed':'tile'),u,top-.2,sign*1.62,yaw,step/3.33*1.018)
        if(sign===1)put(prefix+'ridge',u,top+3.09,0,pi/2,1,1,step/3.33*1.02)
      }
      put(reed?'A02_gable':'B02_gable',sign*w/2,top-.07,0,sign*pi/2,1.035,1.045)
      // Under-roof lining covers pinholes without editing the source roof.
      wood(0,top+1.37,sign*1.55,w+.35,.13,4.54,0,sign*pi/4)
      for(const end of [-1,1])put(prefix+'verge',end*(w/2+.23),top-.24,sign*1.61,yaw)
      wood(0,top-.03,sign*3,w+.57,.19,.28)
    }
    wood(0,top+3.08,0,w+.48,.2,.34)
  }
  if(key==='Hut'){
    walls(6,0,['window','entry'],true)
    roof(6,3,true)
    put('F01_chimney',-1.73,2.6,-.95)
  }else if(key==='Hall'){
    walls(9,0,['window','entry','window'],true)
    walls(9,3,['window','brace','window'],false)
    roof(9,6,false,true)
    put('F01_chimney',-3.34,5.6,-1.2)
    put('F02_rail',0,3.08,3.54)
    wood(0,3.05,3.31,3.16,.19,.83)
    for(const a of [-1,1])wood(a*1.37,2.77,3.38,.14,.91,.15,0,.86)
  }else if(key==='Workshop'){
    walls(9,0,['plain','entry','window'],true)
    roof(9,3,false,true)
    put('F01_chimney',3.55,2.83,.9,0,1.36,1.17,1.32)
    put('F03_awning',-2.86,0,3.97,0,1.08,1.04)
    put('F03_bench',-2.85,.04,3.92)
    put('F03_sign',1.07,1.5,3.3,0,.77,.78)
    put('F01_stairs',0,0,3.46,0,1,.52,.9)
  }else if(key==='Stall'){
    for(const sign of [-1,1]){
      put('F03_stall',sign*1.49,0,-.31)
      put('F03_awning',sign*1.49,0,.74,0,1,1.07)
    }
    put('F03_sign',-2.94,1.43,1.34,0,.66,.7)
    put('F03_bench',1.58,.03,1.27,0,.95,.93,.56)
  }else if(key==='Watch'){
    put('F01_plinth',0,0,0,0,1.14,.68,1.14)
    for(const h of [.53,3.32])for(let i=0;i<4;i++){
      const a=i*pi/2
      put('F02_support',1.45*Math.sin(a),h,1.45*Math.cos(a),a)
    }
    for(const a of [-1,1])for(const b of [-1,1])wood(a*1.43,4.39,b*1.43,.28,8.64,.28)
    for(const y of [3.32,6.12,8.61])wood(0,y,0,3.64,.2,3.64)
    for(let i=0;i<4;i++){
      const a=i*pi/2
      put('F02_rail',1.7*Math.sin(a),6.18,1.7*Math.cos(a),a,1.15)
    }
    put('F02_stairs',0,.49,1.05,0,.94,.96,.72)
    put('F02_stairs',0,3.23,-.95,pi,.94,.96,.72)
    for(const sign of [-1,1]){
      put('D02_reed',0,8.44,sign*.99,sign===1?0:pi,1.22,.61,.61)
      put('B02_gable',1.55*sign,8.5,0,sign*pi/2,.55,.62)
      wood(0,9.4,.93*sign,3.8,.13,2.74,0,sign*pi/4)
    }
    put('D02_ridge',0,10.36,0,pi/2,1,.8,1.25)
  }
}
function applyPalette(){
  const n=+ui.res.value
  for(const [key,m] of palette){
    if(!cache.has(key+n)){
      const original=cache.get(key+2048)
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=n
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingQuality='high';ctx.drawImage(original.image,0,0,n,n)
      const tex=new Texture(canvas)
      tex.flipY=false;tex.colorSpace='srgb';tex.magFilter=wn;tex.minFilter=1008
      tex.wrapS=original.wrapS;tex.wrapT=original.wrapT;tex.needsUpdate=true
      cache.set(key+n,tex)
    }
    m.map=cache.get(key+n)
  }
  for(const h of homes)if(h.name==='Cottage')h.children[0].material.aoMapIntensity=.68*ao.value
}
async function loadVillage(load){
  const image=new Image();image.src=files.Cottage[1]
  const [kit,ref,oak]=await Promise.all([load(files.kit),load(files.Cottage[0]),raster(files.oak,true),image.decode()])
  const tex=new Texture(image)
  tex.channel=1;tex.flipY=false;tex.needsUpdate=true
  const h=ref.scene
  h.name='Cottage';h.position.set(13.6,-.075,5.3);h.scale.setScalar(9.3/9)
  h.children[0].material.aoMap=tex
  h.children[0].castShadow=h.children[0].receiveShadow=true
  revealMaterial(h.children[0].material)
  scene.add(h);homes.push(h)
  kit.scene.traverse(o=>{
    if(!o.isMesh)return
    templates.set(o.name,o)
    const m=o.material
    cache.set(m.name+2048,m.map)
    palette.set(m.name,m)
    revealMaterial(m)
  })
  for(const [id,color] of [['oak',0x99775e],['dark',0x322c27]]){
    const mat=new mp({color,map:oak,roughness:1})
    revealMaterial(mat)
    templates.set(id,new Mesh(new Box(1,1,id==='dark'?.045:1),mat))
  }
  for(const [key,x,z] of layout)if(key!=='Cottage')build(key,x,z)
  build('Watch',17.5,25.5)
  for(const [key,matrices] of batches){
    const src=templates.get(key)
    if(!src)throw Error('Módulo ausente '+key)
    const m=new Instances(src.geometry,src.material,matrices.length)
    matrices.forEach((v,i)=>m.setMatrixAt(i,v))
    m.name=key;m.castShadow=m.receiveShadow=true
    m.computeBoundingSphere()
    scene.add(m)
  }
  for(const [id,x,z] of [['hut',-6.4,7.4],['hall',5,-4.9],['shop',-17,-14],['watch',17.5,21.5],['dense',-16,-49]]){
    ui[id].onclick=()=>reset(state.nav,{x,z,headingDegrees:45})
  }
  Object.assign(state,{palette,plan3D,templates})
}

