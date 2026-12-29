const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='local-assets/m259/'
const arch=process.argv.includes('b')
const bench=process.argv.includes('bench')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.log(e.stack?.slice(0,500));errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1200));errors.push(m.text())}})
 await page.goto(require('node:url').pathToFileURL(root+'Pinavia-M259-'+(arch?'Arquitetura':'Vegetacao')+'.html').href)
 await page.waitForFunction(()=>window.forest?.stats,null,{timeout:60000})
 const setup=async (mode,spot,z=.8,source=80,sun=true,proxy=true)=>{
 await page.evaluate(({mode,spot,z,source,sun,proxy})=>{
 const f=forest,u=f.ui
 for(const [id,v] of Object.entries({mode,source,sun,proxy,res:mode})){
 if(!u[id])continue
 if(typeof v==='boolean')u[id].checked=v
 else if(id!=='mode'||!u.res)u[id].value=v
 }
 u.zoomLab.value=z;u.zoomLab.oninput()
 f.change()
 if(typeof spot==='string')u[spot].click()
 else f.reset(f.nav,{x:spot[0],z:spot[1],headingDegrees:45})
 },{mode,spot,z,source,sun,proxy})
 await page.waitForTimeout(850)
 }
 const modes=arch?['64','128','256']:['full','lod','lol','ph','gravy','crow','zen']
 console.log(await page.evaluate(()=>[forest.stats,forest.all.length,forest.homes.length]))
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
const test=async (mode,spot,zoom,source=80,sun=true,proxy=true,diag='')=>{
 await setup(mode,spot==='dense'?info.dense:spot,zoom,source,sun,proxy)
 const result=await page.evaluate(async diag=>{
 const f=forest,r=f.renderer,gl=r.getContext(),p=new Uint8Array(4)
 const sync=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
 const render=()=>f.draw(r,f.scene,f.camera,f.light,f.hero)
 const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const updates=[],timings=[],frame=[],cpu=[]
 const hidden=[]
 if(diag==='noFoliage')for(const [src,m] of f.buckets)if(m.visible&&(/Brunch|Leaf|Leaves/.test(m.material.name)||src.card)){
   hidden.push(m.material);m.material.visible=false
 }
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
 hidden.forEach(m=>m.visible=true)
 if(diag)return s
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
 },diag)
 rows.push({mode,spot,zoom,source,sun,proxy,diag,...result})
 fs.writeFileSync(root+(arch?'architecture':'vegetation-warm')+'.json',JSON.stringify({info,rows,errors},null,1))
 console.log(mode,spot,zoom,source,diag,result.sync,result.fps,result.distance)
}
if(bench){
 const spots=arch?['hut','hall','shop','market','watch','house']:['grove','village','dense']
 for(const mode of modes)for(const spot of spots){
 for(const z of arch?[.8]:[.8,1.4])await test(mode,spot,z)
 }
 if(!arch)for(const mode of modes){
 await test(mode,'dense',.8,80,false,true,'noShadows')
 if(['lol','ph'].includes(mode)){
 await test(mode,'dense',.8,64)
 await test(mode,'dense',.8,80,true,false,'noProxy')
 }
 if(mode!=='crow')await test(mode,'dense',.8,80,false,true,'noFoliage')
 }
}
if(arch&&process.argv.includes('paired')){
 const probes=[]
 for(const spot of ['hut','hall','shop','market','watch']){
 await setup('128',spot)
 const costs=await page.evaluate(()=>{
 const f=forest,r=f.renderer,gl=r.getContext(),p=new Uint8Array(4),result={64:[],128:[],256:[]}
 const draw=()=>{f.draw(r,f.scene,f.camera,f.light,f.hero);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)}
 for(let i=0;i<8;i++)for(let j=0;j<3;j++){
 const mode=[64,128,256][(i+j)%3]
 f.ui.res.value=mode;f.change();draw()
 const t=performance.now()
 for(let n=0;n<4;n++)draw()
 if(i>0)result[mode].push((performance.now()-t)/4)
 }
 return result
 })
 probes.push({spot,costs})
 console.log(spot,Object.values(costs).map(v=>v.sort((a,b)=>a-b)[3].toFixed(2)))
 }
 fs.writeFileSync(root+'paired.json',JSON.stringify(probes))
}
if(!bench&&!process.argv.includes('paired')){
 assert.equal(info.buildings.length,6)
 assert.ok(info.buildings.every(([,blocked,walk,path])=>blocked&&walk&&path))
 for(const m of modes){
 await setup(m,arch?'hall':'grove')
 const test=await page.evaluate(arch=>{
 const f=forest
 if(arch)return [...f.palette.values()].map(m=>m.map.image.width)
 const data=()=>f.all.reduce((s,t)=>s+t.x+t.z+t.meters,0)
 return [data(),f.visible.length,f.lods.reduce((s,n)=>s+n,0)]
 },arch)
 console.log(m,test)
 if(arch)assert.ok(test.length===6&&test.every(n=>n===+m))
 else assert.ok(test[1]>0)
 }
 for(const m of arch?['128']:['lol','ph']){
 for(const d of arch?[80]:[64,80]){
 await setup(m,arch?[11,2]:info.dense,.8,d)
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
 console.log(m,d,result)
 assert.ok(result[1]>1000&&(arch||result[2]>0))
 }
 }
 if(!arch)for(const mode of ['lol','ph']){
 await setup(mode,info.dense)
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
 await setup(arch?'128':'lol','village',z)
 assert.equal(await page.evaluate(()=>forest.camera.zoom),z)
 }
 await setup(arch?'128':'ph','village')
 await page.mouse.click(745,360)
 await page.waitForTimeout(900)
 assert.ok(await page.evaluate(()=>forest.hero.position.x>.55))
 console.log('pass')
}
assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
