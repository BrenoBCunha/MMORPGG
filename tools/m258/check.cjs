const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:+process.env.DPR||1})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e);console.log('ERROR',e.message,e.stack?.slice(0,210))})
 page.on('console',m=>{
   if(m.type()==='error')errors.push(m.text())
   if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,600))
 })
 await page.goto(pathToFileURL('local-assets/m258/Bosque.html').href)
 await page.waitForFunction(()=>window.forest?.stats,null,{timeout:25000})
 const inventory=JSON.parse(fs.readFileSync('local-assets/m258/inventory.json','utf8'))
 const summary=await page.evaluate(inventory=>{
   const f=forest,r=f.renderer,gl=r.getContext(),objects=f.region.data.objects
   const homes=objects.filter(t=>t.kind==='house')
   for(const [name,list] of Object.entries(inventory))for(const l of list){
     const parts=f.parts.get(name+'/'+l.lod)
     if(parts.reduce((s,p)=>s+p.geometry.index.count/3,0)!==l.triangles)throw Error('geometry '+name)
     for(const p of parts){
       const a=p.geometry.attributes,m=p.material
       if(!a.uv||!a.color||!a.normal||m.map.colorSpace!=='srgb'||m.normalMap.colorSpace!==''||
          (l.lod!==3&&(!m.aoMap||!m.roughnessMap||m.aoMap.colorSpace!=='')))throw Error('PBR '+p.name)
     }
   }
   return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
     load:f.stats.loadTime,trees:f.all.length,inside:f.mapTrees().length,
     homes:homes.map(h=>{
       const conflicts=objects.filter(o=>o!==h&&Math.abs(h.x-o.x)<(h.width+o.width)/2&&Math.abs(h.z-o.z)<(h.depth+o.depth)/2)
       const dest={x:h.x,z:h.z+h.depth/2+1.1}
       return [h.id,conflicts.map(o=>o.id),!f.nav.isWalkable(h),f.nav.isWalkable(dest),f.nav.route(f.start,dest)?.length]
     }),house:f.house.material.aoMap.image.width,
     spawns:f.region.data.spawns.map(t=>[t.id,f.nav.isWalkable(t)])}
 },inventory)
 console.log(JSON.stringify(summary))
 assert.equal(summary.homes.length,4)
 assert.ok(summary.homes.every(([,collides,blocked,front,path])=>!collides.length&&blocked&&front&&path))
 assert.ok(summary.spawns.every(([,walkable])=>walkable))
 const settle=ms=>page.waitForTimeout(ms)
 async function config(fields){
   await page.evaluate(fields=>{
     for(const [id,value] of Object.entries(fields)){
       const el=forest.ui[id]
       if(typeof value==='boolean')el.checked=value
       else el.value=value
     }
     forest.change()
   },fields)
   await settle(300)
 }
 await page.click('#grove')
 await settle(1150)
 if(process.env.PREVIEW)await page.screenshot({path:'local-assets/m258/preview.jpg'})
 await page.keyboard.press('l')
 assert.ok(await page.isHidden('#pinelab'))
 await page.keyboard.down('w')
 await settle(750)
 await page.keyboard.up('w')
 await settle(200)
 const movement=await page.evaluate(()=>[forest.hero.position.z,forest.transitions])
 console.log('move',movement)
 assert.ok(movement[0]<-27&&movement[1]>0)
 await page.keyboard.press('l')
 await page.selectOption('#count','1')
 await settle(500)
 assert.ok(await page.evaluate(()=>forest.active.length===1&&!forest.nav.isWalkable(forest.active[0])))
 for(const [level,variant,grid,filter] of [[0,'A',0,'nearest'],[1,'B',48,'.25'],[2,'C',64,'.55'],[3,'B',80,'.38']]){
   await config({level,variant,grid,filter:filter==='nearest'?filter:'0'+filter})
   const test=await page.evaluate(()=>{
     const f=forest,m=[...f.buckets.values()].find(o=>o.visible).material
     return [f.lods,f.ppm,!!m.aoMap,m.type,!!m.vertexColors]
   })
   console.log('settings',...test)
   assert.equal(test[0][level],1)
   assert.equal(test[1],grid)
   assert.equal(test[4],variant==='C')
   assert.equal(test[2],variant!=='A'&&level!==3)
 }
 await config({variant:'B',level:-1,boxes:true,ao:false,kind:'Pine_large_1'})
 assert.ok(await page.evaluate(()=>forest.active[0].meters>=15&&[...forest.buckets.values()].every(o=>!o.visible||!o.material.aoMap)))
 await page.mouse.move(500,330)
 await page.mouse.wheel(0,-120)
 await settle(350)
 assert.ok(await page.evaluate(()=>forest.camera.zoom>.8))
 await page.mouse.wheel(0,120)
 await config({count:0,kind:'',boxes:false,ao:true})
 await settle(700)
 const coverage=await page.evaluate(()=>{
   const f=forest,r=f.renderer,c=f.camera
   const frame=()=>{
     f.draw(r,f.scene,c,f.light,f.hero)
     const rt=f.rt,p=new Uint8Array(rt.width*rt.height*4)
     r.readRenderTargetPixels(rt,0,0,rt.width,rt.height,p)
     return p
   }
   const before=frame()
   c.position.x+=.001
   c.position.z+=.001
   const after=frame()
   c.position.x-=.001
   c.position.z-=.001
   let occupied=0,delta=0
   for(let i=3;i<before.length;i+=4){
     if(before[i])occupied++
     if(before[i]!==after[i])delta++
   }
   function visible(reveal,show){
     f.ui.reveal.checked=reveal
     f.change()
     f.hero.visible=show
     f.draw(r,f.scene,c,f.light,f.hero)
     const gl=r.getContext(),p=new Uint8Array(160*160*4)
     gl.readPixels(gl.drawingBufferWidth/2-80,gl.drawingBufferHeight/2-80,160,160,gl.RGBA,gl.UNSIGNED_BYTE,p)
     return p
   }
   function diff(a,b){
     let n=0
     for(let i=0;i<a.length;i+=4)if(a[i]!==b[i])n++
     return n
   }
   const natural=diff(visible(false,false),visible(false,true))
   const revealed=diff(visible(true,false),visible(true,true))
   return {occupied,delta,natural,revealed}
 })
 console.log('coverage',coverage)
 assert.ok(coverage.occupied>1000&&coverage.delta/coverage.occupied<.01&&coverage.revealed>0)
 assert.equal(errors.length,0)
 if(process.env.SYNC){
   await page.setViewportSize({width:1920,height:1080})
   await settle(600)
   const sync=await page.evaluate(()=>{
     const f=forest,r=f.renderer,gl=r.getContext(),pixel=new Uint8Array(4),rows=[]
     for(const mode of ['full','lod']){
       for(const [leaf,shadows] of [[true,true],[true,false],[false,false],[false,true],[true,true]]){
         f.ui.mode.value=mode
         f.ui.sun.checked=shadows
         f.change()
         if(!leaf)for(const [src,obj] of f.buckets)if(src.userData.part==='leaf')obj.visible=false
         const times=[]
         for(let k=0;k<40;k++){
           const start=performance.now()
           f.draw(r,f.scene,f.camera,f.light,f.hero)
           gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
           if(k>=10)times.push(performance.now()-start)
         }
         const mean=times.reduce((a,b)=>a+b)/times.length
         rows.push({mode,leaf,shadows,mean:+mean.toFixed(2),median:+times.sort((a,b)=>a-b)[15].toFixed(2),calls:r.info.render.calls,tri:r.info.render.triangles})
       }
     }
     return rows
   })
   console.log(JSON.stringify(sync))
   fs.writeFileSync('local-assets/m258/sync.json',JSON.stringify(sync,null,2))
   assert.equal(errors.length,0)
 }
 if(process.env.SHORT)return
 const results=[]
 async function measure(height,fields){
   await config(fields)
   await settle(550)
   const metrics=await page.evaluate(async()=>{
     const f=forest,times=[]
     let last=performance.now()
     for(let i=0;i<121;i++){
       await new Promise(requestAnimationFrame)
       const now=performance.now()
       if(i)times.push(now-last)
       last=now
     }
     const avg=times.reduce((x,y)=>x+y)/times.length
     const info=f.renderer.info
     return [Math.round(1000/avg),+avg.toFixed(2),+times.sort((a,b)=>a-b)[113].toFixed(2),info.render.triangles,info.render.calls,info.memory.textures,f.camera.zoom,...f.lods]
   })
   console.log(height,JSON.stringify(fields),metrics.join(' '))
   results.push({height,fields,metrics})
   fs.writeFileSync('local-assets/m258/results.json',JSON.stringify({summary,coverage,results},null,2))
 }
 for(const height of [720,1080]){
   await page.setViewportSize({width:height*16/9,height})
   for(const count of [1,25,100,300,0])for(const mode of ['sprite','full','lod'])await measure(height,{count,mode})
 }
 for(const fields of [{sun:false},{sun:true,grid:0},{grid:80,filter:'0.55'},{filter:'nearest'},{filter:'0.38',variant:'A'},{variant:'C'}])await measure(1080,fields)
 assert.equal(errors.length,0)
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

