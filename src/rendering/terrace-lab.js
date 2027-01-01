import { DataArrayTexture, LinearMipmapLinearFilter, DataTexture, NearestFilter, DoubleSide, RedFormat, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { capacity, textureCanvas } from '../forge/custom.ts';
import { defaultTransitions } from '../forge/terrain.ts';
import { blendSurface } from './terrain-blend.ts';
import { terraces } from '../data/regions/terraces.js';
import { bridgePicking } from './bridge-picking.js';
import './relief-lab.css';
import { terraceGrid } from './terrace-grid.js';
import { cliffs as materials, materials as catalog, tiles } from '../forge/catalog.ts';

const views = [
  ['Vila', 11.4, 8.8], ['Capela', -24, 10], ['Casa 04', -6, -30],
  ['Bosque', -46, -29], ['Cume', -58, -41], ['Baixada', 14, 46],
  ['Leste', 42, 18], ['Ponte', 29.5, 10], ['Oeste', -38, 26],
];

// Uma camada por textura original, sem reduzir a resolução ou misturar bordas.
function cliffArray(textures) {
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.translate(0,size);
  ctx.scale(1,-1);
  const bytes=new Uint8Array(size*size*4*textures.length);
  textures.forEach((map,i)=>{
    ctx.drawImage(map.image,0,0,size,size);
    bytes.set(ctx.getImageData(0,0,size,size).data,i*size*size*4);
  });
  const layers=new DataArrayTexture(bytes,size,size,textures.length);
  layers.colorSpace=SRGBColorSpace;
  layers.wrapS=layers.wrapT=RepeatWrapping;
  layers.magFilter=NearestFilter;
  layers.minFilter=LinearMipmapLinearFilter;
  layers.generateMipmaps=true;
  layers.needsUpdate=true;
  return layers;
}

/** @param {URLSearchParams} params
 * @param {import('../forge/region.ts').CompiledRegion} [forge] */
export async function createTerraceLab(params, forge = undefined) {
  const flat = params.get('plano') === '1';
  const lighting = { value: forge ? 1 : Math.max(0, ['A','B','C'].indexOf(params.get('luz'))) };
  const field = flat ? { height: () => 0, terrain: () => 0, min: 0 } : forge?.field ?? terraces();
  const loader = new TextureLoader();
  const files=forge ? tiles.map(m=>m.file) : materials.map(([id])=>'terraces/'+id+'.jpg');
  const textures = await Promise.all(files.map(async file => {
    const map = await loader.loadAsync(import.meta.env.BASE_URL + file);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    map.magFilter = NearestFilter;
    return map;
  }));
  const customLayers=items=>items.map(item=>({image:textureCanvas(item)}));
  let custom=forge?.source.custom??[];
  const rock = { value: forge ? cliffArray([...textures,...customLayers(custom)]) : textures[0] }, overlay = { value: 0 }, collision = { value: null };
  const baseScale={value:new Float32Array(3)};
  const tileScale={value:new Float32Array(tiles.length+capacity)};
  const activeTiles={value:tiles.length+custom.length};
  function setCustom(items=[]){
    if(items.length===custom.length && items.every((item,i)=>item.id===custom[i].id)) return;
    const next=cliffArray([...textures,...customLayers(items)]);
    rock.value.dispose();
    rock.value=next;
    activeTiles.value=tiles.length+items.length;
    custom=items;
  }
  function setScales(values=[]) {
    [...catalog,...custom].forEach(({id},i)=>{
      const scale=values.find(item=>item.id===id)?.scale??1;
      if(i<3) baseScale.value[i]=scale;
      else tileScale.value[i-3]=scale;
    });
  }
  if(forge) {
    setScales(forge.source.scales);
  }
  const edgeBlend={value:[0,0]};
  function setTransitions({softness,irregularity}=defaultTransitions) {
    edgeBlend.value[0]=softness/100;
    edgeBlend.value[1]=irregularity/100;
  }
  if(forge) setTransitions(forge.source.transitions);
  let floor, output;
  const x = Number(params.get('x')), z = Number(params.get('z'));
  const lab = {
    ...field,
    setTransitions, setScales, setCustom,
    dispose() { if (forge) rock.value.dispose(); textures.forEach(t => t.dispose()); },
    ...bridgePicking(() => floor, 0),
    ...(forge && { plank: () => 0 }),
    deck: 0,
    side: false,
    fixed: null,
    bare: false,
    zoom: Math.min(1.8, Math.max(.7, +params.get('zoom') || .8)),
    spawn: forge?.region.spawn ?? (params.has('x') && Number.isFinite(x+z) ? { x,z,headingDegrees:45 } : undefined),
    river() {}, // Mantém a hidrografia de Pinávia.
    mount(mesh, extent) {
      floor = mesh;
      if (flat) return;
      const grid = terraceGrid(field, extent);
      mesh.geometry.dispose();
      mesh.geometry = grid;
      mesh.material.shadowSide = DoubleSide;
      mesh.castShadow = lighting.value > 0;
    },
    banks(shader) {
      if (forge) Object.assign(shader.uniforms,{edgeBlend,baseScale,tileScale,activeTiles});
      Object.assign(shader.uniforms, { cliffMap: rock, inspection: overlay, blockedMap: collision, lighting });
      shader.vertexShader = `
        uniform float lighting;
        attribute float toe, rampMask, highWall;
        ${forge?'attribute float contourUV;':''}
        varying float wallWeight;
        varying float altitude, contactAO, rampWeight, projectionX;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        wallWeight=${forge?'contourUV*.25':'highWall'};
        altitude=position.z;
        contactAO=toe;
        rampWeight=rampMask;
        projectionX=abs(normal.x)/max(.001,length(normal.xy));
      `);
      shader.fragmentShader = `
        varying float altitude, contactAO, rampWeight, projectionX;
        varying float wallWeight;
        ${forge ? 'uniform highp sampler2DArray cliffMap;' : 'uniform sampler2D cliffMap;'}
        uniform sampler2D blockedMap;
        uniform float inspection, lighting;
      ` + shader.fragmentShader.replace('vec2 masks=', `
        vec3 site=vec3(p.x,altitude,p.y);
        // A normal de face saltava na diagonal. Só a projeção usa a normal compartilhada.
        float cliff=${forge?'float(surface.b==0.)':'1.-smoothstep(.18,.87,rampWeight)'};
        ${forge ? `
        // Gradientes locais evitam saltos de mip nas trocas de camada.
        float repeatWall=surface.g==255.?5.7*baseScale.y:3.6*tileScale[int(surface.g)];
        vec3 du=dFdx(site)/repeatWall,dv=dFdy(site)/repeatWall;
        vec3 wallX=wallSample(surface.g,site.zy/repeatWall,du.zy,dv.zy);
        vec3 wallZ=wallSample(surface.g,site.xy/repeatWall,du.xy,dv.xy);
        ${blendSurface}` : `
        vec3 wallX=texture2D(cliffMap,site.zy/3.6).rgb;
        vec3 wallZ=texture2D(cliffMap,site.xy/3.6).rgb;`}
        float projectX=smoothstep(.2,.7,projectionX);
        vec3 wall=mix(wallZ,wallX,projectX);
        ${forge ? `
        if(abs(wallWeight)>0.){
          vec2 tangent=vec2(1.,sign(wallWeight))*.70710678;
          vec2 uv=vec2(dot(site.xz,tangent),altitude)/repeatWall;
          vec3 diagonal=wallSample(surface.g,uv,
            vec2(dot(du.xz,tangent),du.y),vec2(dot(dv.xz,tangent),dv.y));
          wall=mix(wall,diagonal,smoothstep(.2,.7,abs(wallWeight)));
        }
        // A inclinação da face distingue o plano de qualquer parede, inclusive em cotas intermediárias.
        vec3 face=cross(du,dv);
        // Evita projetar ao longo de uma face quase paralela no ombro.
        if(rampWeight>0. && cliff>0. && length(face.xz)>1.e-12){
          if(surface.a>=5.){
            vec2 tangent=vec2(1.,surface.a==5.?1.:-1.)*.70710678;
            // Na transição superior, use a tangente da escarpa se a face virar.
            if(abs(dot(normalize(face.xz),tangent))>.70710678) tangent.y=-tangent.y;
            wall=wallSample(surface.g,vec2(dot(site.xz,tangent),altitude)/repeatWall,
              vec2(dot(du.xz,tangent),du.y),vec2(dot(dv.xz,tangent),dv.y));
          }else{
            float axis=abs(face.x)/length(face.xz);
            wall=mix(wallZ,wallX,smoothstep(.15,.85,axis));
          }
        }
        float exposed=step(.001*abs(face.y)+1.e-12,length(face.xz));` : `
        // Bordas irregulares de terra e capim sobre os lábios da rocha.
        float rim=max(abs(fract(altitude/3.+.5)-.5)*3.,1.5*wallWeight);
        float exposed=smoothstep(0.,.12,rim)*smoothstep(.01,.26,rim+.55*(n-.49));
        `}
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
      if (forge) return;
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
      if (forge) return;
      output.textContent = field.height(x,z).toFixed(2)+' m · '+(1000/mean).toFixed(1)+' FPS · P95 '+p95.toFixed(1)+' ms';
    },
  };
  return lab;
}
