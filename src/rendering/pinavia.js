import {
  Vector2,
  Mesh,
  PlaneGeometry as Plane,
  BoxGeometry as Box,
  MeshBasicMaterial as Basic,
  ShaderMaterial as Shader,
  Texture,
  Scene,
  Vector3 as Vec,
  WebGLRenderTarget as Target,
  InstancedMesh as Instances,
  Group,
  OrthographicCamera,
  NearestFilter,
  SRGBColorSpace,
  Color,
  Float32BufferAttribute,
  RepeatWrapping,
} from 'three';
import { GLTFLoader as Loader } from 'three/addons/loaders/GLTFLoader.js';

import { assets } from '../forge/catalog.ts';
import placements from '../data/regions/village.json' with { type: 'json' };
import {
  villageStart as start,
  villageNavigation,
  layout,
  trailDistance,
  inPlot,
} from '../data/regions/village.js';
import { landscape } from './landscape.ts';
import { groundLayer } from './village-ground.js';
import './pinavia.css';
/** @param {import('../forge/region.ts').CompiledRegion} [forge] */
export async function createPinavia(forge) {
  async function pack(name) {
    const res = await fetch(import.meta.env.BASE_URL + 'pinavia/' + name + '.json');
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json'))
      throw Error('Pacote privado de Pinávia indisponível. Consulte docs/PIPELINE_3D.md.');
    return res.json();
  }
  const params = new URLSearchParams(location.search);
  const relief = forge ? await (await import('./terrace-lab.js')).createTerraceLab(new URLSearchParams(), forge)
    : params.get('mapa') === 'relevo'
    ? await (await import('./relief-lab.js')).createLab(params)
    : params.get('mapa') === 'patamares'
      ? await (await import('./terrace-lab.js')).createTerraceLab(params)
      : undefined;
  const ground = relief?.height ?? (() => 0);
  const [base, architecturePNG, ambientPNG, urls] = await Promise.all(
    ['bosque', 'sprites', 'village', 'terrain'].map(pack),
  );
  const files = { ...base, ...placements };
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
  function mount(world, data, trees) {
    if (forge) {
      const size = data.halfSize + 48;
      sprites(world, textures, data, size, forgeTrees);
      return groundLayer(state, world, textures, data, size, forgeTrees);
    }
    const { ground, pines } = landscape(data);
    const list = [
      ...data.objects.filter((o) => o.kind === 'house').map((o) => ({ ...o, building: true })),
      ...[...data.objects.filter((o) => o.kind === 'tree'), ...trees, ...pines].map((o) => ({ ...o })),
    ];
    const tick = groundLayer(state, world, textures, data, ground.halfSize, list);
    sprites(world, textures, data, ground.halfSize, list);
    return tick;
  }
  const clearing = { x: -40, z: -27, headingDegrees: 60 };
  const state = {
    forge,
    relief,
    start: forge?.region.spawn ?? start,
    mount,
    sprites,
    init,
    draw,
    shade: { value: null },
    contact: { value: 1 },
    cast: { value: 1 },
    mapTrees: () => active.filter((t) => Math.max(Math.abs(t.x), Math.abs(t.z)) < (forge?.region.data.halfSize ?? 64)),
  };
  // All thresholds and collision rectangles use metres in Three XZ.
  const buildings = forge ? [] : files.arch;
  const entries = forge ? [] : files.access;
  const items = forge ? [] : files.items;
  const forgeTrees = [];
  for (const { asset, x, z, scale, yaw } of forge?.placements ?? []) {
    const house = placements.arch.find(m => m.id === asset);
    if (house) buildings.push({ ...house, x, z, s: scale });
    else if (base.sun[asset]) {
      const height = assets.get(asset).xyz[1]*scale;
      forgeTrees.push({ x, z, height, asset, width: .6*scale, depth: .6*scale });
    } else items.push({ id: asset, x, z, s: scale, yaw });
  }
  const foundation = { value: null },
    strength = { value: 0 },
    reach = { value: 0.95 };
  const saturation = { value: 0.22 },
    density = { value: 96 },
    debugZ = { value: false },
    real = { value: true };
  const facades = [],
    batches = [];
  Object.assign(state, { foundation, strength, reach, entries, buildings, items, facades, saturation });
  function contactSettings() {
    strength.value = ui.foundation.checked ? +ui.strength.value / 100 : 0;
    reach.value = +ui.reach.value / 100;
    saturation.value = +ui.chroma.value / 100;
    ui.strengthText.textContent = ui.strength.value + '%';
    ui.reachText.textContent = ui.reach.value + ' cm';
    ui.chromaText.textContent = ui.chroma.value + '%';
  }
  function applyPalette() {
    contactSettings();
    if (homes.length) homes[0].children[0].material.aoMapIntensity = 0.68 * ao.value;
    real.value = ui.mode.value === 'B';
    density.value = +ui.res.value;
    debugZ.value = ui.debugZ.checked;
  }
  async function loadContact() {
    const atlas = document.createElement('canvas');
    atlas.width = forge ? 2048 : 2560;
    atlas.height = forge ? 2048 : 2304;
    const ctx = atlas.getContext('2d', { alpha: false });
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, atlas.width, atlas.height);
    ctx.globalCompositeOperation = 'darken';
    for (const m of buildings) {
      const image = new Image();
      image.src = (m.res ? ambientPNG : architecturePNG)[m.id + '_contact'];
      await image.decode();
      if (forge) {
        const ppm = atlas.width / forge.source.size;
        const scale = ppm * m.s / 32;
        const w = image.width * scale, h = image.height * scale;
        ctx.drawImage(image, atlas.width/2 + m.x*ppm - w/2, atlas.height/2 + m.z*ppm - h/2, w, h);
        continue;
      }
      ctx.drawImage(
        image,
        Math.round((m.x + 40) * 32 - image.width / 2),
        Math.round((m.z + 32) * 32 - image.height / 2),
      );
    }
    const tex = new Texture(atlas);
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = tex.magFilter = 1006;
    tex.needsUpdate = true;
    foundation.value = tex;
  }
  async function loadVillage(load) {
    ui.chroma.oninput = ui.strength.oninput = ui.reach.oninput = ui.foundation.oninput = contactSettings;
    const [ref, tex] = await Promise.all([
      load(files.Cottage[0]),
      raster(files.Cottage[1], false),
      loadContact(),
    ]);
    tex.channel = 1;
    tex.flipY = false;
    const h = ref.scene;
    h.name = 'Cottage';
    h.position.set(13.6, ground(13.6, 5.3) - 0.075, 5.3);
    h.scale.setScalar(9.3 / 9);
    h.children[0].material.aoMap = tex;
    h.children[0].castShadow = h.children[0].receiveShadow = true;
    scene.add(h);
    homes.push(h);
    for (const entry of entries) {
      if (ui[entry.button]) ui[entry.button].onclick = () => reset(state.nav, { ...entry, headingDegrees: 45 });
    }
    ui.dense.onclick = () => reset(state.nav, { x: -16, z: -49, headingDegrees: 45 });
    ui.lookout.onclick = () => reset(state.nav, { x: 12, z: 20, headingDegrees: 45 });
  }
  function naturalDetails() {
    let seed = 2511;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const fixed = [...region.data.objects.filter((o) => o.kind !== 'tree'), ...active];
    const decor = [];
    for (let i = 0; i < 2600; i++) {
      const x = random() * 130 - 65,
        z = random() * 130 - 65,
        d = trailDistance(x, z),
        bank = Math.abs(x - 29.5);
      const wet = bank > 2.05 && bank < 4.5 && Math.abs(z - 10) > 4;
      const id = wet
        ? random() < 0.6
          ? 'Moss'
          : 'Stone'
        : d < 4.5
          ? random() < 0.65
            ? 'Grass'
            : 'Herb'
          : Math.hypot(x, z) < 23
            ? 'Grass'
            : random() < 0.27
              ? 'Bush'
              : random() < 0.45
                ? 'Fern'
                : 'Grass';
      const m = files.outdoors[id],
        s = (0.72 + 0.55 * random()) * (wet ? 0.42 : 1);
      const radius = (Math.hypot(m.xyz[0], m.xyz[2]) * s) / 2;
      if (d < 1.65 + radius || bank < 1.92 + radius || inPlot(x, z, radius) || (!wet && Math.hypot(x, z) < 7))
        continue;
      if (
        fixed.some(
          (t) =>
            Math.abs(t.x - x) < t.width / 2 + radius + 0.18 && Math.abs(t.z - z) < t.depth / 2 + radius + 0.18,
        )
      )
        continue;
      if (relief?.unstable?.(x, z, radius)) continue;
      if (decor.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.radius + radius + 0.15) ** 2)) continue;
      decor.push({ id, x, z, s, radius });
      if (decor.length >= 890) break;
    }
    if (relief?.experimentalRiver) {
      for (const t of decor) {
        const bank = Math.abs(t.x - 29.5);
        if (bank < 3.25) t.x += Math.sign(t.x-29.5)*(3.25-bank);
        if (bank < 4.5 && Math.sin(t.z*7) > .23) t.id = 'Fern';
        if (bank >= 4.5 && relief.slope(t.x,t.z) > 14 && trailDistance(t.x,t.z) > 2.2 && Math.cos(t.z*3) > .24) {
          t.id = t.x > 0 ? 'Moss' : 'Stone';
          t.s = .72 + .27 * Math.cos(t.x);
        }
      }
    }
    if (relief?.experimentalRiver) {
      for (let i = 0; i < 98; i++) {
        const z = -63 + i * 1.29;
        if (Math.abs(z - 10) < 3.6) continue;
        const sign = i % 2 ? 1 : -1;
        const x = relief.channel(z) + sign * (1.65 + .54 * Math.sin(i*2.85));
        decor.push({ x,z, id: i%3 ? 'Stone' : 'Moss', s:.29+.13*Math.sin(i), radius:.24 });
      }
    }
    state.decor = decor;
    return decor;
  }
  function stamp(points) {
    const tex = state.shade.value,
      ctx = tex.image.getContext('2d'),
      k = tex.image.width / (2 * extent);
    ctx.save();
    ctx.setTransform(k, 0, 0, k, k * extent, k * extent);
    ctx.globalCompositeOperation = 'lighten';
    for (const t of points) {
      const m = files.outdoors[t.id],
        w = t.width || m.xyz[0] * t.s,
        d = t.depth || m.xyz[2] * t.s;
      ctx.save();
      ctx.translate(t.x, t.z);
      ctx.scale(0.67 * w + 0.08, 0.67 * d + 0.08);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, t.radius ? '#005600' : '#009a00');
      g.addColorStop(1, '#000');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    ctx.restore();
    tex.needsUpdate = true;
  }
  async function placeEnvironment(load) {
    const details = forge ? items : [...items, ...naturalDetails()];
    stamp(details);
    await Promise.all(buildings.map((m) => makeCard(m, [{ x: m.x, z: m.z, s: m.s ?? 1 }], true)));
    for (const [id, m] of Object.entries(files.outdoors)) {
      const group = details.filter((t) => t.id === id);
      if (!group.length) continue;
      if (!m.live) {
        await makeCard(m, group, false);
        continue;
      }
      const gltf = await load(ambientPNG[id]);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        const geometry = obj.geometry.clone().applyMatrix4(obj.matrixWorld);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox,
          center = box.getCenter(new Vec());
        geometry.translate(-center.x, -box.min.y, -center.z);
        const scale = m.height / (box.max.y - box.min.y);
        geometry.scale(scale, scale, scale);
        const mesh = new Instances(geometry, obj.material, group.length);
        mesh.name = id;
        mesh.castShadow = mesh.receiveShadow = true;
        group.forEach((t, i) => {
          scratch.rotation.y = t.yaw || 0;
          scratch.scale.setScalar(t.s);
          scratch.position.set(t.x, ground(t.x, t.z) - 0.012, t.z);
          scratch.updateMatrix();
          mesh.setMatrixAt(i, scratch.matrix);
        });
        mesh.computeBoundingSphere();
        scene.add(mesh);
      });
    }
    scratch.rotation.set(0, 0, 0);
  }
  async function makeCard(m, points, house) {
    const pack = m.variants ? architecturePNG : ambientPNG;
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
    const shadow = new Instances(plane, caster(plane, { map: solar, alphaTest: 0.5 }).material, points.length);
    const card = new Instances(geo, mat, points.length);
    card.name = m.id;
    shadow.name = m.id + '_sun';
    card.frustumCulled = shadow.frustumCulled = false;
    shadow.castShadow = true;
    scene.add(card, shadow);
    const batch = {
      m,
      card,
      shadow,
      points: points.map((t) => {
        const matrix = scratch.matrix
          .clone()
          .makeScale(t.s, t.s, t.s)
          .setPosition(t.x, ground(t.x, t.z) - m.sink * t.s, t.z);
        return { matrix, x: t.x, z: t.z, r: t.s * Math.hypot(m.width, m.span) };
      }),
    };
    batches.push(batch);
    if (house) facades.push(batch);
  }
  function updateDetails(cam) {
    const p = cam.matrixWorldInverse.elements,
      w = cam.right / cam.zoom + 0.6,
      h = cam.top / cam.zoom + 0.6;
    for (const { card, shadow, points } of batches) {
      if (relief?.bare && ['Bush','Grass','Herb','Fern'].includes(card.name)) {
        card.count = shadow.count = 0;
        continue;
      }
      let n = 0;
      for (const t of points) {
        if (
          Math.abs(p[0] * t.x + p[8] * t.z + p[12]) > w + t.r ||
          Math.abs(p[1] * t.x + (relief ? p[5] * t.matrix.elements[13] : 0) + p[9] * t.z + p[13]) > h + t.r
        )
          continue;
        card.setMatrixAt(n, t.matrix);
        shadow.setMatrixAt(n, t.matrix);
        n++;
      }
      card.count = shadow.count = n;
      card.visible = n > 0;
      shadow.visible = n > 0 && ui.sun.checked;
      card.instanceMatrix.needsUpdate = shadow.instanceMatrix.needsUpdate = true;
    }
  }

  // Distances in metres. Sample the projected centreline and its shoulders,
  // so oblique trails and turns use the same criterion at every zoom.
  function corridors() {
    const samples = new Map(),
      occupied = new Map(),
      profiles = {};
    const entries = files.access.map((e) => [e.x, e.z]);
    const bin = (x, z) => Math.floor(x / 4) * 1024 + Math.floor(z / 4);
    function add(map, x, z, p) {
      const k = bin(x, z);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(p);
    }
    for (const path of state.paths)
      for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i - 1],
          dx = path[i][0] - x,
          dz = path[i][1] - z;
        const length = Math.hypot(dx, dz),
          count = Math.ceil(length / 0.32);
        if (!count) continue;
        for (let j = 0; j <= count; j++) {
          const u = x + (j * dx) / count,
            v = z + (j * dz) / count;
          add(samples, u, v, [u, v, (-dz / length) * 0.37, (dx / length) * 0.37]);
        }
      }
    for (const id of Object.keys(files.sun)) {
      const m = files.sprites[id + '_80'];
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.canvas.width = ctx.canvas.height = 96;
      ctx.drawImage(parts.get(id)[0].material.uniforms.rgb.value.image, 0, 0, 96, 96);
      const a = ctx.getImageData(0, 0, 96, 96).data;
      profiles[id] = (dx, dz, h) => {
        const u = Math.floor(96 * (0.5 + ((((dx - dz) / Math.SQRT2) * m.height) / h - m.cx) / m.width));
        const v = Math.floor(
          96 * (0.5 + ((((dx + dz) / Math.sqrt(6)) * m.height) / h + m.cy - 0.008 * m.height) / m.span),
        );
        return u >= 0 && u < 96 && v >= 0 && v < 96 && a[(v * 96 + u) * 4 + 3] > 86;
      };
    }
    function nearby(map, x, z, r, hit) {
      for (let u = x - r; u <= x + r + 4; u += 4)
        for (let v = z - r; v <= z + r + 4; v += 4) if (map.get(bin(u, v))?.some(hit)) return true;
      return false;
    }
    function available(t, x, z) {
      const r = t.width / Math.SQRT2,
        h = t.meters;
      if (relief?.unstable?.(x, z, r)) return false;
      if (relief?.experimentalRiver && (Math.abs(x-29.5) < 3.1+r ||
          (x > 27 && x < 39 && z > 0 && z < 20 && (h > 3 || x < 34)))) return false;
      if (Math.max(Math.abs(x), Math.abs(z)) > extent - 0.3 || Math.abs(x - 29.5) < 2.2 + r || inPlot(x, z, r))
        return false;
      if (
        region.data.objects.some(
          (b) =>
            b.kind !== 'tree' &&
            Math.abs(x - b.x) < b.width / 2 + r + 0.25 &&
            Math.abs(z - b.z) < b.depth / 2 + r + 0.25,
        )
      )
        return false;
      if (nearby(occupied, x, z, 2, (q) => Math.hypot(q.x - x, q.z - z) < 0.72 + r + q.width * 0.5))
        return false;
      const lol = profiles['lol' + (h < 2.8 ? 3 : h < 5.9 ? 2 : t.angle > 3.14 ? 1 : 0)];
      const ph = profiles['ph' + Math.floor((4 * t.angle) / 6.283)];
      // A vertical metre projects like a -1 m shift on both ground axes.
      for (const [u, v] of entries) {
        if (Math.hypot(x - u, z - v) < 2.25 + r) return false;
        if (x + z < u + v || Math.hypot(x - u, z - v) > h * 1.6 + 4) continue;
        for (let y = 0; y < 2.5; y += 0.27)
          for (let side = -0.6; side <= 0.61; side += 0.2) {
            const dx = u - x - y + side,
              dz = v - z - y - side;
            if (lol(dx, dz, h) || ph(dx, dz, h)) return false;
          }
      }
      return !nearby(samples, x, z, 1.55 * h + 2, ([u, v, a, b]) => {
        const dx = u - x,
          dz = v - z;
        if (Math.hypot(dx, dz) < 1.56 + r) return true;
        if (dx + dz > 0) return false;
        const lift = relief ? ground(x,z) - ground(u,v) : 0;
        const cover = (i, j) => lol(i+lift, j+lift, h) || ph(i+lift, j+lift, h);
        return cover(dx, dz) || (cover(dx + a, dz + b) && cover(dx - a, dz - b));
      });
    }
    state.relocated = state.unplaced = 0;
    return (t) => {
      for (let i = 0; i < 168; i++) {
        const angle = t.angle + i * 2.39996,
          r = i ? 1.18 * Math.sqrt(i) : 0;
        const x = t.x + r * Math.cos(angle),
          z = t.z + r * Math.sin(angle);
        if (!available(t, x, z)) continue;
        if (i) state.relocated++;
        t.x = x;
        t.z = z;
        add(occupied, x, z, t);
        return true;
      }
      state.unplaced++;
      return false;
    };
  }

  const panel = document.createElement('details');
  panel.id = 'pinelab';
  panel.open = true;
  panel.innerHTML = `<style>
#pinelab{position:fixed;z-index:99;right:14px;top:78px;width:244px;padding:12px 15px;background:#14211ff2;border:1px solid #c4ac7866;border-radius:9px;color:#eee6d5;font:13px/1.45 system-ui;box-shadow:0 6px 26px #0004;max-height:calc(100vh - 145px);overflow:auto}
#pinelab summary{color:#ffdc92;font:bold 17px Georgia;cursor:pointer}
#pinelab label{display:flex;align-items:center;justify-content:space-between;margin:6px 0}
#pinelab select,#pinelab button{background:#293634;color:inherit;border:1px solid #ffffff30;padding:4px;border-radius:4px;max-width:150px}
#pinelab button{width:auto;height:auto;display:inline-block;font:inherit;padding:3px 7px;cursor:pointer}
#pinelab input{accent-color:#dfa952}
#pinelab output{display:block;border-top:1px solid #ffffff24;margin-top:8px;padding-top:7px;color:#c6d6cd;font-size:12px;font-variant-numeric:tabular-nums}
#pinelab:not([open]){width:auto}
</style><summary>Pinávia · M2.5.11</summary>
<label>LOLIPOP / Poly Haven <span id="ratio">80 / 20 %</span></label>
<input id="mix" type="range" min="0" max="100" step="1" value="80" style="width:100%" aria-label="Porcentagem LOLIPOP">
<label>Copas<select id="tech"><option value="alpha" selected>Recorte solar</option><option value="ground">Máscara no chão</option><option value="tiers">Ramos 3D</option></select></label>
<label>Estruturas<select id="mode"><option value="A">A · Plano</option><option value="B" selected>B · Profundidade</option></select></label>
<label>Saturação C <span id="chromaText"></span><input id="chroma" type="range" min="0" max="36" value="22"></label>
<label>Detalhe<select id="res"><option value="64">64 px/m</option><option value="80">80 px/m</option><option value="96" selected>96 px/m</option></select></label>
<label>AO das estruturas<input id="foundation" type="checkbox" checked></label>
<label>Força <span id="strengthText"></span><input id="strength" type="range" min="0" max="100" value="100"></label>
<label>Raio <span id="reachText"></span><input id="reach" type="range" min="12" max="95" value="95"></label>
<label>Ver profundidade<input type="checkbox" id="debugZ"></label>
<label>Grade<select id="grid"><option value="0">Desligada</option><option value="64">64 px/m</option><option value="80" selected>80 px/m</option><option value="96">96 px/m</option></select></label>

<label>Zoom<input id="zoomLab" type="range" min=".7" max="1.8" step=".1" value=".8"></label>
<label>AO Timberstone<input type="checkbox" id="ao" checked></label>
<label>Sombras projetadas<input type="checkbox" id="sun" checked></label>
<label>Contato<input type="checkbox" id="contact" checked></label>
<label>Colisores<input type="checkbox" id="boxes"></label>
<button id="hut">Casa</button> <button id="hall">Sobrado</button> <button id="shop">Casa 04</button> <button id="watch">Torre</button><br>
<button id="dense">Mata</button> <button id="grove">Bosque</button> <button id="village">Vila</button> <button id="house">Timberstone</button> <button id="market">Praça</button>
<button id="lookout">Vista da torre</button>
<button id="chapel">Capela</button> <button id="home3">Casa 03</button> <button id="smith">Ferraria</button> <button id="inn">Taverna</button><output>Carregando Pinávia…</output>
<small>L · ocultar painel &nbsp; M · mapa<br>
<a style="color:#dfc99a" href="https://sketchfab.com/3d-models/realistic-fir-trees-pack-lods-gameready-f58e8b6d733e4b0586e5b7db847b89e7" target="_blank" rel="noopener">Realistic fir trees pack (LODS, gameready)</a> · LOLIPOP · <a style="color:#dfc99a" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>Escala, implantação, materiais e iluminação adaptados<br>Medieval 50 · Agent On Air · CC0<br><a style="color:#dfc99a" href="https://sketchfab.com/3d-models/modular-wooden-carts-af74acbb85754446a5637fe323810876">Modular Wooden Carts</a> · Dominik Biały · CC BY 4.0 · escala e projeção adaptadas</small>`;
  panel.hidden = true;
  if (!forge && import.meta.env.DEV) document.body.append(panel);
  const ui = Object.fromEntries([...panel.querySelectorAll('[id]')].map((el) => [el.id, el]));
  const report = panel.querySelector('output');
  let renderer,
    scene,
    camera,
    light,
    hero,
    region,
    reset,
    guide,
    all,
    active,
    ready = false,
    extent;
  const scratch = new Group(),
    parts = new Map(),
    buckets = new Map(),
    homes = [],
    models = [];
  const fract = (x) => x - Math.floor(x);

  function sprites(world, assets, data, size, list, point) {
    extent = size;

    active = all = list.filter((t) => !t.building && !t.small);
  }
  function configureMap(spawn) {
    if (forge) {
      state.nav = region.navigation;
      state.active = active;
      reset(state.nav, region.spawn);
      return;
    }
    active = all;
    const terrain = relief?.experimentalRiver
      ? { ...region.data, objects: region.data.objects.filter(o => o.kind !== 'water') }
      : region.data;
    const { objects, trunks, nav } = villageNavigation(terrain, active, relief?.blocks);
    state.nav = nav;
    state.active = active;
    const point = spawn || {
      x: hero.position.x,
      z: hero.position.z,
      headingDegrees: (hero.rotation.y * 180) / Math.PI,
    };
    const fallback = relief && !nav.isWalkable(point) ? nav.route(start, point)?.at(-1) : null;
    reset(nav, nav.isWalkable(point) ? point : fallback ? { ...fallback, headingDegrees: 45 } : clearing);
    state.refreshMap?.();
    if (!import.meta.env.DEV) return;
    if (guide) {
      scene.remove(guide);
      guide.dispose();
      guide.geometry.dispose();
      guide.material.dispose();
    }
    const blocks = [
      ...objects.filter((t) => ['house', 'tower', 'prop', 'well', 'fence'].includes(t.kind)),
      ...trunks,
    ];
    guide = new Instances(
      new Box(),
      new Basic({ color: 0xffc158, wireframe: true, depthTest: false }),
      blocks.length,
    );
    blocks.forEach((t, i) => {
      scratch.scale.set(t.width, 0.32, t.depth);
      scratch.position.set(t.x, 0.17, t.z);
      scratch.updateMatrix();
      guide.setMatrixAt(i, scratch.matrix);
    });
    guide.renderOrder = 999;
    scene.add(guide);
  }

  const ao = { value: 1 };
  async function raster(url, srgb) {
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
  async function card(id) {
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
  // Projection from light space for sun=(-24,31,18), independent of the game camera.
  const L = Math.hypot(30, 31),
    rise = 31 / L,
    run = 30 / L;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4096;
  const canopy = new Texture(canvas);
  canopy.flipY = false;
  canopy.generateMipmaps = false;
  canopy.minFilter = canopy.magFilter = 1006;
  state.canopy = { value: canopy };
  state.weight = { value: 0 };
  const shadowTextures = {},
    threshold = { value: 0.38 };
  let lastMix = -1,
    painted = -1;
  function caster(geo, options = {}) {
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
  function branches(radius, foot) {
    const points = [],
      idx = [];
    function triangle(a, b, c) {
      const i = points.length / 3;
      points.push(...a, ...b, ...c);
      idx.push(i, i + 1, i + 2);
    }
    for (let k = 0; k < 7; k++) {
      const base = foot + ((1 - foot) * k) / 7,
        r = radius * (1 - 0.12 * k);
      for (let j = 0; j < 9; j++) {
        const a = j * 0.698 + k * 1.9,
          rr = r * (0.77 + 0.23 * Math.sin(11 * j + 37 * k));
        const edge = (t, s, y) => [rr * s * Math.cos(t), y, rr * s * Math.sin(t)];
        const tip = edge(a, 1, base - 0.035);
        for (const s of [-1, 1])
          triangle([0, Math.min(1, base + 0.22), 0], tip, edge(a + s * 0.31, 0.71, base + 0.018));
      }
    }
    for (let i = 0; i < 5; i++) {
      const p = (j, y) => [0.016 * Math.cos(1.257 * j), y, 0.016 * Math.sin(1.257 * j)];
      triangle(p(i, 0), p(i + 1, 0), p(i, 0.75));
      triangle(p(i, 0.75), p(i + 1, 0), p(i + 1, 0.75));
    }
    const g = new Plane();
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    g.setIndex(idx);
    return caster(g);
  }
  function alphaCaster(id, map) {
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
  async function loadForest() {
    await Promise.all(
      Object.keys(files.sun).map(async (id) => {
        const [tree, tex] = await Promise.all([card(id + '_80'), raster(files.sun[id].image, false)]);
        shadowTextures[id] = tex;
        const pine = id.startsWith('ph2') || id.startsWith('ph3');
        const cut = alphaCaster(id, tex);
        const tiers = branches(pine ? 0.155 : Math.min(0.32, files.sun[id].w * 0.35), pine ? 0.41 : 0.14);
        parts.set(id, [tree, tiers, cut]);
      }),
    );
    models.push(...files.dimensions.map(([height, rx, rz, sink]) => ({ height, rx, rz, sink })));
  }
  function mixForest() {
    const ratio = +ui.mix.value;
    ui.ratio.textContent = ratio + ' / ' + (100 - ratio) + ' %';
    if (lastMix !== ratio) {
      lastMix = ratio;
      let n = 0;
      for (const t of all) {
        const lol = forge ? t.asset.startsWith('lol') : t.rank < Math.round((all.length * ratio) / 100);
        if (lol) n++;
        t.key = lol
          ? 'lol' + (t.meters < 2.8 ? 3 : t.meters < 5.9 ? 2 : t.angle > 3.14 ? 1 : 0)
          : 'ph' + Math.floor((4 * t.angle) / 6.283);
        if (forge) t.key = t.asset;
        const seed = t.angle / 6.283;
        t.tint.setRGB(0.86 + 0.21 * seed, 0.92 + 0.13 * seed, 0.96 + 0.15 * (1 - seed));
        if (lol) t.tint.multiplyScalar(1.11);
        else t.tint.multiply(new Color().setRGB(0.96, 1.035, 1.065));
      }
      state.mix = [n, all.length - n];
    }
    const maskMode = ui.tech.value === 'ground' && ui.sun.checked;
    state.weight.value = maskMode && !relief?.bare ? 0.83 : 0;
    if (maskMode && painted !== ratio) {
      // Composite by maximum opacity. Rebuild only on distribution changes.
      const ctx = canvas.getContext('2d', { alpha: false }),
        k = canvas.width / (2 * extent);
      ctx.resetTransform();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, 4096, 4096);
      ctx.globalCompositeOperation = 'lighten';
      for (const t of all) {
        const m = files.sun[t.key],
          s = k * t.meters;
        const a = m.x - m.w / 2,
          b = (m.y + m.h / 2 - 0.008 * run) / rise;
        ctx.setTransform(
          0.6 * s,
          0.8 * s,
          (-0.8 * s) / rise,
          (0.6 * s) / rise,
          (t.x + extent) * k + s * (0.6 * a + 0.8 * b),
          (t.z + extent) * k + s * (0.8 * a - 0.6 * b),
        );
        ctx.drawImage(shadowTextures[t.key].image, 0, 0, m.w, m.h);
      }
      canopy.needsUpdate = true;
      painted = ratio;
    }
  }
  function prepareTrees() {
    const template = new Box();
    template.computeBoundingBox();
    template.boundingBox.min.set(-0.7, -0.05, -0.7);
    template.boundingBox.max.set(0.7, 1.1, 0.7);
    for (const [i, t] of all.entries()) {
      t.box = template.boundingBox;
      t.random = fract(Math.sin(t.x * 87.11 + t.z * 13.37 + i * 1.31) * 9348);
      t.solarMatrix = t.transform.clone().makeScale(t.meters, t.meters, t.meters).setPosition(t.x, t.y, t.z);
    }
    [...all].sort((a, b) => a.random - b.random).forEach((t, i) => (t.rank = i));
    template.dispose();
  }

  function plant() {
    const canvas = state.shade.value.image,
      ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(canvas.width / (extent * 2), canvas.height / (extent * 2));
    ctx.translate(extent, extent);
    ctx.globalCompositeOperation = 'lighten';
    const place = forge ? () => true : corridors(),
      kept = [];
    for (const [i, t] of all.entries()) {
      const seed = fract(Math.sin(i * 12.87 + 8) * 3981);
      const r = fract(Math.sin(t.x * 34.1 + t.z * 18.67) * 8391) + 0.09 * Math.sin(t.x * 0.27 + t.z * 0.4);
      const trail = trailDistance(t.x, t.z);
      const opening = Math.hypot(t.x + 40, t.z + 27) < 6 || Math.hypot(t.x - 14, t.z - 12) < 4;
      const facade =
        Math.hypot(t.x - 22, t.z + 0.9) < 4 ||
        Math.hypot(t.x - 21, t.z - 29) < 4 ||
        layout.some(([, x, z, w, d]) => {
          const dz = t.z - z - d / 2;
          return dz > 0 && dz < 9 && Math.abs(t.x - x - dz) < w * 0.6;
        });
      const riparian = relief?.experimentalRiver && ((t.x > 25 && t.x < 42 && t.z > -6 && t.z < 24) ||
        (t.x > -44 && t.x < -31 && t.z > -32 && t.z < -18));
      const small = r < 0.095 || opening || facade || riparian,
        adult = !small && r > 0.52 && trail > 3.2;
      t.tint = new Color().setRGB(0.86 + 0.21 * seed, 0.92 + 0.13 * seed, 0.96 + 0.15 * (1 - seed));
      t.idFir = (small ? 6 : adult ? 0 : 3) + (i % 3);
      const m = models[t.idFir];
      t.meters = m.height * (small ? 1 + seed * 0.9 : adult ? 0.94 + seed * 0.48 : 1 + seed * 0.46);
      if (forge) t.meters = t.height;
      t.angle = forge ? 0 : seed * 6.283;
      t.last = -1;
      const x = m.rx * t.meters,
        z = m.rz * t.meters;
      if (!forge) t.width = t.depth = Math.max(0.18, 2 * Math.max(x, z));
      if (!place(t)) continue;
      t.y = ground(t.x, t.z);
      kept.push(t);
      scratch.position.set(t.x, t.y, t.z);
      scratch.rotation.y = t.angle;
      scratch.scale.setScalar(t.meters);
      scratch.updateMatrix();
      t.transform = scratch.matrix.clone();
      t.box = m.bounds;
      ctx.save();
      ctx.translate(t.x, t.z);
      ctx.rotate(-t.angle);
      ctx.scale(x * 3.5 + 0.13, z * 3 + 0.12);
      const g = ctx.createRadialGradient(0, 0, 0, 0.08, -0.06, 1);
      g.addColorStop(0, '#009000');
      g.addColorStop(0.35, '#005000');
      g.addColorStop(1, '#000');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2.2, 2.2);
      ctx.rotate(1.2);
      ctx.scale(1.22, 0.57);
      ctx.fillRect(-1, -1, 2.2, 2.2);
      ctx.restore();
    }
    active = all = kept;
    for (const [id, x, z, w, d] of forge ? [] : layout) {
      if (id !== 'Cottage') continue;
      for (let i = 12; i >= 0; i--) {
        const b = i * 0.06;
        ctx.fillStyle = 'rgb(0,' + Math.round(119 * (1 - i / 13) ** 2) + ',0)';
        ctx.fillRect(x - w / 2 - b, z - d / 2 - b, w + 2 * b, d + 2 * b);
      }
    }
    scratch.rotation.set(0, 0, 0);
    ctx.restore();
    state.shade.value.needsUpdate = true;
  }
  const viewModel = scratch.matrix.clone();
  const boxPoint = new Vec(),
    sunEnd = new Vec(),
    limit = new Vec();
  function intersects(t, cam) {
    let l = Infinity,
      b = l,
      n = l,
      r = -l,
      u = -l,
      f = -l;
    const { min, max } = t.box;
    viewModel.multiplyMatrices(cam.matrixWorldInverse, t.transform);
    for (let i = 0; i < 8; i++) {
      boxPoint.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(viewModel);
      l = Math.min(l, boxPoint.x);
      r = Math.max(r, boxPoint.x);
      b = Math.min(b, boxPoint.y);
      u = Math.max(u, boxPoint.y);
      n = Math.min(n, -boxPoint.z);
      f = Math.max(f, -boxPoint.z);
    }
    const pad = 0.32;
    const x0 = cam.left / cam.zoom - pad,
      x1 = cam.right / cam.zoom + pad;
    const y0 = cam.bottom / cam.zoom - pad,
      y1 = cam.top / cam.zoom + pad;
    if (n <= cam.far && f >= cam.near && r >= x0 && l <= x1 && u >= y0 && b <= y1) return 1;
    if (!light.castShadow) return 0;
    // Extrude the box along sunlight all the way to the ground.
    const h = max.y * t.meters + (relief ? Math.max(0, t.y - relief.min) : 0);
    return r + Math.max(0, sunEnd.x * h) >= x0 &&
      l + Math.min(0, sunEnd.x * h) <= x1 &&
      u + Math.max(0, sunEnd.y * h) >= y0 &&
      b + Math.min(0, sunEnd.y * h) <= y1
      ? 2
      : 0;
  }

  let dirty = true,
    priorZoom = 0;
  function update(cam) {
    if (!dirty && limit.equals(cam.position) && priorZoom === camera.zoom) return;
    updateDetails(cam);
    limit.copy(cam.position);
    priorZoom = camera.zoom;
    dirty = false;
    sunEnd.copy(light.target.position).sub(light.position);
    sunEnd.multiplyScalar(-1 / sunEnd.y).applyQuaternion(scratch.quaternion.copy(cam.quaternion).invert());
    const groups = new Map(),
      counts = [0, 0, 0],
      visible = [];
    for (const t of relief?.bare ? [] : active) {
      const hit = intersects(t, cam);
      if (!hit) continue;
      if (hit === 1) visible.push(t);
      const key = t.key;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
      counts[key.startsWith('lol') ? 0 : 1]++;
    }
    for (const mesh of buckets.values()) mesh.visible = false;
    for (const [key, trees] of groups)
      for (const src of parts.get(key)) {
        if (src.proxy && (!ui.sun.checked || ui.tech.value !== (src.solar ? 'alpha' : 'tiers'))) continue;
        let mesh = buckets.get(src);
        if (!mesh || mesh.instanceMatrix.count < trees.length) {
          if (mesh) {
            scene.remove(mesh);
            mesh.dispose();
          }
          mesh = new Instances(
            src.geometry,
            src.material,
            Math.max(16, 2 ** Math.ceil(Math.log2(trees.length))),
          );
          mesh.castShadow = !!src.proxy;
          mesh.receiveShadow = false;
          buckets.set(src, mesh);
          scene.add(mesh);
        }
        mesh.frustumCulled = false;
        mesh.visible = true;
        mesh.count = trees.length;
        trees.forEach((t, i) => {
          mesh.setMatrixAt(i, src.solar ? t.solarMatrix : t.transform);
          mesh.setColorAt(i, t.tint);
        });
        mesh.instanceColor.needsUpdate = true;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
      }
    state.visible = visible;
    state.lods = counts;
  }
  function change() {
    if (guide) guide.visible = ui.boxes.checked;
    state.contact.value = +ui.contact.checked;
    state.cast.value = +ui.sun.checked;
    light.castShadow = ui.sun.checked;
    ao.value = +ui.ao.checked;
    applyPalette();
    mixForest();
    dirty = true;
  }
  async function init(data, restart, setZoom) {
    region = data;
    reset = restart;
    const load = (src) => new Loader().loadAsync(src);
    await Promise.all([forge ? loadContact() : loadVillage(load), loadForest()]);
    plant();
    prepareTrees();
    await placeEnvironment(load);
    configureMap(relief?.spawn ?? start);
    relief?.connect(state.nav, reset, hero, camera, () => { mixForest(); dirty = true; });
    window.addEventListener('resize', () => {
      dirty = true;
    });
    panel.onchange = (e) => {
      e.target.blur();
      change();
    };
    ui.mix.oninput = () => (ui.ratio.textContent = ui.mix.value + ' / ' + (100 - ui.mix.value) + ' %');
    ui.zoomLab.oninput = () => setZoom(+ui.zoomLab.value);
    ui.grove.onclick = () => reset(state.nav, clearing);
    ui.village.onclick = () => reset(state.nav, { x: 0.4, z: 0.3, headingDegrees: 42 });
    ui.house.onclick = () => reset(state.nav, start);
    ui.market.onclick = () => reset(state.nav, { x: 18, z: 0.5, headingDegrees: 0 });
    if (import.meta.env.DEV)
      window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyL' && !e.repeat) panel.hidden = !panel.hidden;
      });
    Object.assign(state, {
      ui,
      scene,
      hero,
      light,
      camera,
      renderer,
      region,
      reset,
      parts,
      homes,
      change,
      all,
      buckets,
      models,
      transitions: 0,
    });
    setZoom(relief?.zoom ?? 0.8);
    change();
    if (import.meta.env.DEV) window.forest = state;
    ready = true;
  }
  const screen = new Scene(),
    screenCam = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const copy = new Basic({ depthTest: false, depthWrite: false });
  const quad = new Mesh(new Plane(2, 2), copy);
  quad.position.z = -1;
  screen.add(quad);
  let rt,
    ortho,
    prev = 0,
    last = 0,
    frames = [],
    loadTime = 0;
  const pivot = new Vec();
  function draw(r, world, cam, sun, avatar) {
    renderer = r;
    scene = world;
    camera = cam;
    light = sun;
    hero = avatar;
    if (!ready) {
      r.render(world, cam);
      return;
    }
    r.info.autoReset = false;
    r.info.reset();
    cam.updateMatrixWorld();
    const grid = +ui.grid.value;
    let view = cam,
      w = r.domElement.width,
      h = r.domElement.height;
    if (grid) {
      const half = (cam.right - cam.left) / 2 / cam.zoom,
        top = cam.top / cam.zoom;
      w = 2 * Math.ceil((half + 0.25) * grid);
      h = 2 * Math.ceil((top + 0.25) * grid);
      if (!rt) {
        rt = new Target(w, h, { magFilter: NearestFilter, minFilter: 1008, generateMipmaps: true });
        rt.texture.generateMipmaps = true;
        ortho = cam.clone();
        copy.map = rt.texture;
      }
      rt.setSize(w, h);
      pivot.set(0, 0, 0).applyMatrix4(cam.matrixWorldInverse);
      const x = pivot.x - Math.round(pivot.x * grid) / grid,
        y = pivot.y - Math.round(pivot.y * grid) / grid;
      const a = w / (2 * grid),
        b = h / (2 * grid);
      Object.assign(ortho, {
        zoom: 1,
        left: x - a,
        right: x + a,
        bottom: y - b,
        top: y + b,
        near: cam.near,
        far: cam.far,
      });
      ortho.position.copy(cam.position);
      ortho.quaternion.copy(cam.quaternion);
      ortho.updateProjectionMatrix();
      ortho.updateMatrixWorld();
      quad.scale.set(a / half, b / top, 1);
      quad.position.set(x / half, y / top, -1);
      view = ortho;
    }
    const then = performance.now();
    update(view);
    state.updateMillis = performance.now() - then;
    r.setRenderTarget(grid ? rt : null);
    r.render(world, view);
    if (grid) {
      r.setRenderTarget(null);
      r.render(screen, screenCam);
    }
    state.ppm = grid;
    state.view = view;
    state.rt = rt;
    const now = performance.now();
    state.renderMS = now - then;
    if (!loadTime) loadTime = now;
    if (prev) frames.push(now - prev);
    prev = now;
    if (now - last < 650 || !frames.length) return;
    last = now;
    if (document.activeElement !== ui.zoomLab) ui.zoomLab.value = cam.zoom;
    const mean = frames.reduce((a, b) => a + b, 0) / frames.length;
    const p95 = frames.sort((a, b) => a - b)[Math.floor(0.95 * frames.length)];
    frames = [];
    const { calls, triangles } = r.info.render;
    state.stats = { mean, p95, calls, triangles, textures: r.info.memory.textures, loadTime };
    relief?.update(avatar.position, state.stats);
    report.innerHTML = `${(1000 / mean).toFixed(1)} FPS · ${mean.toFixed(1)} ms · P95 ${p95.toFixed(1)} ms<br>
  ${triangles.toLocaleString('pt-BR')} tri · ${calls} chamadas · ${r.info.memory.textures} texturas<br>
  ${state.visible.length} árvores em quadro · carga ${(loadTime / 1000).toFixed(2)} s<br>
  LOLIPOP / Poly Haven · ${state.mix.join(' / ')}`;
  }
  return state;
}
