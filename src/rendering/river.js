import {
  TextureLoader,
  RepeatWrapping,
  NearestFilter,
  SRGBColorSpace,
  DataTexture,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Float32BufferAttribute,
} from 'three';
import { channel } from '../data/regions/relief.js';

export async function riverMaterials() {
  const loader = new TextureLoader();
  const maps = await Promise.all(
    ['rocks', 'pebbles', 'gravel', 'normal', 'cross', 'flow'].map(async (name) => {
      const tex = await loader.loadAsync(import.meta.env.BASE_URL + 'river/' + name + '.png');
      tex.wrapS = tex.wrapT = RepeatWrapping;
      tex.magFilter = NearestFilter;
      if (['gravel', 'pebbles', 'rocks'].includes(name)) tex.colorSpace = SRGBColorSpace;
      return { value: tex };
    }),
  );
  const [stones, pebbles, gravel, grain, crossMap, flowNormal] = maps;
  return { stones, pebbles, gravel, grain, crossMap, flowNormal, sampleMode: { value: 0 } };
}

export function paintBanks(shader, maps) {
  Object.assign(shader.uniforms, maps);
  shader.vertexShader =
    'varying vec3 grade; varying float hollow; attribute float basin;\n' +
    shader.vertexShader.replace(
      'land=vec2(position.x,-position.y);',
      'land=vec2(position.x,-position.y); grade=vec3(normal.x,normal.z,-normal.y); hollow=basin;',
    );
  shader.fragmentShader =
    'varying vec3 grade; varying float hollow; uniform sampler2D stones,pebbles,gravel,grain; uniform float sampleMode;\n' +
    shader.fragmentShader.replace(
      'diffuseColor.rgb*=ground;',
      `
    vec3 up=normalize(grade);
    float steep=smoothstep(.31,.72,length(up.xz)+.23*(n-.5));
    float exposure=dot(up.xz,vec2(-.8,.6));
    float strata=steep*(1.-road)*(1.-mask.b);
    if(strata>.01) ground=mix(ground,texture2D(stones,p*.31).rgb*1.32,.76*strata);
    ground*=clamp(1.+.73*exposure-.32*hollow,.53,1.42);
    if(bank < 3.8){
      vec3 fine=texture2D(gravel,p*.47).rgb;
      vec3 roundStone=texture2D(pebbles,p*.42).rgb;
      vec3 shale=texture2D(stones,p*.29).rgb;
      vec3 bed=mix(roundStone,shale,smoothstep(.25,.73,wide));
      bed=mix(bed,fine,smoothstep(.8,2.6,bank));
      if(sampleMode>0.) bed=sampleMode<1.5?shale:sampleMode<2.5?roundStone:fine;
      bed*=.89+.3*texture2D(grain,p*.47).g;
      ground=mix(ground,bed,(1.-smoothstep(1.9,3.7,bank+n*.4))*(1.-road*.75));
    }
    diffuseColor.rgb*=ground;`,
    );
}

// Same vertices and diagonal as the ground. Interpolated depth reaches zero
// exactly at the intersection of the level water surface and each bed triangle.
export function addRiver(world, original, field, extent, time) {
  const geo = new PlaneGeometry(7, 2 * extent, 7, 2 * extent);
  const pos = geo.attributes.position;
  const depths = [],
    flow = new Uint8Array((2 * extent + 1) * 4);
  for (let i = 0; i < pos.count; i++) {
    const z = -pos.getY(i);
    depths.push(-field.terrain(29.5 + pos.getX(i), z));
  }
  for (let z = -extent; z <= extent; z++) {
    const tangent = (channel(z + 1) - channel(z - 1)) * 0.5;
    flow.set([128 + 110 * tangent, 128 + 110 * (channel(z) - 29.5), 0, 255], (z + extent) * 4);
  }
  const flowMap = new DataTexture(flow, 1, 2 * extent + 1);
  flowMap.needsUpdate = true;
  geo.setAttribute('depthM', new Float32BufferAttribute(depths, 1));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...field.water, t: time, flowMap: { value: flowMap }, span: { value: 2 * extent + 1 } },
    vertexShader: `attribute float depthM;
      varying vec2 p; varying float depth;
      void main(){
        p=vec2(position.x,-position.y); depth=depthM;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform float t,speed,clarity,ripple,span;
      uniform sampler2D flowMap, crossMap, flowNormal; uniform float pattern;
      varying vec2 p; varying float depth;
      void main(){
        if(depth<=0.) discard;
        vec2 flow=texture2D(flowMap,vec2(.5,.5+p.y/span)).rg-.5;
        float x=p.x-flow.y*2.318;
        float phase=t*speed;
        float z=p.y-phase;
        float a=sin(7.*z+2.3*x+sin(3.*x+z));
        float b=sin(13.*z-3.*x+2.*sin(2.*z+x*4.));
        vec2 uv=vec2(x,z);
        float crossWave=texture2D(crossMap,uv*.32).g-.5;
        float streamWave=texture2D(flowNormal,uv*.38+flow.x*.12).g-.5;
        float detail=pattern<.5?mix(crossWave,streamWave,.64):pattern<1.5?crossWave:streamWave;
        float wave=(a*.36+b*.18+.09*sin(24.*z+11.*x)+detail*4.)*ripple;
        float deep=smoothstep(.03,1.13,depth);
        vec3 color=mix(vec3(.115,.235,.155),vec3(.018,.104,.109),deep);
        float gleam=smoothstep(.38,.93,wave+flow.x*.4);
        color+=vec3(.11,.17,.17)*gleam+.021*wave;
        float foam=(1.-smoothstep(.025,.17,depth)) * smoothstep(-.15,.5,wave);
        color+=foam*vec3(.20,.23,.18);
        color*=1.-.44*(1.-smoothstep(2.65,3.45,abs(p.y-10.)));
        gl_FragColor=vec4(color,clamp(.49+.45*deep-.48*clarity+.18*foam,.08,.97)*smoothstep(0.,.055,depth));
        #include <colorspace_fragment>
      }`,
  });
  const stream = new Mesh(geo, mat);
  stream.position.x = 29.5;
  stream.rotation.x = -Math.PI / 2;
  world.add(stream);
  field.water.toggle = (enabled) => {
    original.visible = !enabled;
    stream.visible = enabled;
  };
  field.water.toggle(true);
}
