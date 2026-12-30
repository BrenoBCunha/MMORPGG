import { DataTexture, NearestFilter, PlaneGeometry, Float32BufferAttribute, DoubleSide, RedFormat, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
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

export async function createTerraceLab(params) {
  const flat = params.get('plano') === '1';
  const lighting = { value: Math.max(0, ['A','B','C'].indexOf(params.get('luz'))) };
  const field = flat ? { height: () => 0, terrain: () => 0, min: 0 } : terraces();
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
    mount(mesh, extent) {
      floor = mesh;
      if (flat) return;
      const grid = new PlaneGeometry(2*extent, 2*extent, 2*extent, 2*extent);
      const p = grid.attributes.position;
      for (let i=0; i<p.count; i++) p.setZ(i, field.height(p.getX(i), -p.getY(i)));
      // O contato extra de C acompanha a concavidade na base das escarpas.
      // A faixa da rampa tem vértices nas bordas e acompanha a mesma diagonal do piso.
      const toe = new Float32Array(p.count);
      const ramp = new Float32Array(p.count);
      const stride = 2*extent+1;
      for (let i=stride+1; i<p.count-stride-1; i++) {
        if (Math.abs(p.getX(i)) === extent) continue;
        ramp[i] = field.rampMask(p.getX(i), -p.getY(i));
        const adjacent = p.getZ(i-1)+p.getZ(i+1)+p.getZ(i-stride)+p.getZ(i+stride);
        toe[i] = Math.min(1, Math.max(0, (adjacent-4*p.getZ(i))/1.5));
      }
      grid.setAttribute('rampMask', new Float32BufferAttribute(ramp,1));
      grid.setAttribute('toe', new Float32BufferAttribute(toe,1));
      grid.computeVertexNormals();
      compactFlats(grid, 2*extent);
      mesh.geometry.dispose();
      mesh.geometry = grid;
      mesh.material.shadowSide = DoubleSide;
      mesh.castShadow = lighting.value > 0;
    },
    banks(shader) {
      Object.assign(shader.uniforms, { cliffMap: rock, inspection: overlay, blockedMap: collision, lighting });
      shader.vertexShader = `
        uniform float lighting;
        attribute float toe, rampMask;
        varying float altitude, contactAO, rampWeight, projectionX;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        altitude=position.z;
        contactAO=toe;
        rampWeight=rampMask;
        projectionX=abs(normal.x)/max(.001,length(normal.xy));
      `);
      shader.fragmentShader = `
        varying float altitude, contactAO, rampWeight, projectionX;
        uniform sampler2D cliffMap, blockedMap;
        uniform float inspection, lighting;
      ` + shader.fragmentShader.replace('vec2 masks=', `
        vec3 site=vec3(p.x,altitude,p.y);
        // A normal de face saltava na diagonal. Só a projeção usa a normal compartilhada.
        float cliff=1.-smoothstep(.18,.87,rampWeight);
        vec3 wallX=texture2D(cliffMap,site.zy/3.6).rgb;
        vec3 wallZ=texture2D(cliffMap,site.xy/3.6).rgb;
        vec3 wall=mix(wallZ,wallX,smoothstep(.2,.7,projectionX));
        // Bordas irregulares de terra e capim sobre os lábios da rocha.
        float rim=abs(fract(altitude/3.+.5)-.5)*3.;
        float exposed=smoothstep(0.,.12,rim)*smoothstep(.01,.26,rim+.55*(n-.49));
        ground=mix(ground,wall*(.92+.42*n),cliff*exposed);
        if(lighting>1.5) ground*=1.-.25*contactAO*contactAO;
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
        <summary>Pinávia · M2.6.4-R3</summary>
        <label>Terreno <select id="landform"><option>Patamares</option><option>Original</option></select></label>
        <label>Material <select id="stone">${materials.map(([key,name]) =>
          `<option value="${key}">${name}</option>`).join('')}</select></label>
        <label>Luz <select id="lighting"><option>A · Referência</option><option>B · Sombras</option><option>C · Sombras + AO</option></select></label>
        <label>Inspeção <select id="layer"><option>Desligada</option><option>Grade · 4 m</option><option>Azul −3 → ouro 9 m</option><option>Bloqueios · vermelho</option></select></label>
        <label>Ocultar vegetação <input id="hidePlants" type="checkbox"></label>
        <nav></nav><output></output>`;
      const get = id => panel.querySelector('#'+id);
      output = panel.querySelector('output');
      const stone = get('stone'), terrain = get('landform'), layer = get('layer');
      const light = get('lighting');
      stone.disabled = light.disabled = flat;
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
      terrain.onchange = () => {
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
