import { Mesh, MeshBasicMaterial, PlaneGeometry, Float32BufferAttribute, Color } from 'three';
import { villageRelief } from '../data/regions/relief.js';
import './relief-lab.css';

export function createLab(params) {
  const mode = /^[OABC]$/.test(params.get('modo')) ? params.get('modo') : 'B';
  const limit = Math.max(10, Math.min(60, Number(params.get('limite')) || 35));
  const field = villageRelief(mode, limit);
  const panel = document.createElement('details');
  panel.id = 'relief';
  panel.open = innerWidth > 700;
  panel.innerHTML = `
    <summary>Relevo · M2.6.1</summary>
    <label>Perfil <select id="profile">
      <option value="O">Original</option><option value="A">A · Suave · 3 m</option>
      <option value="B">B · Moderado · 6 m</option><option value="C">C · Acentuado · 10 m</option>
    </select></label>
    <label>Limite (°) <input type="number" min="10" max="60" value="${limit}"></label>
    <label>Camada <select id="overlay">
      <option>Natural</option><option>Malha · 1 m</option><option>Altitudes</option><option>Bloqueios</option>
    </select></label>
    <small></small><output>Carregando…</output>
    <footer><button>Encosta</button><button>Vila</button><a href="?mapa=relevo">Restaurar</a></footer>`;
  const [profile, overlay] = panel.querySelectorAll('select');
  const angle = panel.querySelector('input');
  const [hill, village] = panel.querySelectorAll('button');
  const legend = panel.querySelector('small');
  profile.value = mode;
  let floor, layer, nav, hero;
  function reload() {
    if (!angle.reportValidity() || !hero) return;
    params.set('modo', profile.value);
    params.set('limite', angle.value);
    params.set('x', hero.position.x);
    params.set('z', hero.position.z);
    location.search = params;
  }
  profile.onchange = angle.onchange = reload;
  function mount(mesh, extent) {
    floor = mesh;
    const grid = new PlaneGeometry(extent * 2, extent * 2, extent * 2, extent * 2);
    const p = grid.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, field.height(p.getX(i), -p.getY(i)));
    grid.computeVertexNormals();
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
      legend.textContent = ['', 'Triângulos da simulação', `Azul ${field.min.toFixed(1)} m · ouro ${field.max.toFixed(1)} m`, 'Vermelho · centro inacessível (1 m)'][kind];
      if (!kind) return;
      const geometry = kind === 1 ? grid : grid.toNonIndexed();
      if (kind > 1) {
        const points = geometry.attributes.position;
        const colors = [], color = new Color();
        for (let i = 0; i < points.count; i += 6) {
          const x = points.getX(i) + .5, z = -points.getY(i) + .5;
          const h = (field.height(x, z) - field.min) / (field.max - field.min || 1);
          const blocked = kind === 3 && !nav.isWalkable({ x, z });
          if (kind === 2) color.setHSL(.6 - h * .49, .8, .5);
          else color.setHex(blocked ? 0xff3020 : 0x3a9866);
          for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
        }
        geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      }
      layer = new Mesh(geometry, new MeshBasicMaterial({
        transparent: true, opacity: .55, depthWrite: false, wireframe: kind === 1, vertexColors: kind > 1,
      }));
      layer.position.z = .025;
      mesh.add(layer);
    };
  }
  const x = Number(params.get('x')), z = Number(params.get('z'));
  return {
    ...field, mount,
    spawn: params.has('x') && Number.isFinite(x + z) ? { x, z, headingDegrees: 45 } : undefined,
    pick: ray => ray.intersectObject(floor, false)[0]?.point,
    connect(map, reset, avatar) {
      nav = map;
      hero = avatar;
      const visit = (x, z) => {
        const path = nav.route(hero.position, { x, z });
        if (path?.length) reset(nav, { ...path.at(-1), headingDegrees: 45 });
      };
      hill.onclick = () => visit(-40, -24);
      village.onclick = () => visit(11.4, 8.8);
      document.body.append(panel);
    },
    update({ x, z }, { mean, p95, calls, triangles }) {
      panel.querySelector('output').textContent =
        `${field.height(x,z).toFixed(2)} m · ${field.slope(x,z).toFixed(1)}°
` +
        `${(1000 / mean).toFixed(1)} FPS · P95 ${p95.toFixed(1)} ms
${calls} chamadas · ${triangles} tri`;
    },
  };
}
