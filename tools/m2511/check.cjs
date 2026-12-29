const {chromium}=require(process.env.PLAYWRIGHT || 'playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const root = '.pinavia.local/checks/' + (process.env.TARGET ? 'game-' : 'lab-')
fs.mkdirSync('.pinavia.local/checks',{recursive:true})
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,500))})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,500))}})
await page.goto(process.env.TARGET||require('node:url').pathToFileURL('local-assets/m2511/Pinavia-M2511-Ambientacao.html').href)
await page.waitForFunction(()=>window.forest?.stats||document.querySelector('#pinelab output')?.textContent.includes('Error'),null,{timeout:45000}).catch(async e=>{console.log(await page.evaluate(()=>[document.body.innerText.slice(0,600),document.querySelector("#pinelab")?.innerText,!!window.forest,document.hasFocus()]));throw e})
if(!process.env.TARGET)await page.keyboard.press('l')
assert.equal(await page.locator('#pinelab').isVisible(),false)
await page.keyboard.press('m')
await page.waitForSelector('dialog[open]',{timeout:3000})
await page.locator('dialog canvas').click()
assert.equal(await page.locator('dialog[open]').count(),0)
const checks=await page.evaluate(()=>{
 const f=forest,nav=f.nav
 const blocked=[],over=[],doors=[]
 const near=new Set(),conflict=[],u=f.ui
 const defaults=[u.mode.value,u.res.value,u.grid.value,u.tech.value,f.saturation.value,f.strength.value,f.reach.value,u.contact.checked,u.sun.checked,u.mix.value]
 for(const [i,t] of f.items.entries()){
  for(const o of f.region.data.objects){
   if(o.id==='prop-'+i)continue
   if(Math.abs(t.x-o.x)<(o.width+t.width)/2&&Math.abs(t.z-o.z)<(o.depth+t.depth)/2)conflict.push([i,o.id])
  }
 }
 let total=0
 for(const [k,path] of f.paths.entries()){
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)/.2)
   for(let j=0;j<=n;j++){
    const p={x:x+dx*j/n,z:z+dz*j/n}
    if(Math.max(Math.abs(p.x),Math.abs(p.z))>63.4)continue
    total++
    for(const [idx,t] of f.items.entries())if(Math.hypot(Math.max(0,Math.abs(t.x-p.x)-t.width/2),Math.max(0,Math.abs(t.z-p.z)-t.depth/2))<.8)near.add(idx)
    if(!nav.isWalkable(p)&&!blocked.some(q=>q[0]===k&&q[1]===i))blocked.push([k,i,p,f.region.data.objects.filter(o=>Math.abs(p.x-o.x)<o.width/2+.5&&Math.abs(p.z-o.z)<o.depth/2+.5).map(o=>o.id)])
    if(f.active.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<1.55+t.width/Math.SQRT2))over.push(p)
   }
  }
 }
 for(const m of f.entries){
  const p={x:m.x,z:m.z}
  doors.push([m.id,nav.isWalkable(p),nav.route({x:0,z:0},p)?.length])
 }
 return {near:[...near],conflict,defaults,decor:f.decor.length,total,blocked,over:over.length,doors,n:f.active.length,mix:f.mix,moved:f.relocated,lost:f.unplaced,stats:f.stats}
})
console.log(JSON.stringify(checks))

if(process.argv.includes('quick'))return
assert.deepEqual(checks.defaults,['B','96','80','alpha',.22,1,.95,true,true,'80'])
assert.equal(checks.n,5629)
assert.equal(checks.decor,701)
assert.equal(checks.doors.length,11)
assert.deepEqual(checks.mix,[4503,1126])
assert.deepEqual(checks.near,[])
assert.deepEqual(checks.conflict,[])
assert.equal(checks.over,0)
assert.ok(checks.doors.every(([,walk,n])=>walk&&n))
assert.ok(checks.blocked.every(([,,p])=>Math.max(Math.abs(p.x),Math.abs(p.z))>62.5))
const setup=async (spot,options={})=>{
 await page.evaluate(({spot,options})=>{
  const f=forest,u=f.ui
  for(const [k,v] of Object.entries({mode:'B',res:96,chroma:22,foundation:true,strength:100,reach:95,zoomLab:.8,grid:80,mix:80,debugZ:false,boxes:false,contact:true,sun:true,...options}))
   u[k][typeof v==='boolean'?'checked':'value']=v
  u.zoomLab.oninput();f.change()
  if(typeof spot==='string')u[spot].click()
  else f.reset(f.nav,{...spot,headingDegrees:45})
 },{spot,options})
 await page.waitForTimeout(1300)
}
const rows=[],pixels=[]
for(const spot of ['hut','hall','shop','watch','chapel','smith','home3','inn','grove','lookout']){
 await setup(spot)
 assert.ok(await page.evaluate(()=>forest.nav.isWalkable(forest.hero.position)))
 if(process.argv.includes('shots'))await page.screenshot({path:root+spot+'.png'})
}
for(const [i,res] of [64,80,96].entries()){
 const zoom=[.7,1.8,.8][i]
 await setup('hall',{res,zoomLab:zoom,mix:[0,100,80][i],grid:[0,64,96][i],debugZ:i===0,boxes:i===1,sun:i!==1,contact:i!==1})
 const data=await page.evaluate(()=>[forest.ppm,forest.camera.zoom,forest.mix,forest.facades[0].card.material.uniforms.density.value])
 console.log('switch',data)
 assert.equal(data[1],zoom)
 assert.equal(data[0],[0,64,96][i])
 if(i<2)assert.equal(data[2][i],0)
}
if(process.argv.includes('shotsOnly'))return
const woods=await page.evaluate(()=>{
 return Array.from({length:22},(_,i)=>({x:-40,z:-27-i*.55,woods:true})).filter(p=>forest.nav.isWalkable(p))
})
for(const spot of ['hut',{x:-10,z:-.95},{x:-4.7,z:-.95},{x:17.5,z:21.7},'watch','dense','hall','smith','inn','home3','chapel','shop',...woods]){
 await setup(spot)
 const result=await page.evaluate(spot=>{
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
  f.hero.visible=false
  const hidden=frame()
  f.hero.visible=true
  if(spot.woods)return {visible:diff(base,hidden),pos:f.hero.position.toArray()}
  f.ui.chroma.value=24;f.change()
  const high=frame()
  f.ui.foundation.checked=false;f.change()
  const noAO=frame()
  f.ui.sun.checked=false;f.change()
  const noSun=frame()
  f.ui.contact.checked=false;f.change()
  return {visible:diff(base,hidden),chroma:diff(base,high),ao:diff(high,noAO),sun:diff(noAO,noSun),contact:diff(noSun,frame()),pos:f.hero.position.toArray()}
 },spot)
 pixels.push({spot,...result})
 console.log(JSON.stringify(pixels.at(-1)))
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
for(const spot of ['village','watch','grove']){
 await setup(spot)
 assert.deepEqual(await page.evaluate(()=>[forest.strength.value,forest.reach.value,forest.saturation.value,forest.ppm,forest.ui.res.value,forest.ui.sun.checked,forest.ui.contact.checked]),[1,.95,.22,80,'96',true,true])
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
 rows.push({spot,...sample})
 console.log(spot,sample.fps,sample.sync)
}
fs.writeFileSync(root+'results.json',JSON.stringify({checks,pixels,rows,errors},null,2))
assert.deepEqual(errors,[])
const counts=pixels.filter(p=>p.spot.woods).map(p=>p.visible)
assert.ok(counts.some(n=>n>4500)&&counts.some(n=>n>350&&n<3600)&&counts.includes(0))
assert.ok(pixels.filter(p=>['hut','hall','watch','inn','smith','shop','chapel','home3'].includes(p.spot)).every(p=>p.ao>100&&p.chroma>100))
assert.ok(pixels[1].visible<100&&pixels[3].visible<100&&pixels[5].visible<100)
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})




