const {chromium}=require(process.env.PLAYWRIGHT || 'playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const root='local-assets/m2510/'
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,500))})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,500))}})
await page.goto(require('node:url').pathToFileURL(root+'Pinavia-M2510-Depth.html').href)
await page.waitForFunction(()=>window.forest?.stats||document.querySelector('#pinelab output')?.textContent.includes('Error'),null,{timeout:45000}).catch(async e=>{console.log(await page.evaluate(()=>[document.body.innerText.slice(0,600),document.querySelector("#pinelab")?.innerText,!!window.forest,document.hasFocus()]));throw e})
await page.keyboard.press('l')
const checks=await page.evaluate(()=>{
 const f=forest,nav=f.nav
 const blocked=[],over=[],doors=[]
 let total=0
 for(const [k,path] of f.paths.entries()){
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)/.2)
   for(let j=0;j<=n;j++){
    const p={x:x+dx*j/n,z:z+dz*j/n}
    if(Math.max(Math.abs(p.x),Math.abs(p.z))>63.4)continue
    total++
    if(!nav.isWalkable(p)&&!blocked.some(q=>q[0]===k&&q[1]===i))blocked.push([k,i,p,f.region.data.objects.filter(o=>Math.abs(p.x-o.x)<o.width/2+.5&&Math.abs(p.z-o.z)<o.depth/2+.5).map(o=>o.id)])
    if(f.active.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<1.55+t.width/Math.SQRT2))over.push(p)
   }
  }
 }
 for(const m of f.buildings){
  const p={x:m.x+m.door[0],z:m.z+m.door[1]}
  doors.push([m.id,nav.isWalkable(p),nav.route({x:0,z:0},p)?.length])
 }
 return {total,blocked,over:over.length,doors,n:f.active.length,mix:f.mix,moved:f.relocated,lost:f.unplaced,stats:f.stats}
})
console.log(JSON.stringify(checks))

if(process.argv.includes('quick'))return
assert.equal(checks.over,0)
assert.ok(checks.doors.every(([,walk,n])=>walk&&n))
assert.ok(checks.blocked.every(([,,p])=>Math.max(Math.abs(p.x),Math.abs(p.z))>62.5))
const setup=async (spot,options={})=>{
 await page.evaluate(({spot,options})=>{
  const f=forest,u=f.ui
  for(const [k,v] of Object.entries({mode:'B',res:64,zoomLab:.8,grid:80,mix:80,debugZ:false,boxes:false,contact:true,sun:true,reveal:true,...options}))
   u[k][typeof v==='boolean'?'checked':'value']=v
  u.zoomLab.oninput();f.change()
  if(typeof spot==='string')u[spot].click()
  else f.reset(f.nav,{...spot,headingDegrees:45})
 },{spot,options})
 await page.waitForTimeout(480)
}
const rows=[],pixels=[]
if(process.argv.includes('art')){
 const probes=[]
 for(const spot of ['hall','hut','shop','watch','grove']){
  await setup(spot)
  const samples=await page.evaluate(()=>{
   const f=forest,u=f.ui,r=f.renderer,w=1024,h=768
   const frame=(grade,enabled=true,strength=78,reach=56)=>{
    u.grade.value=grade;u.foundation.checked=enabled;u.strength.value=strength;u.reach.value=reach
    f.change();f.draw(r,f.scene,f.camera,f.light,f.hero)
    const data=new Uint8Array(w*h*4)
    r.readRenderTargetPixels(f.rt,(f.rt.width-w)/2,(f.rt.height-h)/2,w,h,data)
    return data
   }
   const diff=(a,b)=>{
    let changed=0,darker=0,black=0
    for(let j=0;j<a.length;j+=4){
     const shift=Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])
     if(!shift)continue
     changed++
     if(a[j]+a[j+1]+a[j+2]>b[j]+b[j+1]+b[j+2])darker++
     if(b[j]+b[j+1]+b[j+2]===0)black++
    }
    return {changed,darker,black}
   }
   return [64,80,96].map(ppm=>{
    u.res.value=ppm
    const a=frame('A'),b=frame('B'),c=frame('C'),off=frame('B',false)
    const result={ppm,ab:diff(a,b),bc:diff(b,c),ao:diff(off,b),zero:diff(off,frame('B',true,0)),short:diff(off,frame('B',true,78,25)),wide:diff(off,frame('B',true,78,82))}
    frame('B')
    return result
   })
  })
  probes.push({spot,samples})
  console.log(spot,samples[0])
  if(process.argv.includes('shots')){
   for(const grade of spot==='hall'?['A','B','C','off']:['B']){
    await setup(spot,{grade:grade==='off'?'B':grade,foundation:grade!=='off'})
    await page.screenshot({path:root+spot+grade+'.png'})
   }
  }
 }
 fs.writeFileSync(root+'art-r2.json',JSON.stringify(probes,null,2))
 assert.deepEqual(errors,[])
 for(const {spot,samples} of probes)for(const s of samples){
  assert.equal(s.zero.changed,0)
  if(spot==='grove')assert.equal(s.ao.changed,0)
  else assert.ok(s.ab.changed>100&&s.bc.changed>100&&s.short.changed<s.ao.changed&&s.ao.changed<s.wide.changed)
 }
 return
}
for(const spot of ['hut','hall','shop','watch','grove','lookout']){
 await setup(spot)
 assert.ok(await page.evaluate(()=>forest.nav.isWalkable(forest.hero.position)))
 if(process.argv.includes('shots'))await page.screenshot({path:root+spot+'.png'})
}
for(const [i,res] of [64,80,96].entries()){
 const zoom=[.7,1.8,.8][i]
 await setup('hall',{res,zoomLab:zoom,mix:[0,100,80][i],grid:[0,64,96][i],debugZ:i===0,boxes:i===1,sun:i!==1,contact:i!==1})
 const data=await page.evaluate(()=>[forest.ppm,forest.camera.zoom,forest.mix,forest.facades.map(({card})=>card.material.uniforms.rgb.value.image.width)])
 console.log('switch',data)
 assert.equal(data[1],zoom)
 assert.equal(data[0],[0,64,96][i])
 if(i<2)assert.equal(data[2][i],0)
}
const edges=process.argv.includes('edges')
if(edges||process.argv.includes('rgb')){
 // Isolate each card on a temporary layer, one target pixel per PNG texel.
 const colors=await page.evaluate(()=>{
  const f=forest,r=f.renderer,cam=f.view.clone(),rt=f.rt.clone(),rows=[]
  const prev=r.getRenderTarget(),shadows=r.shadowMap.autoUpdate
  r.shadowMap.autoUpdate=false
  cam.layers.set(8);cam.zoom=1;cam.updateMatrixWorld()
  rt.texture.generateMipmaps=false
  for(const {m,card,images} of f.facades){
   const anchor=card.position.clone().applyMatrix4(cam.matrixWorldInverse)
   cam.left=anchor.x+m.cx-m.width/2;cam.right=cam.left+m.width
   cam.bottom=anchor.y+m.cy-m.span/2;cam.top=cam.bottom+m.span
   cam.updateProjectionMatrix()
   card.layers.enable(8)
   for(const variant of ['A','B'])for(const [ppm,[rgb,z]] of Object.entries(images)){
    f.ui.grade.value=variant;f.change()
    const {width:w,height:h}=rgb.image
    card.material.uniforms.rgb.value=rgb;card.material.uniforms.depthRG.value=z
    rt.setSize(w,h);r.setRenderTarget(rt);r.render(f.scene,cam)
    const bytes=new Uint8Array(4*w*h)
    r.readRenderTargetPixels(rt,0,0,w,h,bytes)
    const canvas=document.createElement('canvas')
    const source=variant==='A'?rgb.image:card.material.uniforms.calibrated.value.image
    const W=canvas.width=source.width,H=canvas.height=source.height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(source,0,0)
    const src=ctx.getImageData(0,0,W,H).data
    let max=0,n=0
    for(let y=0;y<h;y+=7)for(let x=0;x<w;x+=7){
     const sy=H-1-Math.floor((h-y-.5)*H/h),sx=Math.floor((x+.5)*W/w)
     const i=(sy*W+sx)*4,j=((h-1-y)*w+x)*4
     if(src[i+3]!==255)continue
     for(let k=0;k<3;k++){
      const t=src[i+k]/255
      const expected=255*(t<=.04045?t/12.92:((t+.055)/1.055)**2.4)
      max=Math.max(max,Math.abs(bytes[j+k]-expected))
     }
     n++
    }
    rows.push([m.id,ppm,n,max,variant])
   }
   card.layers.disable(8)
  }
  r.setRenderTarget(prev);r.shadowMap.autoUpdate=shadows;rt.dispose();f.ui.grade.value='B';f.change()
  return rows
 })
 console.log('RGB',colors)
 assert.ok(colors.length===24&&colors.every(([, ,n,max])=>n>1000&&max<2))
 if(!edges){assert.deepEqual(errors,[]);return}
}
const corners=await page.evaluate(()=>forest.buildings.flatMap(m=>{
 const [u,v,w,d]=m.boxes[0],z=m.z+v-d/2-.85
 return [[m.x+m.door[0],m.z+m.door[1]],[m.x+u,z],
  ...[-2,-1.6,-1.3,-1,-.75,-.5,-.25,0,.25,.5,.75,1].map(dx=>[m.x+u+w/2+dx,z]),
  [m.x+u+w/2+1.05,m.z+v]].map(([x,z],i)=>({x,z,id:m.id,i,walk:forest.nav.isWalkable({x,z})}))
}))
for(const spot of edges?corners:['hut',{x:-10,z:-.95},{x:-4.7,z:-.95},{x:-4.45,z:-.95},{x:17.5,z:21.7},'watch','dense']){
 if(edges&&!spot.walk)continue
 await setup(spot,edges?{zoomLab:[.7,.8,1.4][spot.i%3],res:[64,80,96][spot.i%3]}:{})
 const result=await page.evaluate(()=>{
  const f=forest,r=f.renderer
  function frame(){
   f.draw(r,f.scene,f.camera,f.light,f.hero)
   const a=new Uint8Array(512*384*4)
   r.readRenderTargetPixels(f.rt,(f.rt.width-512)/2,(f.rt.height-384)/2,512,384,a)
   return a
  }
  function diff(a,b){
   let n=0
   for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++
   return n
  }
  const base=frame()
  const cards=f.facades.map(o=>o.card).concat([...f.buckets].filter(([src,m])=>src.card&&m.visible).map(([,m])=>m))
  cards.forEach((m,i)=>m.renderOrder=-10-i)
  const reverse=frame()
  cards.forEach(m=>m.renderOrder=0)
  f.ui.reveal.checked=false;f.change()
  const natural=frame()
  f.hero.visible=false
  const hidden=frame()
  f.ui.reveal.checked=true;f.change()
  const hiddenOn=frame()
  f.hero.visible=true
  f.ui.reveal.checked=false;f.change()
  f.ui.mode.value='A';f.change()
  const flat=frame()
  f.ui.mode.value='B';f.ui.sun.checked=false;f.change()
  const unlit=frame()
  f.ui.contact.checked=false;f.change()
  return {order:diff(base,reverse),reveal:diff(base,natural),visible:diff(hidden,natural),visibleOn:diff(hiddenOn,base),flat:diff(natural,flat),sun:diff(natural,unlit),contact:diff(unlit,frame()),pos:f.hero.position.toArray()}
 })
 pixels.push({spot,...result})
 if(!edges)console.log(spot,result)
}
if(edges){
 assert.deepEqual(errors,[])
 fs.writeFileSync(root+'edges-r2.json',JSON.stringify(pixels,null,2))
 for(const id of new Set(corners.map(s=>s.id))){
  const group=pixels.filter(p=>p.spot.id===id)
  console.log(id,group.map(p=>[p.spot.i,p.visible,p.visibleOn]))
  assert.ok(group.some(p=>p.spot.i===1&&p.visibleOn<100&&p.visible<100))
  assert.ok(group.some(p=>p.spot.i===0&&p.visibleOn>3500))
  assert.ok(group.some(p=>p.visibleOn>250&&p.visibleOn<3950))
 }
 return
}
for(const spot of ['village','grove',{x:-49,z:-35},{x:45,z:19},{x:12,z:41}]){
 await setup(spot)
 const position=()=>page.evaluate(()=>forest.hero.position.toArray())
 const p=await position()
 await page.keyboard.down('w');await page.waitForTimeout(460);await page.keyboard.up('w')
 const q=await position()
 await page.mouse.click(745,360);await page.waitForTimeout(820)
 const t=await position()
 console.log('move',spot,p,q,t)
 assert.ok(Math.hypot(q[0]-p[0],q[2]-p[2])>.1&&Math.hypot(q[0]-t[0],q[2]-t[2])>.1)
}
const grades=process.argv.includes('grades')
const cases=grades?['A','B','C','C','B','A'].map(grade=>['hall','B',grade]):
 ['village','watch','grove'].flatMap(spot=>['A','B'].map(mode=>[spot,mode,'B']))
for(const [spot,mode,grade] of cases){
 await setup(spot,{mode,grade})
 const sample=await page.evaluate(async()=>{
  const f=forest,r=f.renderer,gl=r.getContext(),p=new Uint8Array(4)
  const sync=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
  const render=()=>f.draw(r,f.scene,f.camera,f.light,f.hero)
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const timings=[],frame=[],cpu=[]
  const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
  for(let i=0;i<5;i++)render()
  sync()
  for(let i=0;i<20;i++){
   const start=performance.now()
   render();cpu.push(performance.now()-start)
   sync();timings.push(performance.now()-start)
  }
  for(let i=0;i<15;i++)await tick()
  let prev=await tick()
  for(let i=0;i<240;i++){
   const t=await tick();frame.push(t-prev);prev=t
  }
  frame.sort((a,b)=>a-b)
  return {fps:1000/mean(frame),low:1000/mean(frame.slice(-3)),p95:frame[227],submit:mean(cpu),sync:mean(timings),
   tri:r.info.render.triangles,calls:r.info.render.calls,tex:r.info.memory.textures,heap:performance.memory.usedJSHeapSize/1048576,
   gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),position:f.hero.position.toArray()}
 })
 rows.push({spot,mode,grade,...sample})
 console.log(spot,mode,grade,sample.fps,sample.sync)
}
fs.writeFileSync(root+(grades?'grades-r2.json':'results-r2.json'),JSON.stringify({checks,pixels,rows,errors},null,2))
assert.deepEqual(errors,[])
assert.ok(pixels.every(p=>p.order<100)&&pixels.some(p=>p.spot==='dense'&&p.reveal>1000)&&pixels.some(p=>p.flat>100))
assert.ok(pixels[1].visibleOn<100&&pixels[4].visibleOn<100)

}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})




