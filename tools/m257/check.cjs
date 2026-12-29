const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({deviceScaleFactor:Number(process.env.DPR||1),viewport:{width:1280,height:720}})
 let errors=0;page.on('pageerror',()=>errors++);page.on('console',m=>{if(m.type()==='error')errors++})
 page.on('pageerror',e=>console.log('ERROR',e.message,e.stack?.slice(0,200)))
 page.on('console',msg=>{if(msg.type()!=="debug")console.log(msg.text().slice(0,600))})
 await page.goto(pathToFileURL('local-assets/m257/Timberstone.html').href)
 await page.waitForFunction(()=>window.timber?.stats,{},{timeout:15000})
 await page.waitForTimeout(1200)
 console.log(await page.evaluate(()=>{
   const t=timber,gl=t.renderer.getContext(),a=t.materials.A
   return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),t.stats,t.list,t.ppm,t.hero.position,a.map.colorSpace,a.normalMap.colorSpace,t.materials.C.map.colorSpace,t.homes[0].geometry.index.count]
 }))

 assert.ok(await page.evaluate(()=>{
   const {A,C}=timber.materials
   return A.map.colorSpace==='srgb'&&A.normalMap.colorSpace===''&&A.roughnessMap.colorSpace===''&&
     C.map.colorSpace==='srgb'&&C.aoMap.colorSpace===''&&C.map.channel===1&&
     timber.homes[0].geometry===timber.homes[1].geometry
 }))
 const change=async fields=>{
   await page.evaluate(async fields=>{
     for(const [key,val] of Object.entries(fields)){
       const el=timber.ui[key]
       if(typeof val==='boolean')el.checked=val
       else el.value=val
     }
     await timber.change()
   },fields)
   await page.waitForTimeout(400)
 }
 await page.keyboard.down('w')
 await page.waitForTimeout(300)
 await page.keyboard.up('w')
 assert.ok(await page.evaluate(()=>timber.hero.position.z<8.5))
 await page.click('#homeLab')
 await page.keyboard.press('l')
 assert.ok(await page.isHidden('#timber'))
 await page.keyboard.press('l')
 await page.selectOption('#variant','A')
 await page.waitForFunction(()=>timber.homes[0].material===timber.materials.A)
 await change({variant:'C',pair:1})
 if(process.env.PREVIEW)await page.screenshot({path:'local-assets/m257/verify.jpg'})
 await change({pair:0,sun:false})
 const result=await page.evaluate(()=>{
   const t=timber,{renderer:r,scene,camera,hero,light}=t
   const gl=r.getContext()
   const center=t.list[0]
   function pixels(show,house=true){
     hero.visible=show
     t.homes[0].visible=house
     t.draw(r,scene,camera,light,hero)
     const p=new Uint8Array(1280*720*4)
     gl.readPixels((gl.drawingBufferWidth-1280)/2,(gl.drawingBufferHeight-720)/2,1280,720,gl.RGBA,gl.UNSIGNED_BYTE,p)
     return p
   }
   function diff(a,b){
     let n=0
     for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++
     return n
   }
   const counts=[]; console.log(camera.position.toArray().join(),hero.position.toArray().join(),gl.drawingBufferWidth,gl.drawingBufferHeight)
   for(const [dx,dz] of [[2,3],[-3,-3],[-2.2,3.5],...Array.from({length:15},(_,i)=>[.3+i*.14,-2.35])]){
     const x=center.x+dx,z=center.z+dz
     if(!t.nav.isWalkable({x,z}))continue
     hero.position.set(x,0,z)
     const occluded=diff(pixels(false),pixels(true))
     const total=diff(pixels(false,false),pixels(true,false))
     counts.push([occluded,total])
   }
   t.homes[0].visible=true
   hero.visible=true
   const route=t.nav.route(t.start,{x:center.x-3,z:center.z-3})
   const first=pixels(true)
   light.castShadow=true
   const shadows=diff(first,pixels(true))
   return {counts,blocked:!t.nav.isWalkable(center),route:route?.length,shadows}
 })
 console.log(result)
 assert.ok(result.blocked&&result.route&&result.shadows>0)
 assert.ok(result.counts.some(([n,m])=>!n&&m>0)&&result.counts.some(([n,m])=>n>0&&n<m))
 for(const grid of [0,48,64,80]){
   await change({grid,sun:true,ao:true})
   const check=await page.evaluate(()=>{
     const t=timber
     if(!+t.ui.grid.value)return true
     const rect=t.rt
     const buf=new Uint8Array(rect.width*rect.height*4)
     t.renderer.readRenderTargetPixels(rect,0,0,rect.width,rect.height,buf)
     let lo=rect.width,hi=0
     for(let i=3;i<buf.length;i+=4)if(buf[i]){
        const x=(i>>2)%rect.width
        lo=Math.min(x,lo);hi=Math.max(x,hi)
     }
     const p=t.homes[0].geometry.attributes.position
     const v=t.hero.position.clone()
     let min=Infinity,max=-Infinity
     for(let i=0;i<p.count;i++){
       v.fromBufferAttribute(p,i).applyMatrix4(t.homes[0].matrixWorld).applyMatrix4(t.camera.matrixWorldInverse)
       min=Math.min(min,v.x);max=Math.max(max,v.x)
     }
     return [hi-lo+1,(max-min)*Number(t.ui.grid.value)]
   })
   console.log('grid',grid,check)
   assert.ok(!grid||Math.abs(check[0]-check[1])<3)
 }
 await change({scale:2,boxes:true,ao:false,pair:2})
 assert.ok(await page.evaluate(()=>timber.homes[1].visible&&!timber.materials.C.aoMap&&timber.list.every(x=>!timber.nav.isWalkable(x))))
 await page.mouse.move(460,330)
 await page.mouse.wheel(0,-100)
 await page.waitForTimeout(300)
 assert.ok(await page.evaluate(()=>timber.camera.zoom>.7))
 await page.mouse.wheel(0,100)
 const stable=await page.evaluate(()=>{
   const t=timber,c=t.camera,r=t.renderer
   const capture=()=>{
     t.draw(r,t.scene,c,t.light,t.hero)
     const a=new Uint8Array(t.rt.width*t.rt.height*4)
     r.readRenderTargetPixels(t.rt,0,0,t.rt.width,t.rt.height,a)
     return a
   }
   const before=capture()
   c.position.x+=.173
   c.zoom=1.8
   c.updateProjectionMatrix()
   const after=capture()
   let changes=0,total=0
   for(let i=3;i<before.length;i+=4){
     if(before[i])total++
     if(before[i]!==after[i])changes++
   }
   c.position.x-=.173
   c.zoom=.7
   c.updateProjectionMatrix()
   return {changes,total}
 })
 console.log('stability',stable)
 assert.ok(stable.total>0&&stable.changes/stable.total<.001)
 await change({scale:1,pair:0,grid:64,variant:'C',boxes:false,ao:true})
 await page.click('#homeLab')
 await page.waitForTimeout(600)
 const dest=await page.evaluate(()=>{
   const t=timber,p=t.hero.position.clone().set(10.6,0,2.3).project(t.camera)
   const box=t.renderer.domElement.getBoundingClientRect()
   return [box.x+(p.x+1)*box.width/2,box.y+(1-p.y)*box.height/2]
 })
 await page.mouse.click(...dest)
 await page.waitForFunction(()=>Math.hypot(timber.hero.position.x-10.6,timber.hero.position.z-2.3)<.15,null,{timeout:6000})
 console.log('click route OK')
 if(process.env.PREVIEW){
   const front=await page.evaluate(()=>{
     const t=timber,r=t.renderer,c=t.camera.clone(),m=t.homes[0]
     c.position.set(13.6,4.5,30)
     c.lookAt(13.6,4.5,5.3)
     c.layers.set(1)
     c.zoom=1
     c.left=-5;c.right=5;c.top=5;c.bottom=-5
     c.updateProjectionMatrix()
     m.scale.setScalar(1)
     r.setSize(800,800,false)
     r.render(t.scene,c)
     const data=r.domElement.toDataURL('image/jpeg',.92)
     m.scale.setScalar(5.81/9)
     r.setSize(2844,1600,false)
     return data
   })
   require('node:fs').writeFileSync('local-assets/m257/front.jpg',Buffer.from(front.split(',')[1],'base64'))
 }
 await page.click('#homeLab')
 await page.waitForTimeout(900)
 assert.equal(errors,0)
 const over=await page.evaluate(()=>{
   const t=timber,{camera,scene,renderer:r,homes,hero,light}=t
   const gl=r.getContext(),mesh=homes[0],old=mesh.position.clone()
   const candidates=scene.children.filter(obj=>obj.geometry?.attributes.solid)
   const hidden=scene.children.filter(o=>o.visible&&!o.isLight&&o!==mesh)
   hidden.forEach(o=>o.visible=false)
   const tree=candidates.find(o=>{
     const {position:p,solid}=o.geometry.attributes
     return p.count>=8&&solid.getX(0)&&p.getY(0)>2&&p.getY(0)===p.getY(1)&&p.getY(2)<p.getY(0)&&p.getY(2)===p.getY(3)&&p.getY(6)<.2
   })
   if(!tree)throw Error('No tree')
   const geom=tree.geometry,p=geom.attributes.position
   geom.setDrawRange(0,18)
   const pos=tree.position.clone()
   const draw=(visible,delta)=>{
     tree.visible=visible
     tree.position.set(old.x-(p.getX(0)+p.getX(1))/2+delta,0,old.z-(p.getZ(0)+p.getZ(1))/2+delta)
     t.draw(r,scene,camera,light,hero)
     const buf=new Uint8Array(1280*720*4)
     gl.readPixels((gl.drawingBufferWidth-1280)/2,(gl.drawingBufferHeight-720)/2,1280,720,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     return buf
   }
   const baseline=draw(false,0)
   function visible(delta){
     const b=draw(true,delta)
     let count=0
     for(let i=0;i<b.length;i+=4)if(b[i]!==baseline[i])count++
     return count
   }
   const near=visible(2.4),far=visible(-2.4)
   tree.position.copy(pos)
   geom.setDrawRange(0,Infinity)
   hidden.forEach(o=>o.visible=true)
   return {near,far,dpr:devicePixelRatio}
 })
 console.log('tree',over)
 assert.ok(over.near>over.far)
 if(process.env.SHORT)return; for(const height of [720,1080]){
   await page.setViewportSize({width:height*16/9,height})
   for(const [variant,res,pair] of [['S',2048,0],['A',2048,0],['B',2048,0],['B',4096,0],['C',2048,0],['C',4096,0],['C',4096,2]]){
     await change({variant,res,pair,scale:1,grid:64,boxes:false,ao:true})
     await page.waitForTimeout(600)
     const metrics=await page.evaluate(async()=>{
       const t=timber,times=[]
       let last=performance.now()
       for(let i=0;i<121;i++){
         await new Promise(requestAnimationFrame)
         const now=performance.now()
         if(i)times.push(now-last)
         last=now
       }
       const m=times.reduce((x,y)=>x+y)/times.length
       const info=t.renderer.info
       return [Math.round(1000/m),m.toFixed(2),times.sort((a,b)=>a-b)[113].toFixed(2),info.render.triangles,info.render.calls,info.memory.textures,t.camera.zoom,t.homes[0].material.type,t.homes[0].material.aoMap?.image.width]
     })
     console.log(height,variant,res,pair,metrics.join(' '))
     if(variant==='B'||variant==='C')assert.equal(metrics.at(-1),res)
   }
 }
 assert.equal(errors,0)
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})



