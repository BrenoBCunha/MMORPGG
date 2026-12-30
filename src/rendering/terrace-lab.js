import { DataTexture, NearestFilter, BufferGeometry, Float32BufferAttribute, DoubleSide, RedFormat, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { terraces } from '../data/regions/terraces.js';
import { bridgePicking } from './bridge-picking.js';
import './relief-lab.css';

const views = [
  ['Vila', 11.4, 8.8], ['Capela', -24, 10], ['Casa 04', -6, -30],
  ['Bosque', -46, -29], ['Cume', -58, -41], ['Baixada', 14, 46],
  ['Leste', 42, 18], ['Ponte', 29.5, 10], ['Oeste', -38, 26],
];

const materials = [
  ['a','Rock 030'], ['c','Rock Face'], ['027','Rock 027'], ['058','Rock 058'],
  ['dry','Dry Ground Rocks'], ['mud','Dry Mud Field 001'],
];

function geometry(field) {
  const positions = [], contacts = [];
  for (const face of field.triangles) for (const p of face) {
    // A rotação do piso leva o eixo Z local ao eixo vertical da cena.
    positions.push(p[0], -p[2], p[1]);
    contacts.push(field.contact(p));
  }
  const grid = new BufferGeometry();
  grid.setAttribute('position', new Float32BufferAttribute(positions,3));
  grid.setAttribute('toe', new Float32BufferAttribute(contacts,1));
  grid.computeVertexNormals();
  return grid;
}

export async function createTerraceLab(params) {
  const flat = params.get('plano') === '1';
  const angle = params.get('parede') === '80' ? 80 : 90;
  const lighting = { value: Math.max(0, ['A','B','C'].indexOf(params.get('luz'))) };
  const field = flat ? { height: () => 0, terrain: () => 0, min: 0 } : terraces(angle);
  const loader = new TextureLoader();
  const textures = await Promise.all(materials.map(async ([key]) => {
    const map = await loader.loadAsync(import.meta.env.BASE_URL + 'terraces/' + key + '.jpg');
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    map.magFilter = NearestFilter;
    return map;
  }));
  const rock = { value: textures[0] }, overlay = { value: 0 }, collision = { value: null };
  let floor, output;
  const x = Number(params.get('x')), z = Number(params.get('z'));
  const lab = {
    ...field,
    ...bridgePicking(() => floor, 0),
    deck: 0,
    side: false,
    fixed: null,
    bare: false,
    zoom: Math.min(1.8, Math.max(.7, +params.get('zoom') || .8)),
    spawn: params.has('x') && Number.isFinite(x+z) ? { x,z,headingDegrees:45 } : undefined,
    river() {}, // Mantém a hidrografia de Pinávia.
    mount(mesh) {
      floor = mesh;
      if (flat) return;
      mesh.geometry.dispose();
      mesh.geometry = geometry(field);
      mesh.material.shadowSide = DoubleSide;
      mesh.castShadow = lighting.value > 0;
    },
    banks(shader) {
      Object.assign(shader.uniforms, { cliffMap: rock, inspection: overlay, blockedMap: collision, lighting });
      shader.vertexShader = `
        uniform float lighting;
        attribute float toe;
        varying float altitude, contactAO;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        altitude=position.z;
        contactAO=toe;
      `).replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        // Referência A aproxima o sombreamento suavizado do perfil anterior.
        if(lighting<.5 && objectNormal.z<.5) objectNormal=normalize(objectNormal+vec3(0.,0.,.7));
      `);
      shader.fragmentShader = `
        varying float altitude, contactAO;
        uniform sampler2D cliffMap, blockedMap;
        uniform float inspection, lighting;
      ` + shader.fragmentShader.replace('vec2 masks=', `
        vec3 site=vec3(p.x,altitude,p.y);
        vec3 face=abs(normalize(cross(dFdx(site),dFdy(site))));
        if(face.y<.5) {
          // Projeção em metros no plano da parede, com duas escalas defasadas.
          vec2 plane=vec2(face.x>face.z ? p.y : p.x, altitude/length(face.xz));
          vec3 coarse=texture2D(cliffMap,plane/5.7).rgb;
          vec3 detail=texture2D(cliffMap,plane/3.15+vec2(.43,.19)).rgb;
          ground=mix(coarse,detail,smoothstep(.18,.86,wide))*(.94+.35*n);
        }
        if(lighting>1.5) ground*=1.-.25*pow(clamp(contactAO,0.,1.),face.y<.5 ? 9. : 2.);
        vec2 masks=`).replace('diffuseColor.rgb*=ground;', `
        if(inspection==1.){
          vec2 edge=abs(fract(p*.25+.5)-.5)/fwidth(p*.25);
          ground=mix(ground,vec3(1.,.84,.37),.85*(1.-smoothstep(.4,1.3,min(edge.x,edge.y))));
        }
        if(inspection==2.) ground=mix(ground,mix(vec3(.03,.22,1.),vec3(1.,.52,.02),(altitude+3.)/12.),.7);
        if(inspection==3.) ground=mix(ground,mix(vec3(.03,.56,.25),vec3(1.,.04,.02),
          texture2D(blockedMap,p/128.+.5).r),.74);
        diffuseColor.rgb*=ground;`);
    },
    connect(nav, reset, hero, camera, dirty) {
      const panel = document.createElement('details');
      panel.id = 'relief';
      panel.open = innerWidth > 700;
      panel.innerHTML = `
        <summary>Pinávia · M2.6.4-R</summary>
        <label>Terreno <select id="landform"><option>Patamares</option><option>Original</option></select></label>
        <label>Escarpa <select id="wall"><option>A · 90°</option><option>B · 80°</option></select></label>
        <label>Material <select id="stone">${materials.map(([key,name]) =>
          `<option value="${key}">${name}</option>`).join('')}</select></label>
        <label>Luz <select id="lighting"><option>A · Referência</option><option>B · Sombras</option><option>C · Sombras + AO</option></select></label>
        <label>Inspeção <select id="layer"><option>Desligada</option><option>Grade · 4 m</option><option>Azul −3 → ouro 9 m</option><option>Bloqueios · vermelho</option></select></label>
        <label>Ocultar vegetação <input id="hidePlants" type="checkbox"></label>
        <nav></nav><output></output>`;
      const get = id => panel.querySelector('#'+id);
      output = panel.querySelector('output');
      const stone = get('stone'), terrain = get('landform'), layer = get('layer');
      const wall = get('wall'), light = get('lighting');
      stone.disabled = wall.disabled = light.disabled = flat;
      wall.selectedIndex = Number(angle === 80);
      light.selectedIndex = lighting.value;
      light.onchange = () => {
        lighting.value = light.selectedIndex;
        floor.castShadow = lighting.value > 0;
        params.set('luz', 'ABC'[lighting.value]);
        dirty();
      };
      stone.selectedIndex = Math.max(0, materials.findIndex(([key]) => key === params.get('rocha')));
      stone.onchange = () => {
        rock.value = textures[stone.selectedIndex];
        params.set('rocha', stone.value);
      };
      stone.onchange();
      terrain.selectedIndex = Number(flat);
      terrain.onchange = wall.onchange = () => {
        params.set('parede', wall.selectedIndex ? '80' : '90');
        params.set('plano', terrain.selectedIndex);
        params.set('x', hero.position.x);
        params.set('z', hero.position.z);
        params.set('zoom', camera.zoom);
        location.search = params;
      };
      layer.onchange = () => {
        overlay.value = layer.selectedIndex;
        if (overlay.value !== 3 || collision.value) return;
        const size = 512;
        const mask = new Uint8Array(size*size);
        for (let i=0; i<mask.length; i++) {
          const x = (i%size+.5)/4-64, z = (Math.floor(i/size)+.5)/4-64;
          if (!nav.isWalkable({x,z})) mask[i] = 255;
        }
        collision.value = new DataTexture(mask, size, size, RedFormat);
        collision.value.needsUpdate = true;
      };
      get('hidePlants').onchange = e => {
        lab.bare = e.target.checked;
        dirty();
      };
      for (const [name,x,z] of views) {
        const button = document.createElement('button');
        button.textContent = name;
        button.onclick = () => {
          const point = nav.route(hero.position, {x,z})?.at(-1);
          if (point) reset(nav, { ...point, headingDegrees:45 });
          button.blur();
        };
        panel.querySelector('nav').append(button);
      }
      document.body.append(panel);
    },
    update({x,z}, {mean,p95}) {
      output.textContent = field.height(x,z).toFixed(2)+' m · '+(1000/mean).toFixed(1)+' FPS · P95 '+p95.toFixed(1)+' ms';
    },
  };
  return lab;
}
