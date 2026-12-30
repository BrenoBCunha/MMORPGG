const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const old=!!process.env.OLD
const root='local-assets/m258r/'
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:+process.env.DPR||1})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,430))})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,600))})
await page.goto(pathToFileURL(old?'local-assets/m258/Bosque.html':root+'Pinavia-Bosque-M258-Revisao.html').href)
await page.waitForFunction(()=>window.forest?.stats,null,{timeout:40000})
const settle=ms=>page.waitForTimeout(ms)
const config=async fields=>{await page.evaluate(fields=>{
 for(const [id,value] of Object.entries(fields)){
 const el=forest.ui[id]
 if(typeof value==='boolean')el.checked=value
 else el.value=value
 }
 forest.change()
},fields);await settle(350)}
if(old){
 await page.click('#grove');await config({mode:'full'});await settle(1700)
 for(const grid of [80,0]){
 await config({grid})
 console.log(await page.evaluate(()=>{
 const f=forest,c=f.camera,v=c.position.clone(),hits=[]
 for(const [src,m] of f.buckets)if(m.visible){
 const mat=m.matrix.clone()
 for(let i=0;i<m.count;i++){
 m.getMatrixAt(i,mat)
 const p=m.geometry.attributes.position
 for(let k=0;k<p.count;k++){
 v.fromBufferAttribute(p,k).applyMatrix4(mat).project(c)
 if(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z< -1)hits.push(v.z)
 }
 }
 }
 return [f.ppm,c.near,c.far,hits.length,Math.min(...hits),f.lods]
 }))
 }
 return
}
const summary=await page.evaluate(()=>{
 const f=forest,r=f.renderer,gl=r.getContext(),objects=f.region.data.objects
 const homes=objects.filter(t=>t.kind==='house')
 const maps=new Set()
 for(const obj of [...f.homes,...[...f.parts.values()].flat()]){
 for(const t of Object.values(obj.material))if(t?.isTexture)maps.add(t)
 }
 return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
 load:f.stats.loadTime,trees:f.all.length,inside:f.mapTrees().length,stats:f.stats,
 mapsMiB:[...maps].reduce((a,t)=>a+t.image.width*t.image.height*4*4/3,0)/1048576,
 models:f.models.map(m=>[m.height,m.rx,m.rz,m.sink].map(n=>+n.toFixed(3))),
 homes:homes.map(h=>{
 const conflicts=objects.filter(o=>o!==h&&Math.abs(h.x-o.x)<(h.width+o.width)/2&&Math.abs(h.z-o.z)<(h.depth+o.depth)/2)
 const dest={x:h.x,z:h.z+h.depth/2+1.1}
 return [h.id,conflicts.map(o=>o.id),!f.nav.isWalkable(h),f.nav.isWalkable(dest),f.nav.route(f.start,dest)?.length]
 }),spawns:f.region.data.spawns.map(t=>[t.id,f.nav.isWalkable(t)])}
})
console.log(JSON.stringify(summary))
assert.equal(summary.homes.length,5)
assert.ok(summary.homes.every(([,collides,blocked,front,path])=>!collides.length&&blocked&&front&&path))
assert.ok(summary.spawns.every(([,ok])=>ok))
await page.keyboard.press('l')
const jump=async(x,z)=>{await page.evaluate(([x,z])=>{
 const f=forest
 if(!f.nav.isWalkable({x,z}))throw Error('blocked '+x+' '+z)
 f.reset(f.nav,{x,z,headingDegrees:45})
},[x,z]);await settle(1400)}
if(process.env.BENCH){
 const results=[]
 for(const height of [720,1080]){
 await page.setViewportSize({width:height*16/9,height})
 for(const mode of ['full','lod'])for(const grid of [80,0]){
 await config({mode,grid})
 for(const moving of [false,true]){
 await jump(-40,-27)
 const row=await page.evaluate(async moving=>{
 const f=forest,r=f.renderer
 const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 if(moving)document.querySelector('.compass').blur()
 for(let i=0;i<15;i++)await tick()
 const send=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'w'}))
 if(moving)send('keydown')
 let start=f.hero.position.clone(),prev=await tick(),times=[],calls=0,tri=0,trees=0
 for(let i=0;i<180;i++){
 const t=await tick()
 times.push(t-prev);prev=t
 calls+=r.info.render.calls;tri+=r.info.render.triangles;trees+=f.visible.length
 }
 if(moving)send('keyup')
 const mean=a=>a.reduce((x,y)=>x+y)/a.length
 times.sort((a,b)=>a-b)
 const avg=mean(times)
 return {fps:+(1000/avg).toFixed(1),low:+(1000/mean(times.slice(-2))).toFixed(1),avg:+avg.toFixed(2),p95:+times[170].toFixed(2),tri:Math.round(tri/180),calls:Math.round(calls/180),trees:Math.round(trees/180),tex:r.info.memory.textures,heap:Math.round(performance.memory.usedJSHeapSize/1048576),distance:+start.distanceTo(f.hero.position).toFixed(2)}
 },moving)
 results.push({height,mode,grid,moving,...row})
 console.log(JSON.stringify(results.at(-1)))
 fs.writeFileSync(root+'results.json',JSON.stringify({summary,results,errors},null,2))
 }
 }
 }
 assert.ok(results.every(t=>!t.moving||t.distance>0))
 assert.deepEqual(errors,[])
 return
}
const verify=async()=>page.evaluate(()=>{
 const f=forest,c=f.view
 const roots=[]
 for(const [id,p] of f.parts){
 const g=p.find(o=>o.material.name.startsWith('Bark'))?.geometry
 if(g)roots.push([id,g.boundingBox.min.y,g.boundingBox.max.y])
 }
 const v=c.position.clone(),mat=c.matrix.clone()
 let clipped=0
 for(const h of [...f.homes,...f.buckets.values()])if(h.visible){
 const p=h.geometry.attributes.position
 for(let i=0;i<(h.count??1);i++){
 if(h.isInstancedMesh)h.getMatrixAt(i,mat)
 else mat.copy(h.matrixWorld)
 for(let k=0;k<p.count;k++){
 v.fromBufferAttribute(p,k).applyMatrix4(mat).project(c)
 if(Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)>1)clipped++
 }
 }
 }
 return {clipped,ppm:f.ppm,zoom:c===f.camera?c.zoom:f.camera.zoom,roots:roots.filter(([,a,b])=>a>=0||b<=0),visible:f.visible.length}
})
for(const [grid,zoom] of [[64,.7],[96,1.8],[0,.7],[80,.8]]){
 await config({grid,mode:grid===64?'lod':'full',sun:grid!==64,contact:grid!==64,boxes:grid===96,cut:grid===64?.29:.38,ao:grid!==64})
 await page.evaluate(z=>{forest.ui.zoomLab.value=z;forest.ui.zoomLab.oninput()},zoom)
 await jump(-40,-27)
 const check=await verify()
 console.log(check)
 assert.equal(check.clipped,0);assert.equal(check.ppm,grid);assert.equal(check.zoom,zoom);assert.deepEqual(check.roots,[])
}
for(const z of [1.8,.7,.8]){
 await page.evaluate(z=>{forest.ui.zoomLab.value=z;forest.ui.zoomLab.oninput()},z)
 await settle(300)
 const visible=await page.evaluate(()=>forest.visible.length)
 console.log("zoom",z,visible)
 assert.ok(z===1.8?visible<100:visible>150)
}
const reveal=async()=>page.evaluate(()=>{
 const f=forest,r=f.renderer
 const frame=(on,show)=>{
 f.ui.reveal.checked=on;f.change();f.hero.visible=show
 f.draw(r,f.scene,f.camera,f.light,f.hero)
 const a=new Uint8Array(160*160*4)
 r.readRenderTargetPixels(f.rt,f.rt.width/2-80,f.rt.height/2-80,160,160,a)
 return a
 }
 const diff=(a,b)=>{
 let d=0
 for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>4)d++
 return d
 }
 const natural=diff(frame(false,false),frame(false,true))
 const revealed=diff(frame(true,false),frame(true,true))
 return [natural,revealed]
})
for(const [x,z] of [[11.4,8.8],[11,2],[10,2],[16,2],[16.25,2],[16.5,2],[17,2]]){
 await jump(x,z)
 const result=await reveal()
 console.log('avatar',x,z,result)
 if(x===11)assert.ok(result[1]>result[0])
 if(x===11.4)assert.equal(result[0],result[1])
}
await jump(.4,.3)
const pos=()=>page.evaluate(()=>forest.hero.position.toArray())
await page.mouse.click(745,360);await settle(1050)
console.log('click',await pos())
assert.ok((await pos())[0]>.6)
await config({mode:'lod'})
await jump(-40,-27)
for(const key of ['w','a','s','d']){
 const before=await pos()
 await page.keyboard.down(key);await settle(650);await page.keyboard.up(key);await settle(200)
 const after=await pos()
 console.log(key,before,after)
 assert.notDeepEqual(before,after)
}
if(!process.env.DPR){
 await jump(-40,-27)
 for(const [x,z] of [[-55,-42],[-40,-27],[-55,-42],[-40,-27]]){
 await page.keyboard.press('m');await settle(300)
 const rect=await page.locator('dialog canvas').boundingBox()

 await page.mouse.click(rect.x+rect.width*(.5+(x-z)*Math.SQRT1_2*4.74/900),rect.y+rect.height*(.5+(x+z)*Math.SQRT1_2*4.74/900))
 await settle(7500)
 const end=await pos()
 console.log('forest',end,await page.evaluate(()=>forest.transitions))
 assert.ok(Math.hypot(end[0]-x,end[2]-z)<1)
 }
}
assert.deepEqual(errors,[])
console.log('OK')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


