// A malha, as barreiras e o apoio usam os mesmos limites em metros.
const grade = Math.tan(40 * Math.PI / 180);
const epsilon = 1e-7;
export const runLength = rise => Math.abs(rise) / grade;

// Retângulos na grade de 4 m. Sobreposições escolhem o nível mais alto.
// A depressão é o nível de fundo, fora das duas faixas de cota zero.
const shelves = [
  [-112, 112, -112, 44, 0], [20, 112, 44, 112, 0],
  [-112, -24, -112, 24, 3], [-112, -8, -112, -12, 3],
  [44, 112, -112, 112, 3], [-112, -32, -112, -32, 6],
  [-112, -48, -112, -44, 9],
];

function level(x, z, batter = 0) {
  let y = -3;
  for (const [left, right, top, bottom, h] of shelves) {
    const distance = Math.max(left-x, x-right, top-z, z-bottom, 0);
    if (!distance) y = Math.max(y, h);
    else if (batter) y = Math.max(y, h - distance/batter);
  }
  return Math.abs(y-Math.round(y)) < epsilon ? Math.round(y) : y;
}

// Ponto central da crista e vetor unitário para o lado baixo.
const crests = [
  [-24, 10, 1, 0], [-8, -30, 1, 0], [-38, 24, 0, 1],
  [-46, -32, 0, 1], [-58, -44, 0, 1], [14, 44, 0, 1], [44, 18, -1, 0],
];
export const ramps = crests.map(([x=0, z=0, dx=0, dz=0]) => {
  const high = level(x-dx, z-dz), low = level(x+dx, z+dz);
  const length = runLength(high-low);
  return { x, z, dx, dz, high, low, length, endX:x+dx*length, endZ:z+dz*length };
});

function rampAt(x, z, margin = 0) {
  return ramps.find(r => {
    const along = (x-r.x)*r.dx + (z-r.z)*r.dz;
    const across = (x-r.x)*r.dz - (z-r.z)*r.dx;
    return along >= -margin && along <= r.length+margin && Math.abs(across) <= 2+margin;
  });
}

function rampHeight(r, x, z) {
  const along = (x-r.x)*r.dx + (z-r.z)*r.dz;
  return Math.max(r.low, Math.min(r.high, r.high - along*grade));
}

// Cortes comuns a todas as faces, incluindo o pé fracionário e a faixa de AO.
function cuts(axis, batter) {
  const edges = new Set();
  for (const s of shelves) for (const n of [s[axis], s[axis+1]]) edges.add(n);
  const points = new Set(edges);
  for (const r of ramps) {
    const start = axis ? r.z : r.x, end = axis ? r.endZ : r.endX;
    if (start === end) {
      edges.add(start-2);
      edges.add(start+2);
    } else points.add(end);
  }
  for (const n of edges) for (const sign of [-1,1]) {
    points.add(n);
    if (Math.abs(n) === 112) continue;
    points.add(n + sign*.65);
    if (!batter) continue;
    // O pé do talude depende do salto local, inclusive em paredões de vários níveis.
    for (let k=-110; k<112; k+=4) {
      const sample = u => axis ? level(k,u) : level(u,k);
      const rise = sample(n-sign) - sample(n+sign);
      if (rise <= 0) continue;
      points.add(n + sign*rise*batter);
      points.add(n + sign*(rise*batter+.65));
    }
  }
  return [...points].sort((a,b) => a-b);
}

export function terraces(angle = 90) {
  const batter = angle === 90 ? 0 : 1 / Math.tan(angle*Math.PI/180);
  const xs = cuts(0,batter), zs = cuts(2,batter);
  const triangles = [], blocks = [], contacts = new Set();
  const key = p => p.join(',');
  function height(x,z) {
    const ramp = rampAt(x,z,epsilon);
    return ramp ? rampHeight(ramp,x,z) : level(x,z,batter);
  }
  function triangle(a,b,c, wall = false) {
    if (wall) {
      const low = Math.min(a[1], b[1], c[1]);
      for (const p of [a,b,c]) if (p[1] === low) contacts.add(key(p));
    }
    triangles.push([a,b,c]);
  }
  function block(x0,z0,x1,z1) {
    blocks.push({ x:(x0+x1)/2, z:(z0+z1)/2,
      width:Math.max(.002,x1-x0), depth:Math.max(.002,z1-z0) });
  }
  // Na aresta compartilhada só existe parede onde as alturas divergem.
  function join(a,b,c,d) {
    if (Math.abs(a[1]-c[1]) < epsilon && Math.abs(b[1]-d[1]) < epsilon) return;
    if (Math.abs(a[1]-c[1]) > epsilon) triangle(a,c,b,true);
    if (Math.abs(b[1]-d[1]) > epsilon) triangle(b,c,d,true);
    block(Math.min(a[0],b[0]),Math.min(a[2],b[2]),Math.max(a[0],b[0]),Math.max(a[2],b[2]));
  }
  const above = [];
  for (let j=1; j<zs.length; j++) {
    let left;
    for (let i=1; i<xs.length; i++) {
      const x0=xs[i-1], x1=xs[i], z0=zs[j-1], z1=zs[j];
      const x=(x0+x1)/2, z=(z0+z1)/2;
      const ramp = rampAt(x,z);
      const base = level(x,z);
      const point = (u,v) => [u, ramp ? rampHeight(ramp,u,v) : batter ? level(u,v,batter) : base, v];
      const a=point(x0,z0), b=point(x1,z0), c=point(x0,z1), d=point(x1,z1);
      const wall = !ramp && Math.max(a[1],b[1],c[1],d[1])-Math.min(a[1],b[1],c[1],d[1]) > epsilon;
      const tooSteep = ramp && (ramp.high-ramp.low)/ramp.length > grade+epsilon;
      if (wall || tooSteep) block(x0,z0,x1,z1);
      // A diagonal segue o encontro das duas faces a 80° nos cantos.
      if (wall && Math.abs((a[1]+d[1])/2-height(x,z)) < epsilon) {
        triangle(a,c,d,true);
        triangle(a,d,b,true);
      } else {
        triangle(a,c,b,wall);
        triangle(c,d,b,wall);
      }
      if (left) join(a,c,...left);
      if (above[i]) join(b,a,...above[i]);
      left = [b,d];
      above[i] = [d,c];
    }
  }
  function unstable(x,z,radius) {
    const pad = radius+.3;
    return !!rampAt(x,z,pad+1) || blocks.some(b =>
      Math.abs(x-b.x)<pad+b.width/2 && Math.abs(z-b.z)<pad+b.depth/2);
  }
  const paths = ramps.map(r => [[r.x-r.dx,r.z-r.dz],[r.endX+r.dx,r.endZ+r.dz]]);
  return { height, terrain:height, blocks, unstable, paths, min:-3, triangles,
    contact: p => contacts.has(key(p)) ? 1 : 0 };
}
