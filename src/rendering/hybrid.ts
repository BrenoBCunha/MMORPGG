import {
  CanvasTexture, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4,
  Mesh, MeshBasicMaterial, MultiplyBlending, NearestFilter, NearestMipmapLinearFilter, PlaneGeometry,
  SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from 'three';
import { hybrid, placements, species, stations, type Species } from '../data/regions/hybrid.ts';
import type { PositionXZ } from '../simulation/navigation.ts';
import './hybrid.css';

type Frame = { size: [number, number]; pivot: [number, number]; mpp: number };
type Asset = {
  frame: Frame & { basis: number[][] };
  variants: Record<string, { size: number[] }>;
  shadow: Frame;
};
type Catalog = Record<Species, Asset>;
type Batch = InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
const root = '/local-assets/sprites/';

function release(batch: Batch) {
  batch.removeFromParent();
  batch.material.map?.dispose();
  batch.material.dispose();
  batch.geometry.dispose();
  batch.dispose();
}

// A base da câmera gravada no Blender converte deslocamentos XZ em pixels
// na máscara. Invertemos a projeção sobre Y=0 para compor um único mapa.
async function shadows(catalog: Catalog) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'lighten';
  const ppm = canvas.width / (hybrid.halfSize * 2);
  await Promise.all(species.map(async key => {
    const img = new Image();
    img.src = root + key + '/shadow.png';
    await img.decode();
    const { shadow, frame } = catalog[key];
    const [a, b] = frame.basis;
    const transform = new DOMMatrix([a![0]!, -a![1]!, -b![0]!, b![1]!, 0, 0]).inverse();
    for (const [x, z] of placements[key]) {
      ctx.setTransform(ppm, 0, 0, ppm, (x + hybrid.halfSize) * ppm, (z + hybrid.halfSize) * ppm);
      ctx.transform(transform.a, transform.b, transform.c, transform.d, 0, 0);
      ctx.scale(shadow.mpp, shadow.mpp);
      ctx.drawImage(img, -shadow.pivot[0], -shadow.pivot[1]);
    }
  }));
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.64;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const shadow = new Mesh(new PlaneGeometry(hybrid.halfSize * 2, hybrid.halfSize * 2),
    new MeshBasicMaterial({ map, blending: MultiplyBlending, premultipliedAlpha: true,
      depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  return shadow;
}

function filter(map: Texture, linear: boolean) {
  map.magFilter = linear ? LinearFilter : NearestFilter;
  map.minFilter = linear ? LinearMipmapLinearFilter : NearestMipmapLinearFilter;
  map.needsUpdate = true;
}

export async function createHybrid(move: (p: PositionXZ) => boolean) {
  const response = await fetch(root + 'catalog.json');
  if (!response.ok) throw new Error('Catálogo local de sprites ausente.');
  const catalog: Catalog = await response.json();
  const group = new Group();
  const shadow = await shadows(catalog);
  const loader = new TextureLoader();
  const panel = document.createElement('details');
  panel.className = 'hybrid panel';
  panel.open = false;
  panel.innerHTML = `<summary>Sprites · filtros e rota</summary>
    <label>Sprites <select id="sprite-size">
      <option value="0">512 / 256 px</option><option>256</option><option>512</option>
      <option>1024</option><option>2048</option></select></label>
    <label>Filtro <select id="sprite-filter"><option value="linear">Linear + mipmaps</option>
      <option value="nearest">Nearest</option></select></label>
    <label>Destino <select id="station"><option value="">Ir ao ponto…</option></select></label>
    <output>Carregando…</output><small>Planta provisória</small>`;
  const size = panel.querySelector<HTMLSelectElement>('#sprite-size')!;
  const sampling = panel.querySelector<HTMLSelectElement>('#sprite-filter')!;
  const station = panel.querySelector<HTMLSelectElement>('#station')!;
  const status = panel.querySelector('output')!;
  for (const p of stations) station.add(new Option(p.id + ' · ' + p.x + ', ' + p.z, p.id));
  station.onchange = () => {
    const p = stations.find(s => s.id === station.value);
    if (p) move(p);
    station.value = '';
    station.blur();
  };
  let batches: Batch[] = [];
  let generation = 0;
  function samplingChanged() {
    for (const batch of batches) filter(batch.material.map!, sampling.value === 'linear');
    sampling.blur();
  }
  async function update() {
    const version = ++generation;
    panel.dataset.ready = 'false';
    status.textContent = 'Carregando…';
    const next = await Promise.allSettled(species.map(async key => {
      const { frame, variants } = catalog[key];
      const requested = Number(size.value) || (key === 'Fern' || key === 'Grass' ? 256 : 512);
      const side = Math.max(...Object.keys(variants).map(Number).filter(n => n <= requested));
      const map = await loader.loadAsync(root + key + '/' + side + '.png');
      map.colorSpace = SRGBColorSpace;
      const [w, h] = frame.size;
      const [u, v] = frame.pivot;
      const geometry = new PlaneGeometry(w * frame.mpp, h * frame.mpp);
      geometry.translate((w / 2 - u) * frame.mpp, (v - h / 2) * frame.mpp, 0);
      const material = new MeshBasicMaterial({
        map, alphaTest: 0.33, alphaToCoverage: true, toneMapped: false, fog: false,
      });
      const batch = new InstancedMesh(geometry, material, placements[key].length);
      batch.name = key;
      batch.userData.side = side;
      const matrix = new Matrix4().lookAt(cameraOffset, new Vector3(), new Vector3(0, 1, 0));
      placements[key].forEach(([x, z], i) => batch.setMatrixAt(i, matrix.setPosition(x, 0, z)));
      return batch;
    }));
    const loaded = next.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (version !== generation || loaded.length !== species.length) {
      loaded.forEach(release);
      if (version === generation) {
        panel.open = true;
        status.textContent = 'Falha ao carregar PNGs locais.';
      }
      return;
    }
    batches.forEach(release);
    batches = loaded;
    samplingChanged();
    group.add(...batches);
    status.textContent = 'Casas e pinheiros ' + batches[0]!.userData.side +
      ' · Vegetação ' + batches.slice(4).map(b => b.userData.side).join(' / ');
    panel.dataset.ready = 'true';
    size.blur();
  }
  const cameraOffset = new Vector3();
  return {
    group, shadow,
    mount(offset: Vector3) {
      cameraOffset.copy(offset);
      size.onchange = update;
      sampling.onchange = samplingChanged;
      document.body.append(panel);
      void update();
    },
    dispose() {
      generation++;
      panel.remove();
      batches.forEach(release);
      group.removeFromParent();
      shadow.removeFromParent();
      shadow.material.map!.dispose();
      shadow.material.dispose();
      shadow.geometry.dispose();
    },
  };
}
