import { blendFunctions } from './terrain-blend.ts';
import { maskSize, paintPixels } from '../forge/terrain.ts';
import { randomSequence } from '../world/forest.ts';
import plan from '../data/regions/village-plan.json' with { type: 'json' };
import {
  CanvasTexture, DataTexture, Texture, RepeatWrapping, SRGBColorSpace,
  MeshStandardMaterial,
  Mesh,
  PlaneGeometry,
  Color,
  Float32BufferAttribute,
  BoxGeometry,
  CylinderGeometry,
  ShaderMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export async function terrainTextures(urls) {
  const textures = {};
  await Promise.all(
    Object.entries(urls).map(async ([name, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const texture = new Texture(image);
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      textures[name] = texture;
    }),
  );
  return textures;
}

export function groundLayer(lab, scene, textures, data, size, list) {
  function maskCanvas(size) {
    let canvas = document.createElement(`canvas`);
    canvas.width = canvas.height = size;
    let texture = new CanvasTexture(canvas);
    return ((texture.flipY = false), { texture: texture, ctx: canvas.getContext(`2d`) });
  }
  function paintTerrain(data, extent, trees, underlay) {
    let resolution = lab.editor ? 512 : 2048,
      scale = resolution / (2 * extent),
      { ctx: ctx, texture: blend } = maskCanvas(resolution);
    (ctx.scale(scale, scale),
      ctx.translate(extent, extent),
      (ctx.fillStyle = `black`),
      ctx.fillRect(-extent, -extent, 2 * extent, 2 * extent),
      (ctx.globalCompositeOperation = `lighten`),
      (ctx.lineJoin = ctx.lineCap = `round`));
    let paths = lab.forge ? [] : plan.trails.map((e) => e.map((e) => [e[0], e[1]]));
    for (const exit of data.exits) {
      const horizontal = Math.abs(exit.x) > Math.abs(exit.z);
      const sign = Math.sign(horizontal ? exit.x : exit.z);
      const extension = [];
      for (let step = -1; step < extent - data.halfSize + 2; step++) {
        const along = sign * (data.halfSize + step),
          bend = sign * 3.5 * Math.sin(step * 0.17);
        extension.push(horizontal ? [along, exit.z + bend] : [exit.x + bend, along]);
      }
      paths.push(extension);
    }
    if (!lab.forge && lab.relief?.paths) paths.push(...lab.relief.paths);
    lab.paths = paths;
    for (const [index, path] of paths.entries()) {
      ctx.beginPath();
      for (const [x, z] of path) ctx.lineTo(x, z);
      for (let edge = 9; edge >= 0; edge--) {
        ctx.lineWidth =
          (index === 0 || index >= plan.trails.length ? 2.12 : index === 1 ? 1.68 : 1.22) + edge * 0.2;
        ctx.strokeStyle = 'rgb(' + (255 - 26 * edge) + ',0,0)';
        ctx.stroke();
      }
    }
    function dab(e, t, n, r, i) {
      (ctx.save(), ctx.translate(e, t), ctx.scale(n, r));
      let a = ctx.createRadialGradient(0, 0, 0.23, 0, 0, 1);
      (a.addColorStop(0, i),
        a.addColorStop(1, `black`),
        (ctx.fillStyle = a),
        ctx.fillRect(-1, -1, 2, 2),
        ctx.restore());
    }
    if (!lab.forge) (dab(0, 0, 4.2, 3.7, `#ff0000`), dab(-5.35, -4.95, 3.7, 3.6, `#ed0000`));
    for (let e of lab.forge ? [] : trees)
      e.small ||
        (e.building
          ? dab(e.x, e.z, e.width * 1.02, e.depth * 1.09, `#ed0000`)
          : dab(e.x, e.z, e.height * 0.53, e.height * 0.53, `#00eb00`));
    ctx.fillStyle = `blue`;
    for (let e of lab.forge ? [] : plan.plots) ctx.fillRect(e[0] - e[2] / 2, e[1] - e[3] / 2, e[2], e[3]);
    let shade = maskCanvas(resolution),
      shadowCtx = shade.ctx;
    ((shadowCtx.fillStyle = `black`),
      shadowCtx.fillRect(0, 0, resolution, resolution),
      underlay && shadowCtx.drawImage(underlay, 0, 0),
      shadowCtx.scale(scale, scale),
      shadowCtx.translate(extent, extent),
      (shadowCtx.globalCompositeOperation = `lighten`));
    let brush = maskCanvas(64).ctx,
      gradient = brush.createRadialGradient(32, 32, 3, 32, 32, 32);
    (gradient.addColorStop(0, `#0f0`),
      gradient.addColorStop(0.42, `rgba(0,255,0,.62)`),
      gradient.addColorStop(1, `#0f00`),
      (brush.fillStyle = gradient),
      brush.fillRect(0, 0, 64, 64));
    shadowCtx.globalAlpha = 0.95;
    for (let e of data.objects) {
      if (![`fence`].includes(e.kind ?? ``)) continue;
      let width = e.width * 0.8 + 0.24,
        extent = e.depth * 0.8 + 0.24;
      shadowCtx.drawImage(brush.canvas, e.x - width, e.z - extent, width * 2, extent * 2);
    }
    if (lab.forge) {
      const {source}=lab.forge;
      const width=maskSize(source);
      const surface=new DataTexture(paintPixels(source),width,width);
      surface.needsUpdate=true;
      return { blend:surface,shade:shade.texture };
    }
    return { blend, shade: shade.texture };
  }
  function addTerrain(world, maps, region, extent, trees) {
    let { blend: blend, shade: shade } = paintTerrain(region, extent, trees),
      material = new MeshStandardMaterial({ roughness: 1 });
    material.onBeforeCompile = (e) => {
      (Object.assign(e.uniforms, {
        grassMap: { value: maps.grass },
        dirtMap: { value: maps.earth },
        stoneMap: { value: maps.stone },
        mixMap: { value: blend },
        shadeMap: lab.shade,
        foundation: lab.foundation,
        aoGain: lab.strength,
        aoRange: lab.reach,
        labContact: lab.contact,
        labCast: lab.cast,
        extent: { value: extent },
        regionSize: { value: data.halfSize * 2 },
        river: { value: region.bridge?.x ?? 10000 },
      }),
        (e.vertexShader =
          `varying vec2 land;
` +
          e.vertexShader.replace(
            `#include <begin_vertex>`,
            `#include <begin_vertex>
land=vec2(position.x,-position.y);`,
          )),
        (e.fragmentShader =
          `
      varying vec2 land;
      uniform sampler2D foundation; uniform float labContact,labCast,aoGain,aoRange; uniform sampler2D grassMap,dirtMap,stoneMap,mixMap,shadeMap;
      uniform float extent,river,regionSize;
      float hashLand(vec2 p){
        vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noiseLand(vec2 p){
        vec2 a=floor(p);vec2 u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hashLand(a),hashLand(a+vec2(1.,0.)),u.x),
          mix(hashLand(a+vec2(0.,1.)),hashLand(a+1.),u.x),u.y);
      }
      ${lab.forge ? blendFunctions : ''}
` +
          e.fragmentShader.replace(
            `#include <map_fragment>`,
            `
      vec2 p=land;
      float n=noiseLand(p*.52)*.55+noiseLand(p*2.7)*.29+noiseLand(p*10.)*.16;
      float wide=noiseLand(p*.14);
      vec2 mapUV=p/(extent*2.)+.5;
      ${lab.forge ? `
      vec4 surface=floor(texture2D(mixMap,p/regionSize+.5)*255.+.5);
      if(rampWeight<.99999) surface.b=0.;
      float floorId=surface.b>0. ? surface.b-1. : surface.r;
      vec3 mask=vec3(float(floorId==2.),float(floorId==1.),0.);` :
      'vec3 mask=texture2D(mixMap,mapUV+vec2(n-.5,noiseLand(p*1.3)-.5)*.0042).rgb;'}
      vec3 base=texture2D(grassMap,p/8.4${lab.forge ? "/baseScale.x" : ""},-.65).rgb;
      vec3 dirt=texture2D(dirtMap,p/5.7${lab.forge ? "/baseScale.y" : ""},-.42).rgb;
      vec3 rocks=texture2D(stoneMap,p/2.15${lab.forge ? "/baseScale.z" : ""}).rgb;
      vec3 grass=base*vec3(1.34,1.39,1.08)*(.52+.59*wide+.62*n);
      float dry=smoothstep(.42,.90,wide*.58+n*.68);
      grass=mix(grass,grass*vec3(1.22,1.02,.90)+vec3(.019,.011,.002),dry);
      // Pequenas clareiras de terra e palha na transição da mata.
      float wear=smoothstep(.53,.77,.45*noiseLand(p*1.7)+.33*n+.22*noiseLand(p*13.));
      grass=mix(grass,dirt*vec3(1.80,1.51,1.16),wear*.66);
      float floorForest=smoothstep(.06,.86,mask.g+(n-.5)*.7);
      vec3 ground=mix(grass,dirt*vec3(1.24,1.22,1.04),floorForest*.85);
      float road=smoothstep(.09,.91,mask.r+(n-.5)*1.05);
      vec3 dust=dirt*vec3(2.32,2.18,1.80)+vec3(.043,.025,.007);
      float paved=1.-smoothstep(3.,13.,length(p)+n*3.);
      vec3 path=mix(dust,rocks*vec3(1.62,1.59,1.48),paved*smoothstep(.33,.82,mask.r+n*.35-.2));
      ground=mix(ground,path,road);
      ${lab.forge ? 'ground=mix(mix(grass,dust,mask.g),rocks*1.6,mask.r);' : ''}
      float furrow=smoothstep(-.86,.88,sin(p.x*11.+noiseLand(p)*.48));
      vec3 plot=mix(dirt*vec3(1.42,1.03,.79),grass*vec3(1.85,1.24,.62),furrow*.96);
      ground=mix(ground,plot,mask.b);
      float bank=abs(p.x-river)-n*.5;
      ground=mix(ground,dirt*vec3(1.48,1.4,1.18),1.-smoothstep(1.1,2.35,bank));
      ${lab.forge ? 'float variation=' : 'ground*='}.87+.26*noiseLand(land*5.)+.34*(noiseLand(land*21.)-.5);
      vec2 masks=texture2D(shadeMap,mapUV).rg;
      vec2 blurred=texture2D(shadeMap,mapUV,1.45).rg;
      float castShade=labCast*mix(masks.r,blurred.r,.42);
      float contact=labContact*mix(masks.g,blurred.g,.19);
      float gap=texture2D(foundation,${lab.forge ? 'land/regionSize' : '(land-vec2(0.,4.))/vec2(80.,72.)'}+.5).r;
      float footing=aoGain*(1.-smoothstep(0.,aoRange,gap));
      float extraAO=max(0.,footing-contact)/max(.23,1.-.77*contact);
      vec3 transmittance=mix(vec3(1.),vec3(.145,.156,.18),castShade);
      ground*=max(vec3(.083,.086,.095),transmittance*(1.-.77*contact));
      diffuseColor.rgb*=ground;
    `,
          )));
    };
    lab.shade.value = shade;
    if (lab.editor) lab.editor.blend = blend;
    const originalLand = material.onBeforeCompile;
    material.onBeforeCompile = (shader) => {
      originalLand(shader);
      lab.relief?.banks(shader);
      Object.assign(shader.uniforms, { canopyMap: lab.canopy, canopyWeight: lab.weight });
      shader.fragmentShader =
        'uniform sampler2D canopyMap;uniform float canopyWeight;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.-.54*extraAO;\n      reflectedLight.directDiffuse*=1.-.77*extraAO;\n      reflectedLight.directDiffuse*=1.-canopyWeight*texture2D(canopyMap,land/(2.*extent)+.5).r;',
        );
    };
    let floor = new Mesh(new PlaneGeometry(2 * extent, 2 * extent), material);
    if (lab.relief) lab.relief.mount(floor, extent);
    ((floor.rotation.x = -Math.PI / 2), (floor.receiveShadow = true), world.add(floor));
  }
  addTerrain(scene, textures, data, size, list);
  if (lab.forge) return;
  return addBridgeAndFences(scene, textures, data, size,lab);
}

// A mesma cerca de Pinávia, centrada na origem para uso instanciado.
export function fenceParts(maps,asset){
  const parts=[];
  const [width,,depth]=asset.xyz;
  addBridgeAndFences({add:mesh=>parts.push(mesh)},maps,
    {objects:[{kind:'fence',x:0,z:0,width,depth}],exits:[]},0,{});
  return parts;
}

function addBridgeAndFences(world, maps, region, extent,lab) {
    let crossing = false;
    let random = randomSequence(242),
      batches = new Map();
    function collect(e, n, r) {
      if (lab.relief) {
        const p = e.attributes.position;
        for (let j = 0; j < p.count; j++)
          p.setY(j, p.getY(j) + (crossing ? lab.relief.deck : lab.relief.terrain(p.getX(j), p.getZ(j))));
      }
      let i = e.getAttribute(`uv`);
      if (n === maps.wall) for (let e = 0; e < i.count; e++) i.setXY(e, i.getX(e) * 0.68, i.getY(e) * 0.48);
      let a = e.getAttribute(`position`),
        o = new Color(r),
        c = [];
      for (let e = 0; e < a.count; e++) c.push(o.r, o.g, o.b);
      (e.setAttribute(`color`, new Float32BufferAttribute(c, 3)),
        batches.has(n) || batches.set(n, []),
        batches.get(n).push(e.index ? e.toNonIndexed() : e));
    }
    function flush() {
      for (let [n, r] of batches) {
        let a = new MeshStandardMaterial({ map: n, vertexColors: true, roughness: 1, flatShading: true });
        (n === maps.wood && a.color.setRGB(4.4, 4.42, 4.3),
          n === maps.roof && a.color.setRGB(2.25, 2.18, 2.15),
          n === maps.wall && a.color.setRGB(1.37, 1.48, 1.62));
        let o = new Mesh(mergeGeometries(r), a);
        o.castShadow = o.receiveShadow = true;
        world.add(o);
      }
      batches.clear();
    }
    function beam(e, n, r, i, a, o, s = 0xffffff, l = maps.wood, u = 0, d = 0) {
      let f = new BoxGeometry(i, a, o),
        p = f.getAttribute(`uv`);
      for (let e = 0; e < p.count; e++) {
        let n = Math.floor(e / 8),
          r = n === 0 ? o : i,
          s = n === 1 ? o : a,
          c = p.getX(e),
          d = p.getY(e);
        l === maps.roof
          ? p.setXY(e, (d * s) / 0.65, ((u < 0 ? 1 - c : c) * r) / 1.3)
          : l === maps.wood &&
            p.setXY(e, ((r >= s ? c : d) * Math.max(r, s)) / 1.9, ((r >= s ? d : c) * Math.min(r, s)) / 1.65);
      }
      collect(f.rotateZ(u).rotateY(d).translate(e, n, r), l, s);
    }
    function post(e, n, r, i) {
      (collect(new CylinderGeometry(i * 0.87, i, r, 7).translate(e, r / 2, n), maps.wood, 0xd6c8ad),
        collect(new CylinderGeometry(i * 0.96, i, 0.055, 7).translate(e, r, n), maps.wall, 9599837));
    }
    function fence(e, t, n, r, i = 0) {
      let o = n > r,
        s = Math.max(n, r),
        c = Math.ceil(s / 1.9);
      for (let n = 0; n <= c; n++) {
        let r = s * (n / c - 0.5);
        post(e + (o ? r : 0), t + (o ? 0 : r), i + 0.94 + random() * 0.15, 0.092);
      }
      for (let n of [0.35, 0.76]) beam(e, n + i, t, o ? s : 0.076, 0.122, o ? 0.076 : s, 0xead3ac);
    }
    for (let e of [...region.objects, ...region.exits]) {
      const { x, z, width, depth, kind } = e;
      if (kind === 'fence' || !kind) fence(x, z, width, depth);
    }
    if(!region.bridge){flush();return;}
    let bridge = region.bridge;
    crossing = true;
    for (let plank = 0; plank < 22; plank++)
      beam(
        bridge.x + bridge.width * ((plank + 0.5) / 22 - 0.5),
        0.048,
        bridge.z,
        bridge.width / 22 - 0.01,
        0.095,
        bridge.depth,
        0xf5ddbc,
      );
    if (lab.relief?.deck) {
      for (const side of [-1,1]) {
        beam(bridge.x, -.1, bridge.z + side*2.82, 5,.26,.25,0x8f6950);
        for (const x of [28.15,30.85])
          beam(x,-1.75,bridge.z + side*2.82,.22,3.5,.24,0x856042);
      }
    }
    for (let e of [-1, 1]) fence(bridge.x, bridge.z + e * (bridge.depth / 2 + 0.04), bridge.width, 0.15, 0.12);
    flush();
    let time = { value: 0 },
      river = new Mesh(
        new PlaneGeometry(3.76, extent * 2),
        new ShaderMaterial({
          uniforms: { t: time, pebbles: { value: maps.earth } },
          vertexShader: `varying vec2 local;void main(){local=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 local;uniform sampler2D pebbles;uniform float t;
    void main(){
      vec2 p=local;
      float bank=abs(p.x)+.11*sin(p.y*2.3)+.12*sin(p.y*1.7+p.x*4.)+.04*cos(p.y*14.);
      if(bank>1.61)discard;
      vec3 detail=texture2D(pebbles,vec2(p.x*.33,p.y*.59+.033*t)).rgb;
      float wave=sin(9.*p.x+sin(4.*p.y+t)+3.*p.y+t*.85+detail.g*6.)+sin(p.y*20.+p.x*8.+sin(8.*p.x+t)+.82*t+detail.r*8.);
      float shallow=smoothstep(.42,1.72,bank+.065*wave);
      vec3 bed=texture2D(pebbles,p*.4+wave*.018).rgb;
      vec3 col=mix(vec3(.024,.159,.20),vec3(.083,.204,.166)+bed*.77,shallow);
      col+=.28*bed+wave*.009+detail*.17+vec3(.14,.19,.16)*smoothstep(1.87,2.,wave);
      col*=1.-.47*(1.-smoothstep(2.7,3.3,abs(p.y+10.)));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
        }),
      );
    return (
      river.position.set(bridge.x, 0.027, 0),
      (river.rotation.x = -Math.PI / 2),
      world.add(river),
      lab.relief?.river(world, river, extent, time),
      (e) => {
        time.value += e;
      }
    );
}
