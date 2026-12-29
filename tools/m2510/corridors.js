// Distances in metres. Sample the projected centreline and its shoulders,
// so oblique trails and turns use the same criterion at every zoom.
function corridors(){
  const samples=new Map(), occupied=new Map(), profiles={}
  const entries=buildings.map(m=>[m.x+m.door[0],m.z+m.door[1]])
  entries.push([8.6,-7.1],[14.1,8.25])
  const bin=(x,z)=>Math.floor(x/4)*1024+Math.floor(z/4)
  function add(map,x,z,p){
    const k=bin(x,z)
    if(!map.has(k))map.set(k,[])
    map.get(k).push(p)
  }
  for(const path of state.paths)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const length=Math.hypot(dx,dz),count=Math.ceil(length/.32)
    if(!count)continue
    for(let j=0;j<=count;j++){
      const u=x+j*dx/count,v=z+j*dz/count
      add(samples,u,v,[u,v,-dz/length*.37,dx/length*.37])
    }
  }
  for(const id of Object.keys(files.sun)){
    const m=files.sprites[id+'_80']
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.canvas.width=ctx.canvas.height=96
    ctx.drawImage(parts.get(id)[0].material.uniforms.rgb.value.image,0,0,96,96)
    const a=ctx.getImageData(0,0,96,96).data
    profiles[id]=(dx,dz,h)=>{
      const u=Math.floor(96*(.5+((dx-dz)/Math.SQRT2*m.height/h-m.cx)/m.width))
      const v=Math.floor(96*(.5+((dx+dz)/Math.sqrt(6)*m.height/h+m.cy-.008*m.height)/m.span))
      return u>=0&&u<96&&v>=0&&v<96&&a[(v*96+u)*4+3]>86
    }
  }
  function nearby(map,x,z,r,hit){
    for(let u=x-r;u<=x+r+4;u+=4)for(let v=z-r;v<=z+r+4;v+=4)
      if(map.get(bin(u,v))?.some(hit))return true
    return false
  }
  function available(t,x,z){
    const r=t.width/Math.SQRT2,h=t.meters
    if(Math.max(Math.abs(x),Math.abs(z))>extent-.3||Math.abs(x-29.5)<2.2+r||s8(x,z,r))return false
    if(region.data.objects.some(b=>b.kind!=='tree'&&Math.abs(x-b.x)<b.width/2+r+.25&&Math.abs(z-b.z)<b.depth/2+r+.25))return false
    if(nearby(occupied,x,z,2,q=>Math.hypot(q.x-x,q.z-z)<.72+r+q.width*.5))return false
    const lol=profiles['lol'+(h<2.8?3:h<5.9?2:t.angle>3.14?1:0)]
    const ph=profiles['ph'+Math.floor(4*t.angle/6.283)]
    // A vertical metre projects like a -1 m shift on both ground axes.
    for(const [u,v] of entries){
      if(Math.hypot(x-u,z-v)<2.25+r)return false
      if(x+z<u+v||Math.hypot(x-u,z-v)>h*1.6+4)continue
      for(let y=0;y<2.5;y+=.27)for(let side=-.6;side<=.61;side+=.2){
        const dx=u-x-y+side,dz=v-z-y-side
        if(lol(dx,dz,h)||ph(dx,dz,h))return false
      }
    }
    return !nearby(samples,x,z,1.55*h+2,([u,v,a,b])=>{
      const dx=u-x,dz=v-z
      if(Math.hypot(dx,dz)<1.56+r)return true
      if(dx+dz>0)return false
      const cover=(i,j)=>lol(i,j,h)||ph(i,j,h)
      return cover(dx,dz)||cover(dx+a,dz+b)&&cover(dx-a,dz-b)
    })
  }
  state.relocated=state.unplaced=0
  return t=>{
    for(let i=0;i<168;i++){
      const angle=t.angle+i*2.39996,r=i?1.18*Math.sqrt(i):0
      const x=t.x+r*Math.cos(angle),z=t.z+r*Math.sin(angle)
      if(!available(t,x,z))continue
      if(i)state.relocated++
      t.x=x;t.z=z
      add(occupied,x,z,t)
      return true
    }
    state.unplaced++
    return false
  }
}
