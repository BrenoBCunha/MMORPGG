import { Vector3, Mesh, MeshBasicMaterial, PlaneGeometry, Float32BufferAttribute, Color } from 'three';
import { villageRelief, channel } from '../data/regions/relief.js';
import './relief-lab.css';

import { riverMaterials, paintBanks, addRiver } from './river.js';

export async function createLab(params) {
  const mode = /^[OABC]$/.test(params.get('modo')) ? params.get('modo') : 'B';
  const limit = Math.max(10, Math.min(60, Number(params.get('limite')) || 35));
  const field = villageRelief(mode, limit);
  const maps = await riverMaterials();
  const water = {
    crossMap: maps.crossMap,
    flowNormal: maps.flowNormal,
    pattern: { value: 0 },
    speed: { value: 0.68 },
    clarity: { value: 0.55 },
    ripple: { value: 0.72 },
  };
  const panel = document.createElement('details');
  panel.id = 'relief';
  panel.open = innerWidth > 700;
  panel.innerHTML = `
    <summary>Pinávia · M2.6.1-R</summary>
    <label>Perfil <select id="profile">
      <option value="O">Original</option><option value="A">A · Suave · 6 m</option>
      <option value="B">B · Moderado · 12 m</option><option value="C">C · Acentuado · 20 m</option>
    </select></label>
    <label>Limite (°) <input type="number" min="10" max="60" value="${limit}"></label>
    <label>Camada <select id="overlay">
      <option>Natural</option><option>Malha · 1 m</option><option>Altitudes</option><option>Bloqueios</option>
    </select></label>
    <small></small>
    <nav><button>Vila</button><button>Colina</button><button>Encosta</button><button>Margem</button><button>Ponte</button></nav>
    <label>Câmera <select id="view"><option>Seguir</option><option>Fixa</option><option>Lateral</option></select></label>
    <label>Ocultar vegetação <input type="checkbox" id="bare"></label>
    <fieldset><legend>Rio</legend>
      <label>Água <select id="water"><option>Experimental</option><option>Original</option></select></label>
      <label>Normal <select id="pattern"><option>Combinada</option><option>Water 001</option><option>Water 002</option></select></label>
      <label>Leito <select id="bed"><option>Misto</option><option>River Small Rocks</option><option>Ganges Pebbles</option><option>Gravel 035</option></select></label>
      <label>Correnteza <input type="range" id="speed" min="0" max="1.8" step=".01" value=".68"></label>
      <label>Transparência <input type="range" id="clarity" min="0" max="1" step=".01" value=".55"></label>
      <label>Ondas <input type="range" id="ripple" min="0" max="1.5" step=".01" value=".72"></label>
    </fieldset>
    <div>Min ${field.min.toFixed(1)} · Máx ${field.max.toFixed(1)} · Δ ${(field.max - field.min).toFixed(1)} m</div>
    <output>Carregando…</output>
    <footer><a href="?mapa=relevo">Restaurar</a></footer>`;
  const [profile, overlay] = panel.querySelectorAll('select');
  const angle = panel.querySelector('input');
  const get = (id) => panel.querySelector('#' + id);
  const legend = panel.querySelector('small');
  profile.value = mode;
  let floor, layer, nav, hero, camera;
  const stored = ['view', 'bare', 'water', 'pattern', 'bed', 'speed', 'ripple', 'clarity', 'overlay'];
  function sync(id) {
    const input = get(id);
    return input.type === 'checkbox'
      ? +input.checked
      : input.type === 'range'
        ? +input.value
        : input.selectedIndex;
  }
  function reload() {
    if (!angle.reportValidity() || !hero) return;
    params.set('modo', profile.value);
    params.set('limite', angle.value);
    params.set('x', hero.position.x);
    params.set('z', hero.position.z);
    params.set('zoom', camera.zoom);
    if (lab.fixed) params.set('focus', lab.fixed.toArray().join(','));
    else params.delete('focus');
    for (const id of stored) if (mode !== 'O' || id !== 'water') params.set(id, sync(id));
    location.search = params;
  }
  profile.onchange = angle.onchange = reload;
  function mount(mesh, extent) {
    floor = mesh;
    const grid = new PlaneGeometry(extent * 2, extent * 2, extent * 2, extent * 2);
    const p = grid.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, field.terrain(p.getX(i), -p.getY(i)));
    grid.computeVertexNormals();
    const basin = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = -p.getY(i),
        h = field.terrain;
      const concavity = (h(x - 3, z) + h(x + 3, z) + h(x, z - 3) + h(x, z + 3)) * 0.25 - p.getZ(i);
      basin.push(Math.max(-0.45, Math.min(1, concavity)));
    }
    grid.setAttribute('basin', new Float32BufferAttribute(basin, 1));
    mesh.geometry.dispose();
    mesh.geometry = grid;
    overlay.onchange = () => {
      if (layer) {
        mesh.remove(layer);
        layer.material.dispose();
        if (layer.geometry !== grid) layer.geometry.dispose();
        layer = null;
      }
      const kind = overlay.selectedIndex;
      legend.textContent = [
        '',
        'Triângulos da simulação',
        `Azul ${field.min.toFixed(1)} m · ouro ${field.max.toFixed(1)} m`,
        'Vermelho · centro inacessível (1 m)',
      ][kind];
      if (!kind) return;
      const geometry = kind === 1 ? grid : grid.toNonIndexed();
      if (kind > 1) {
        const points = geometry.attributes.position;
        const colors = [],
          color = new Color();
        for (let i = 0; i < points.count; i += 6) {
          const x = points.getX(i) + 0.5,
            z = -points.getY(i) + 0.5;
          const h = (field.height(x, z) - field.min) / (field.max - field.min || 1);
          const blocked = kind === 3 && !nav.isWalkable({ x, z });
          if (kind === 2) color.setHSL(0.6 - h * 0.49, 0.8, 0.5);
          else color.setHex(blocked ? 0xff3020 : 0x3a9866);
          for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
        }
        geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      }
      layer = new Mesh(
        geometry,
        new MeshBasicMaterial({
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          wireframe: kind === 1,
          vertexColors: kind > 1,
        }),
      );
      layer.position.z = 0.025;
      mesh.add(layer);
    };
  }
  const x = Number(params.get('x')),
    z = Number(params.get('z'));
  const lab = {
    ...field,
    channel,
    mount,
    water,
    bare: false,
    side: false,
    fixed: null,
    zoom: Math.min(1.8, Math.max(0.7, +params.get('zoom') || 0.8)),
    plank: (x, z) => (Math.abs(x - 29.5) < 2.5 && Math.abs(z - 10) < 3 ? 0.096 : 0),
    banks(shader) {
      if (mode !== 'O') paintBanks(shader, maps);
    },
    river(world, original, size, time) {
      if (mode !== 'O') {
        original.position.y = 0;
        addRiver(world, original, lab, size, time);
      }
    },
    spawn: params.has('x') && Number.isFinite(x + z) ? { x, z, headingDegrees: 45 } : undefined,
    pick(ray) {
      const hit = ray.intersectObject(floor, false)[0]?.point;
      const r = ray.ray;
      const deck = r.at((field.deck + 0.096 - r.origin.y) / r.direction.y, new Vector3());
      return lab.plank(deck.x, deck.z) && (!hit || hit.y < deck.y) ? deck : hit;
    },
    connect(map, reset, avatar, cam, dirty) {
      camera = cam;
      nav = map;
      hero = avatar;
      const presets = [
        [11.4, 8.8],
        [-40, -27],
        [-41, -12],
        [25, 4],
        [29.5, 10],
      ];
      panel.querySelectorAll('nav button').forEach((button, i) => {
        button.onclick = () => {
          const [x, z] = presets[i];
          const point = nav.route(hero.position, { x, z })?.at(-1);
          if (!point) return;
          reset(nav, { ...point, headingDegrees: 45 });
          if (lab.fixed) lab.fixed.set(point.x, field.height(point.x, point.z) + 0.7, point.z);
          button.blur();
        };
      });
      const view = get('view');
      view.onchange = () => {
        lab.side = view.selectedIndex === 2;
        lab.fixed = view.selectedIndex ? hero.position.clone().add(new Vector3(0, 0.7, 0)) : null;
        dirty();
      };
      get('bare').onchange = () => {
        lab.bare = get('bare').checked;
        dirty();
      };
      get('pattern').onchange = () => {
        water.pattern.value = sync('pattern');
      };
      get('bed').onchange = () => {
        maps.sampleMode.value = sync('bed');
      };
      get('water').onchange = () => water.toggle?.(!sync('water'));
      for (const id of ['speed', 'clarity', 'ripple']) {
        get(id).oninput = () => {
          water[id].value = sync(id);
        };
      }
      for (const id of stored) {
        if (!params.has(id)) continue;
        const input = get(id),
          value = +params.get(id);
        if (input.type === 'checkbox') input.checked = !!value;
        else if (input.type === 'range') input.value = value;
        else if (input.options[value]) input.selectedIndex = value;
        input.onchange?.();
        input.oninput?.();
      }
      const focus = params.get('focus')?.split(',').map(Number);
      if (lab.fixed && lab.spawn && !focus) lab.fixed.set(x, field.height(x, z) + 0.7, z);
      if (lab.fixed && focus?.length === 3 && focus.every(Number.isFinite)) lab.fixed.fromArray(focus);
      if (mode === 'O') {
        get('water').selectedIndex = 1;
        panel.querySelector('fieldset').disabled = true;
      }
      document.body.append(panel);
    },
    update({ x, z }, { mean, p95, calls, triangles }) {
      panel.querySelector('output').textContent =
        `${field.height(x, z).toFixed(2)} m · ${field.slope(x, z).toFixed(1)}°
` +
        `${(1000 / mean).toFixed(1)} FPS · P95 ${p95.toFixed(1)} ms
${calls} chamadas · ${triangles} tri`;
    },
  };
  return lab;
}
