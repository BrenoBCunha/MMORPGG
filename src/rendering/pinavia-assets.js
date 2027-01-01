import {rockPose} from '../forge/rock.ts';

// Só imprime contato onde o volume cruza a superfície local.
export function rockContact(ctx,p,height){
  ctx.save();
  for(const b of rockPose(p,height(p.x,p.z)).balls()){
    const dy=b.y-height(b.x,b.z);
    if(Math.abs(dy)>=b.r) continue;
    const radius=1.45*Math.sqrt(b.r*b.r-dy*dy);
    const gradient=ctx.createRadialGradient(b.x,b.z,0,b.x,b.z,radius);
    gradient.addColorStop(0,p.decorative?'#005600':'#009a00');
    gradient.addColorStop(1,'#000');
    ctx.fillStyle=gradient;
    ctx.fillRect(b.x-radius,b.z-radius,2*radius,2*radius);
  }
  ctx.restore();
}

import {Vector2,Vector3 as Vec,PlaneGeometry as Plane,MeshBasicMaterial as Basic,
  ShaderMaterial as Shader,Texture,NearestFilter} from 'three';

const run=30/Math.hypot(30,31);
export async function pack(name,signal=undefined) {
  const res = await fetch(import.meta.env.BASE_URL + 'pinavia/' + name + '.json',{signal});
  if (!res.ok || !res.headers.get('content-type')?.includes('application/json'))
    throw Error('Pacote de Pinávia indisponível. Consulte docs/PIPELINE_3D.md.');
  return res.json();
}
export async function raster(url, srgb) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const tex = new Texture(img);
  tex.magFilter = tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  if (srgb) tex.colorSpace = 'srgb';
  tex.needsUpdate = true;
  return tex;
}
export async function treeCard(files,id,threshold) {
  const { height, width, span, cx, cy, color, z } = files.sprites[id];
  const [rgb, depth] = await Promise.all([raster(color, true), raster(z, false)]);
  const geo = new Plane(width / height, span / height);
  geo.translate(cx / height, cy / height - 0.008, 0);
  geo.computeBoundingSphere();
  geo.boundingSphere.center.set(0, 0, 0);
  geo.boundingSphere.radius = 1.6;
  const mat = new Shader({
    uniforms: { rgb: { value: rgb }, depthRG: { value: depth }, cut: threshold },
    vertexShader: `
    varying vec2 st;
    varying vec2 zScale;
    varying vec3 tone;
    void main(){
      st=uv;
      tone=instanceColor;
      float h=length(instanceMatrix[1].xyz);
      vec4 anchor=modelViewMatrix*instanceMatrix[3];
      vec4 clip=projectionMatrix*(anchor+vec4(position.xy*h,0.,0.));
      gl_Position=clip;
      zScale=vec2(.5+.5*clip.z,.5*projectionMatrix[2][2]*h);
    }`,
    fragmentShader: `
    uniform sampler2D rgb,depthRG;
    uniform float cut;
    varying vec2 st,zScale;
    varying vec3 tone;
    void main(){
      vec4 c=texture2D(rgb,st);
      if(c.a<cut)discard;
      vec2 rg=floor(texture2D(depthRG,st).rg*255.+.5);
      float code=dot(rg,vec2(256.,1.));
      if(code<.5)discard;
      float offset=(code-16384.)/32767.-.5;
      float z=zScale.x+offset*zScale.y;
      gl_FragDepth=z;
      gl_FragColor=vec4(c.rgb*tone,1.);
      #include <colorspace_fragment>
    }`,
  });
  return { geometry: geo, material: mat, card: true };
}
export function caster(geo, options = {}) {
  const mat = new Basic({ side: 2, ...options });
  mat.shadowSide = 2;
  // The shadow depth material still draws these meshes.
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\ngl_Position=vec4(2.,2.,2.,1.);',
    );
  };
  return { geometry: geo, material: mat, proxy: true };
}
export function alphaCaster(files,id,map) {
  const { w, h, x, y } = files.sun[id];
  const g = new Plane(w, h);
  g.translate(x, y, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i);
    p.setXYZ(i, 0.6 * u, v / run - 0.008, 0.8 * u);
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { ...caster(g, { map, alphaTest: 0.52 }), solar: true };
}
export async function structure(m,pack,house,{saturation,density,debugZ,real}){
  const [rgb, depthRG, solar] = await Promise.all([
    raster(pack[m.id + (m.variants ? '_B' : '')], true),
    raster(pack[m.id + (m.variants ? '_96_depth' : '_depth')], false),
    raster(pack[m.id + '_sun'], false),
  ]);
  const geo = new Plane(m.width, m.span);
  geo.translate(m.cx, m.cy, 0);
  const mat = new Shader({
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
    uniforms: {
      rgb: { value: rgb },
      depthRG: { value: depthRG },
      bounds: { value: new Vector2(...m.range) },
      house: { value: house },
      flatZ: { value: (m.span / 2 - m.cy) * Math.SQRT2 + m.sink * Math.sqrt(3) },
      saturation,
      density,
      debugZ,
      real,
    },
    vertexShader: `
    varying vec2 st,depthScale;
    void main(){
      st=uv;
      float scale=instanceMatrix[0][0];
      vec4 clip=projectionMatrix*(modelViewMatrix*instanceMatrix[3]+vec4(position.xy*scale,0.,0.));
      gl_Position=clip;
      depthScale=vec2(.5+.5*clip.z,.5*projectionMatrix[2][2]*scale);
    }`,
    fragmentShader: `
    uniform sampler2D rgb,depthRG;
    uniform vec2 bounds;
    uniform bool real,debugZ,house;
    uniform int density;
    uniform float saturation,flatZ;
    varying vec2 st,depthScale;
    vec3 enrich(vec3 c){
      float y=dot(c,vec3(.2126,.7152,.0722));
      float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
      float boost=saturation*smoothstep(.009,.06,y)*(1.-smoothstep(.32,.72,y))
        *(1.-smoothstep(.14,.38,hi-lo));
      float limit=min(lo/max(y-lo,.00001),(1.-hi)/max(hi-y,.00001));
      return c+min(boost,limit)*(c-y);
    }

    void main(){
      ivec2 source=textureSize(rgb,0);
      ivec2 size=house?source*density/96:source;
      ivec2 pixel=clamp(ivec2(st*vec2(size)),ivec2(0),size-1);
      ivec2 ij=(2*pixel+1)*source/(2*size);
      vec4 c=texelFetch(rgb,ij,0);
      if(c.a<.38)discard;
      vec2 rg=floor(texelFetch(depthRG,ij,0).rg*255.+.5);
      float code=dot(rg,vec2(256.,1.));
      if(code<.5)discard;
      float t=(code-1.)/65534.;
      float offset=real||!house?mix(bounds.x,bounds.y,t):flatZ;
      gl_FragDepth=depthScale.x+offset*depthScale.y;
      gl_FragColor=vec4(debugZ?vec3(t):house?enrich(c.rgb):c.rgb,1.);
      #include <colorspace_fragment>
    }`,
  });
  const { w, h, x, y } = m.sun;
  const plane = new Plane(w, h),
    p = plane.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) + x,
      b = p.getY(i) + y,
      lift = Math.max(0, m.sink - b / run);
    p.setXYZ(i, 0.6 * a - (24 / 31) * lift, b / run + lift, 0.8 * a + (18 / 31) * lift);
  }
  return {geo,mat,plane,shadowMat:caster(plane,{map:solar,alphaTest:.5}).material};
}
export function liveGeometry(obj,m){
  const geometry = obj.geometry.clone().applyMatrix4(obj.matrixWorld);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox,
    center = box.getCenter(new Vec());
  geometry.translate(-center.x, -box.min.y, -center.z);
  const scale = m.height / (box.max.y - box.min.y);
  geometry.scale(scale, scale, scale);
  return geometry;
}

export function contactImage(ctx,image,size,x,z,s){
  const ppm=ctx.canvas.width/size;
  const w=image.width*ppm*s/32,h=image.height*ppm*s/32;
  ctx.drawImage(image,ctx.canvas.width/2+x*ppm-w/2,ctx.canvas.height/2+z*ppm-h/2,w,h);
}
