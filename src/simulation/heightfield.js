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

  function sample(x, z, slope = false) {
    x = Math.max(-extent, Math.min(extent, x));
    z = Math.max(-extent, Math.min(extent, z));
    const i = Math.min(Math.floor(x), extent - 1), j = Math.min(Math.floor(z), extent - 1);
    const k = index(i, j), u = x - i, v = z - j;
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
  return { height: (x, z) => sample(x, z), slope, maxSlope, diagonal, barriers, min: low * scale, max: high * scale };
}
