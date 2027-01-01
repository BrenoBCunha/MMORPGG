// One sample per metre. PlaneGeometry splits each cell from SW to NE.
export function heightfield(edge, extent, amplitude, elevation, diagonal = undefined) {
  const stride = extent * 2 + 1;
  const samples = new Float32Array(stride ** 2);
  const index = (x, z) => (z + extent) * stride + x + extent;
  let low = Infinity, high = -Infinity;
  for (let z = -extent; z <= extent; z++)
    for (let x = -extent; x <= extent; x++) {
      const h = elevation(x, z);
      samples[index(x, z)] = h;
      if (Math.max(Math.abs(x), Math.abs(z)) <= edge) {
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
  const scale = amplitude == null ? 1 : amplitude / (high - low || 1);
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;

  // A displaced vertex only affects its incident faces. Index these faces
  // by world metre so picking and collision sample the same plane as WebGL.
  const faces=new Map();
  const shifts=new Map();
  const slopes=new Map();
  function moveVertex(x,z,px,pz){
    shifts.set(index(x,z),[Math.fround(px),Math.fround(pz)]);
  }
  function position(x,z){
    return shifts.get(index(x,z));
  }
  function rebuild(checkFace=undefined){
    const cells=new Set();
    for(const key of shifts.keys()){
      for(const k of [key,key-1,key-stride,key-stride-1]) cells.add(k);
    }
    function face(cell,a,b,c){
      const [x,z,y]=a;
      const dx=b[0]-x,dz=b[1]-z,ex=c[0]-x,ez=c[1]-z;
      const det=dx*ez-ex*dz;
      if(det<=0) throw Error('Invalid terrain triangle');
      const gx=((b[2]-y)*ez-(c[2]-y)*dz)/det;
      const gz=((c[2]-y)*dx-(b[2]-y)*ex)/det;
      const angle=Math.atan(Math.hypot(gx,gz))*180/Math.PI;
      checkFace?.(a,b,c,angle);
      slopes.set(cell,Math.max(slopes.get(cell)??0,angle));
      const plane={angle,x,z,y,gx,gz,dx,dz,ex,ez,det};
      for(let j=Math.floor(Math.min(z,b[1],c[1]));j<Math.max(z,b[1],c[1]);j++)
        for(let i=Math.floor(Math.min(x,b[0],c[0]));i<Math.max(x,b[0],c[0]);i++){
          const k=index(i,j);
          if(!faces.has(k)) faces.set(k,[]);
          faces.get(k).push(plane);
        }
    }
    function point(k){
      const coords=shifts.get(k)??[k%stride-extent,Math.floor(k/stride)-extent];
      return [...coords,samples[k]];
    }
    for(const k of cells){
      const a=point(k),b=point(k+1),c=point(k+stride),d=point(k+stride+1);
      if(diagonal?.(k%stride-extent,Math.floor(k/stride)-extent)){
        face(k,a,b,d);
        face(k,a,d,c);
      }else{
        face(k,a,b,c);
        face(k,b,d,c);
      }
    }
  }
  function sample(x, z, slope = false) {
    x = Math.max(-extent, Math.min(extent, x));
    z = Math.max(-extent, Math.min(extent, z));
    const i = Math.min(Math.floor(x), extent - 1), j = Math.min(Math.floor(z), extent - 1);
    const k = index(i, j), u = x - i, v = z - j;
    if(faces.size){
      const local=faces.get(k);
      if(local) for(const f of local){
        const px=x-f.x,pz=z-f.z;
        const a=px*f.ez-pz*f.ex,b=pz*f.dx-px*f.dz;
        if(a< -1e-8 || b< -1e-8 || a+b>f.det+1e-8) continue;
        return slope?f.angle:f.y+px*f.gx+pz*f.gz;
      }
    }
    if(diagonal?.(i,j)){
      const a=samples[k], d=samples[k+stride+1];
      const b=u>=v ? samples[k+1] : samples[k+stride];
      const dx=u>=v ? b-a : d-b, dz=u>=v ? d-b : b-a;
      return slope ? Math.atan(Math.hypot(dx,dz))*180/Math.PI : a+dx*u+dz*v;
    }
    const flip = u + v > 1;
    const h = samples[flip ? k + stride + 1 : k];
    const dx = samples[k + 1] - h, dz = samples[k + stride] - h;
    if (slope) return Math.atan(Math.hypot(dx, dz)) * 180 / Math.PI;
    return h + dx * (flip ? 1 - v : u) + dz * (flip ? 1 - u : v);
  }
  const slope = (x, z) => sample(x, z, true);
  function maxSlope(x,z){
    // Grid addresses refer to the same two faces after lateral displacement.
    const angle=slopes.get(index(x,z));
    if(angle!==undefined) return angle;
    return diagonal?.(x,z) ? Math.max(slope(x+.75,z+.25),slope(x+.25,z+.75)) :
      Math.max(slope(x,z),slope(x+.75,z+.75));
  }
  // Conservative footprint: both triangles must pass. Merge adjacent cells per row.
  function barriers(limit, skip = (x, z) => false) {
    const blocks = [];
    for (let z = -edge; z < edge; z++) {
      let start = -edge;
      for (let x = -edge; x <= edge; x++) {
        if (x < edge && !skip(x, z) && maxSlope(x,z) > limit) continue;
        if (x > start) blocks.push({ x: (start + x) / 2, z: z + .5, width: x - start, depth: 1 });
        start = x + 1;
      }
    }
    return blocks;
  }
  return { moveVertex, position, rebuild, height: (x, z) => sample(x, z), slope, maxSlope, diagonal, barriers, min: low * scale, max: high * scale };
}
