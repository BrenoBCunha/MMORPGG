import { Int8BufferAttribute, PlaneGeometry, Float32BufferAttribute } from 'three';

// Reduz apenas regiões coplanares. O perímetro conserva cada vértice de 1 m
// compartilhado com as escarpas, inclusive no prolongamento fora do mapa.
function compactFlats(grid, size) {
  const stride = size+1, span = 8;
  const normals = grid.attributes.normal;
  const indices = [];
  for (let row=0; row<size; row+=span) for (let col=0; col<size; col+=span) {
    const corner = row*stride+col;
    const w = Math.min(span,size-col), h = Math.min(span,size-row);
    let flat = w === span && h === span;
    for (let j=0; j<=h && flat; j++) for (let i=0; i<=w; i++)
      if (normals.getZ(corner+j*stride+i) !== 1) flat = false;
    if (flat) {
      const center = corner+span/2*(stride+1);
      const far = corner+span*(stride+1);
      for (let i=0; i<span; i++) {
        const top = corner+i, bottom = far-i, left = corner+i*stride, right = far-i*stride;
        indices.push(center,top+1,top, center,bottom-1,bottom,
          center,left,left+stride, center,right,right-stride);
      }
    } else {
      for (let j=0; j<h; j++) {
        const start = ((row+j)*size+col)*6;
        indices.push(...grid.index.array.subarray(start,start+w*6));
      }
    }
  }
  grid.setIndex(indices);
}

export function terraceGrid(field, extent) {
  const grid = new PlaneGeometry(2*extent, 2*extent, 2*extent, 2*extent);
  const p = grid.attributes.position;
  for (let i=0; i<p.count; i++){
    const moved=field.position?.(p.getX(i),-p.getY(i));
    if(moved) p.setXY(i,moved[0],-moved[1]);
    p.setZ(i,field.height(p.getX(i),-p.getY(i)));
  }
  // O contato extra de C acompanha a concavidade na base das escarpas.
  // A faixa da rampa tem vértices nas bordas e acompanha a mesma diagonal do piso.
  const toe = new Float32Array(p.count);
  const ramp = new Float32Array(p.count);
  const projection=field.projection && new Int8Array(p.count);
  const wall = new Float32Array(p.count);
  const stride = 2*extent+1;
  for (let i=0; i<p.count; i++) {
    wall[i] = field.highWall(p.getX(i), -p.getY(i));
    if(projection) projection[i]=4*field.projection(i%stride-extent,Math.floor(i/stride)-extent);
    ramp[i] = field.rampMask(p.getX(i), -p.getY(i));
    if (Math.abs(p.getX(i)) === extent || Math.abs(p.getY(i)) === extent) continue;
    const adjacent = p.getZ(i-1)+p.getZ(i+1)+p.getZ(i-stride)+p.getZ(i+stride);
    toe[i] = Math.min(1, Math.max(0, (adjacent-4*p.getZ(i))/1.5));
  }
  if(projection) grid.setAttribute('contourUV',new Int8BufferAttribute(projection,1));
  grid.setAttribute('rampMask', new Float32BufferAttribute(ramp,1));
  grid.setAttribute('highWall', new Float32BufferAttribute(wall,1));
  grid.setAttribute('toe', new Float32BufferAttribute(toe,1));
  if(field.diagonal){
    for(let j=0;j<2*extent;j++) for(let i=0;i<2*extent;i++){
      if(!field.diagonal(i-extent,j-extent)) continue;
      const a=j*stride+i,b=a+stride,c=b+1,d=a+1;
      grid.index.array.set([a,b,c,a,c,d],6*(j*2*extent+i));
    }
  }
  grid.computeVertexNormals();
  compactFlats(grid, 2*extent);
  return grid;
}
