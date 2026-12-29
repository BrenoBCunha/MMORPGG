const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='local-assets/m259r/'
const old=process.argv.includes('old')
const paired=process.argv.includes('paired')
const bench=process.argv.includes('bench')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.log(e.stack?.slice(0,500));errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1200));errors.push(m.text())}})
 await page.goto(require('node:url').pathToFileURL(old?'local-assets/m259/Pinavia-M259-Vegetacao.html':root+'Pinavia-M259-Revisao.html').href)
 await page.waitForFunction(()=>window.forest?.stats,null,{timeout:60000})
 const setup=async(spot,tech='alpha',mix=80,res=2048,zoom=.8,grid=80)=>{
 await page.evaluate(({spot,tech,mix,res,zoom,grid})=>{
 const f=forest,u=f.ui
 for(const [id,value] of Object.entries({mode:tech,tech,mix,res,grid,zoomLab:zoom})){
 if(u[id])u[id].value=value
 }
 u.zoomLab.oninput()
 f.change()
 if(spot==='dense')f.reset(f.nav,{x:-16,z:-49,headingDegrees:45})
 else u[spot].click()
 },{spot,tech,mix,res,zoom,grid})
 await page.waitForTimeout(1100)
}
await page.keyboard.press('l')

const info=await page.evaluate(()=>{
 const f=forest,r=f.renderer,gl=r.getContext(),nav=f.nav
 let peak=0,dense
 for(let x=-52;x<54;x+=2)for(let z=-51;z<53;z+=2){
   const count=f.active.filter(t=>Math.hypot(t.x-x,t.z-z)<10).length
   if(count<=peak)continue
   if(Array.from({length:17},(_,i)=>nav.isWalkable({x:x-i*.18,z:z-i*.18})).every(Boolean)){
     dense=[x,z];peak=count
   }
 }
 const houses=f.region.data.objects.filter(o=>['house','tower'].includes(o.kind))
 return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
 load:f.stats.loadTime,peak,dense,buildings:houses.map(o=>{
 const p={x:o.x,z:o.z+o.depth/2+1.1}
 return [o.id,!nav.isWalkable(o),nav.isWalkable(p),nav.route(f.start,p)?.length]
 }),size:f.active.length}
})
console.log(JSON.stringify(info))
const rows=[]
const test=async (mode,spot,zoom,res=2048,mix=80)=>{
 await setup(spot,mode,mix,res,zoom)
 const result=await page.evaluate(async ()=>{
 const f=forest,r=f.renderer,gl=r.getContext(),p=new Uint8Array(4)
 const sync=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
 const render=()=>f.draw(r,f.scene,f.camera,f.light,f.hero)
 const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const updates=[],timings=[],frame=[],cpu=[]
 const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
 const round=x=>+x.toFixed(3)
 for(let i=0;i<5;i++)render()
 sync()
 for(let i=0;i<16;i++){
 const start=performance.now()
 render()
 cpu.push(performance.now()-start)
 sync();timings.push(performance.now()-start)
 }
 const s={sync:round(mean(timings)),submit:round(mean(cpu)),tri:r.info.render.triangles,calls:r.info.render.calls,trees:f.visible.length,tex:r.info.memory.textures,heap:Math.round(performance.memory.usedJSHeapSize/1048576)}
 const send=type=>window.dispatchEvent(new KeyboardEvent(type,{key:'w',code:'KeyW'}))
 // Keep sync GPU readback outside the RAF sample, including the first interval.
 for(let i=0;i<15;i++)await tick()
 const before=f.hero.position.clone()
 let prev=await tick()
 send('keydown')
 for(let i=0;i<120;i++){
 const t=await tick()
 updates.push(f.updateMillis);frame.push(t-prev);prev=t
 }
 send('keyup')
 frame.sort((a,b)=>a-b)
 return {...s,ms:round(mean(frame)),p95:round(frame[113]),fps:round(1000/mean(frame)),low:round(1000/mean(frame.slice(-2))),distance:round(f.hero.position.distanceTo(before)),updates:round(mean(updates))}
 })
 rows.push({mode,spot,zoom,res,mix,...result})
 fs.writeFileSync(root+(paired?'paired':old?'old':'results')+'.json',JSON.stringify({info,rows,errors},null,1))
 console.log(mode,spot,zoom,res,result.sync,result.fps,result.distance)
}
if(!old)fs.writeFileSync(root+'placements.json',JSON.stringify(await page.evaluate(()=>forest.plan3D)))
if(paired){
 for(const mix of [100,0,80])for(const spot of ['grove','village','dense'])await test('alpha',spot,.8,2048,mix)
 for(const mode of ['ground','alpha','tiers','ground','tiers','alpha'])await test(mode,'grove',.8)
}else if(bench){
 for(const mode of old?['lol','ph']:['alpha','tiers','ground'])for(const spot of ['grove','village','dense'])for(const z of [.8,1.4])await test(mode,spot,z)
 if(!old)for(const res of [2048,1024,512,256])await test('alpha','hall',.8,res)
}
if(!bench&&!paired&&!old){
 assert.ok(info.buildings.length===6&&info.buildings.every(([,blocked,walk,path])=>blocked&&walk&&path))
 const initial=await page.evaluate(()=>[forest.mix,forest.ppm,forest.ui.tech.value,forest.ui.res.value])
 console.log('defaults',initial)
 assert.deepEqual(initial,[[Math.round(.8*info.size),Math.round(.2*info.size)],80,'alpha','2048'])
 for(const [i,mix] of [100,0,50,80].entries()){
 const n=[256,512,1024,2048][i],grid=[64,96,0,80][i]
 await setup('hall','alpha',mix,n,.8,grid)
 const data=await page.evaluate(()=>{
 const f=forest
 f.ui.boxes.checked=!f.ui.boxes.checked;f.change()
 return [f.mix,f.ppm,[...f.palette.values()].map(m=>m.map.image.width)]
 })
 console.log(mix,data)
 assert.equal(data[0][0],Math.round(mix*info.size/100))
 assert.ok(data[2].length===10&&data[2].every(w=>w===n))
 if(grid)assert.equal(data[1],grid)
 }
 await setup('grove')
 const shadows=await page.evaluate(()=>{
 const f=forest,r=f.renderer
 function frame(tech,sun){
 f.ui.tech.value=tech;f.ui.sun.checked=sun;f.change()
 f.draw(r,f.scene,f.camera,f.light,f.hero)
 const a=new Uint8Array(1024*768*4)
 r.readRenderTargetPixels(f.rt,(f.rt.width-1024)/2,(f.rt.height-768)/2,1024,768,a)
 const proxies=[...f.buckets].filter(([s,m])=>s.proxy&&m.visible&&m.count)
 return {a,weight:f.weight.value,types:[...new Set(proxies.map(([s])=>s.solar?'alpha':'tiers'))]}
 }
 const cards=[...f.parts.values()].map(([c])=>c.material)
 cards.forEach(m=>m.visible=false)
 const base=frame('alpha',false)
 const out=['ground','tiers','alpha'].map(key=>{
 const {a,weight,types}=frame(key,true)
 let diff=0
 for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-base.a[i])>4)diff++
 return {key,diff,types,weight}
 })
 cards.forEach(m=>m.visible=true)
 return out
 })
 console.log('shadows',shadows)
 for(const s of shadows){
 assert.ok(s.diff>100)
 assert.deepEqual(s.types,s.key==='ground'?[]:[s.key])
 assert.equal(s.weight,s.key==='ground'?.83:0)
 }
 for(const m of ['dense','hut']){
 await setup(m)
 if(m==='hut')await page.evaluate(()=>forest.reset(forest.nav,{x:-11.7,z:0,headingDegrees:45}))
 await page.waitForTimeout(1100)
 const result=await page.evaluate(()=>{
 const f=forest,r=f.renderer,c=f.camera
 function sample(on,vis){
 f.ui.reveal.checked=on;f.hero.visible=vis;f.change()
 f.draw(r,f.scene,c,f.light,f.hero)
 const a=new Uint8Array(160*160*4)
 r.readRenderTargetPixels(f.rt,f.rt.width/2-80,f.rt.height/2-80,160,160,a)
 return a
 }
 function diff(a,b){
 let n=0
 for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>5)n++
 return n
 }
 const natural=diff(sample(false,false),sample(false,true))
 const revealed=diff(sample(true,false),sample(true,true))
 const cards=[...f.buckets].filter(([src,m])=>m.visible&&src.card)
 return [natural,revealed,cards.length]
 })
 console.log('reveal',m,result)
 assert.ok(result[1]>1000)
 }
 for(const mode of [80]){
 await setup('dense')
 const comparison=await page.evaluate(()=>{
 const f=forest,r=f.renderer
 const cards=[...f.buckets].filter(([src,m])=>m.visible&&src.card).map(([,m])=>m)
 function frame(){
 f.draw(r,f.scene,f.camera,f.light,f.hero)
 const a=new Uint8Array(768*512*4)
 r.readRenderTargetPixels(f.rt,(f.rt.width-768)/2,(f.rt.height-512)/2,768,512,a)
 return a
 }
 function diff(a,b){
 let n=0
 for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++
 return n
 }
 const base=frame()
 cards.forEach((m,i)=>m.renderOrder=-10-i)
 const reverse=frame()
 cards.forEach(m=>{m.material.fragmentShader=m.material.fragmentShader.replace('gl_FragDepth=z;', 'gl_FragDepth=gl_FragCoord.z;');m.material.needsUpdate=true})
 const flat=frame()
 cards.forEach(m=>{m.material.fragmentShader=m.material.fragmentShader.replace('gl_FragDepth=gl_FragCoord.z;', 'gl_FragDepth=z;');m.material.needsUpdate=true;m.renderOrder=0})
 return [diff(base,reverse),diff(reverse,flat)]
 })
 console.log(mode,'order / flat',comparison)
 assert.ok(comparison[0]<1000&&comparison[1]>100)
}
for(const z of [.7,1.8]){
 await setup('village','alpha',80,2048,z)
 assert.equal(await page.evaluate(()=>forest.camera.zoom),z)
 }
 await setup('village')
 await page.mouse.click(745,360)
 await page.waitForTimeout(900)
 assert.ok(await page.evaluate(()=>forest.hero.position.x>.55))
 console.log('pass')
}
assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
