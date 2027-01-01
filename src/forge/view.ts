import {
  CanvasTexture, DirectionalLight, HemisphereLight, MathUtils, Mesh, MeshStandardMaterial,
  OrthographicCamera, Raycaster, Scene, Vector2, Vector3, Vector4, WebGLRenderer,
  PCFShadowMap, type DataTexture, type Texture,
} from 'three';
import settings from '../data/prototype.json' with { type: 'json' };
import { createTerraceLab } from '../rendering/terrace-lab.js';
import { terraceGrid } from '../rendering/terrace-grid.js';
import { groundLayer, terrainTextures } from '../rendering/village-ground.js';
import type { TileScale } from './catalog.ts';
import { measureTop, levels, maskSize, paintPixels, type Transitions } from './terrain.ts';
import type { ForgeSource, CompiledRegion } from './region.ts';
import type { Point } from './edit.ts';
import { junctions, rampBox, rampPoint, run, type RampAnchor } from './ramp.ts';
import { ForgeAssets } from '../rendering/forge-assets.js';
import { footprint,type Placement } from './placement.ts';
import { assets, published } from './catalog.ts';

type Area = Point & { width: number; depth: number };
type Floor = Mesh<ReturnType<typeof terraceGrid>, MeshStandardMaterial>;
const colors = ['#344d57','#496c65','#73935c','#a5ae67','#ccae69','#e4ce97','#e6bb93','#e5d1c3','#faf1eb'];
const unit = (v: number) => v.toLocaleString('pt-BR',{ maximumFractionDigits: 1 });

export class View {
  host: HTMLElement;
  mini: HTMLCanvasElement;
  scene = new Scene();
  renderer = new WebGLRenderer({ alpha:true, antialias:true });
  camera = new OrthographicCamera(-1,1,1,-1,.1,1200);
  ray = new Raycaster();
  target = new Vector3();
  span = 32;
  top = false;
  grid = { value:true };
  heights = false;
  blocks = false;
  hover = { value:new Vector4() };
  private turns={value:Array.from({length:6},()=>new Vector4())};
  private heading={value:new Vector2()};
  private taper={value:new Vector4()};
  private brushLayer = { value:0 };
  selected = { value:new Vector4() };
  map!: CompiledRegion;
  floor?: Floor;
  models=new ForgeAssets(this);
  private sun = new DirectionalLight(0xffe6c4,2.22);
  private contact = { value:1 };
  private surface!: DataTexture;
  private setCustom!: (items:ForgeSource['custom'])=>void;
  private setScales!: (values?:TileScale[])=>void;
  private setTransitions!: (values?:Transitions)=>void;
  private frame = 0;
  private rampPreview?:{key:string;original?:Floor['geometry']};
  private clearFloor = () => {};
  readonly guides=document.createElement('canvas');
  brush?:{p:Point;radius:number;erase:boolean};
  groupPreview?:{rows:Placement[];reason:string};
  selection=new Set<string>();
  marquee?:{x:number;y:number;w:number;h:number};
  private overlay = document.createElement('canvas');
  private marks = new CanvasTexture(this.overlay);
  readonly textures = fetch(import.meta.env.BASE_URL+'pinavia/terrain.json')
    .then(r => r.json()).then(terrainTextures);

  constructor(host: HTMLElement, mini: HTMLCanvasElement) {
    this.host = host;
    this.mini = mini;
    this.marks.flipY = false;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.guides.style.cssText='position:absolute;inset:0;pointer-events:none';
    host.append(this.renderer.domElement,this.guides);
    const sun=this.sun;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=PCFShadowMap;
    sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    sun.shadow.normalBias=.021;
    sun.shadow.bias=-.00008;
    this.scene.add(sun,new HemisphereLight(0xe4eefc,0x877556,1.06));
    new ResizeObserver(() => this.draw()).observe(host);
    mini.onclick = e => {
      const bounds = mini.getBoundingClientRect();
      const size = this.map.source.size;
      this.target.set(((e.clientX-bounds.left)/bounds.width-.5)*size,this.target.y,
        ((e.clientY-bounds.top)/bounds.height-.5)*size);
      this.draw();
    };
  }

  async previews() {
    const maps=await this.textures as Record<string,Texture<HTMLImageElement>>;
    return Object.fromEntries(Object.entries(maps).map(([id,texture])=>[id,texture.image.src]));
  }

  async load(map: CompiledRegion) {
    const [maps,relief] = await Promise.all([this.textures,createTerraceLab(new URLSearchParams(),map)]);
    const edge = map.source.size/2;
    const zero = {value:0}, none = {value:null};
    const lab = { forge:map, relief, editor:{} as { blend?:Texture }, shade:{value:null as Texture|null},
      foundation:{value:this.models.ao}, strength:{value:.65}, reach:{value:1}, contact:this.contact, cast:zero, canopy:none, weight:zero };
    const layer = new Scene();
    groundLayer(lab,layer,maps,map.region.data,edge,[]);
    lab.shade.value?.dispose();
    lab.shade.value = this.models.shade;
    const floor = layer.children[0] as Floor;
    const base = floor.material.onBeforeCompile;
    floor.material.onBeforeCompile = (shader,renderer) => {
      base.call(floor.material,shader,renderer);
      Object.assign(shader.uniforms, { hoverDirection:this.heading, hoverTurns:this.turns, hoverTaper:this.taper, showGrid:this.grid, hoverBox:this.hover, brushLayer:this.brushLayer,
        selectedBox:this.selected, marks:{value:this.marks} });
      shader.fragmentShader = `
        uniform bool showGrid;
        uniform float brushLayer;
        uniform vec2 hoverDirection;
        uniform vec4 hoverTurns[6];
        uniform vec4 hoverTaper,hoverBox,selectedBox;
        uniform sampler2D marks;
        float outline(vec4 box,vec2 p){
          vec2 d=(box.zw*.5-abs(p-box.xy))/max(fwidth(p),vec2(.0001));
          return box.z>0. ? 1.-smoothstep(.5,1.7,abs(min(d.x,d.y))) : 0.;
        }
      ` + shader.fragmentShader.replace('diffuseColor.rgb*=ground;',`
        if(showGrid){
          vec2 lines=abs(fract(p*.25+.5)-.5)/max(fwidth(p*.25),vec2(.0001));
          ground=mix(ground,vec3(.025,.04,.05),.72*(1.-smoothstep(.05,1.,min(lines.x,lines.y))));
        }
        vec4 ink=texture2D(marks,mapUV);
        ground=mix(ground,ink.rgb,ink.a);
        ground=mix(ground,vec3(.3,.9,1.),outline(selectedBox,p));
        bool eligible=brushLayer==0. || (brushLayer==2. ? surface.b>0. : surface.b==0.);
        vec2 cursor=p;
        if(hoverTaper.z!=0.){
          if(hoverDirection.y!=0.){
            vec2 v=(cursor-hoverBox.xy)*hoverDirection*.70710678;
            cursor=hoverBox.xy+vec2(v.x+v.y,v.x-v.y);
          }
          bool alongX=hoverTaper.w!=0.;
          vec2 local=alongX?cursor-hoverBox.xy:cursor.yx-hoverBox.yx;
          float t=clamp(.5-local.x*hoverTaper.z/${run}.,0.,1.);
          vec2 trim=t*hoverTaper.xy;
          local.y=(local.y-.5*(trim.x-trim.y))*4./max(.001,4.-trim.x-trim.y);
          cursor=hoverBox.xy+(alongX?local:local.yx);
        }
        if(brushLayer>=3.){
          vec2 delta=p-hoverBox.xy;
          float direction=brushLayer==3.?-1.:1.;
          cursor=hoverBox.xy+vec2(delta.x+direction*delta.y,delta.y-direction*delta.x)*.70710678;
          eligible=true;
        }
        for(int i=0;i<6;i++){
          vec4 turn=hoverTurns[i];
          if(turn.z>0. && all(lessThan(abs(p-turn.xy),turn.zw*.5)))
            ground+=vec3(.24,.17,.045);
        }
        bool circle=hoverBox.w<0.;
        float radial=length(p-hoverBox.xy)-hoverBox.z*.5;
        float ring=1.-smoothstep(.5,1.7,abs(radial)/max(fwidth(radial),.0001));
        if(eligible && (circle ? radial<0. : all(lessThan(abs(cursor-hoverBox.xy),hoverBox.zw*.5))))
          ground+=vec3(.24,.17,.045);
        ground=mix(ground,vec3(1.,.73,.21),circle ? ring : outline(hoverBox,cursor));
        diffuseColor.rgb*=ground;`);
    };
    this.cancelPreview();
    this.clearFloor();
    this.surface=lab.editor.blend as DataTexture;
    this.setCustom=relief.setCustom;
    this.setScales=relief.setScales;
    this.setTransitions=relief.setTransitions;
    const radius=edge*Math.SQRT2+24;
    this.sun.position.set(-24,31,18).normalize().multiplyScalar(radius+2);
    const shadow=this.sun.shadow.camera;
    Object.assign(shadow,{left:-radius,right:radius,top:radius,bottom:-radius,far:radius*2+4});
    shadow.updateProjectionMatrix();
    this.clearFloor = () => {
      this.scene.remove(floor);
      floor.geometry.dispose();
      floor.material.dispose();
      lab.editor.blend?.dispose();
      relief.dispose();
    };
    this.floor = floor;
    this.scene.add(floor);
    this.overlay.width = this.overlay.height = Math.min(2048,map.source.size*12);
    this.marks.dispose();
    this.marks = new CanvasTexture(this.overlay);
    this.marks.flipY = false;
    this.map = map;
    this.highlight();
    this.select();
    this.fit();
    this.annotate();
  }

  paint(source:ForgeSource) {
    this.setCustom(source.custom);
    this.setScales(source.scales);
    const width=maskSize(source);
    const image=this.surface.image;
    if(image.width!==width){
      this.surface.dispose();
      this.surface.image={data:paintPixels(source),width,height:width};
    } else {
      const data=image.data as Uint8Array;
      const pixels=paintPixels(source,data);
      if(data!==pixels) data.set(pixels);
    }
    this.surface.needsUpdate=true;
    this.draw();
  }

  previewTransitions(values?:Transitions) {
    this.setTransitions(values);
    this.draw();
  }

  update(map: CompiledRegion) {
    this.setScales(map.source.scales);
    this.previewTransitions(map.source.transitions);
    const old=this.map.source;
    if(old.contours!==map.source.contours || old.levels!==map.source.levels || old.ground!==map.source.ground || old.fine!==map.source.fine || old.groundPaint!==map.source.groundPaint ||
       old.cliff!==map.source.cliff || old.walls!==map.source.walls || old.ramps!==map.source.ramps)
      this.paint(map.source);
    // As camadas de tinta não alteram vértices, normais ou colisões.
    if(old.contours===map.source.contours && old.levels===map.source.levels && old.ramps.length===map.source.ramps.length &&
      old.ramps.every((r,i)=>{
        const next=map.source.ramps[i]!;
        return r.downZ===next.downZ && r.down===next.down && r.axis===next.axis && r.x===next.x && r.z===next.z;
      })) {
      this.map=map;
      if(old.spawns!==map.source.spawns || old.objects!==map.source.objects) this.annotate();
      return;
    }
    const floor = this.floor!;
    const next = terraceGrid(map.field,map.source.size/2);
    floor.geometry.dispose();
    floor.geometry = next;
    this.target.y += (map.field.max+map.field.min-this.map.field.max-this.map.field.min)/2;
    this.map = map;
    this.annotate();
  }

  annotate() {
    const {region,field,source,placements} = this.map;
    const size = source.size;
    const ctx = this.overlay.getContext('2d')!;
    const mini = this.mini.getContext('2d')!;
    for (const c of [ctx,mini]) {
      const k = c.canvas.width/size;
      c.setTransform(k,0,0,k,c.canvas.width/2,c.canvas.height/2);
      c.clearRect(-size/2,-size/2,size,size);
    }
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 1.15px sans-serif';
    for (const [j,row] of source.levels.entries()) for (const [i,h] of row.entries()) {
      const x = i*4-size/2,z = j*4-size/2;
      mini.fillStyle=colors[levels.indexOf(h)]!;
      mini.fillRect(x,z,4.02,4.02);
      if (this.heights) {
        ctx.fillStyle='#10202cbb';
        ctx.fillRect(x+1,z+1.25,2,1.5);
        ctx.fillStyle='white';
        ctx.fillText(String(h),x+2,z+2);
      }
    }
    function fill(c: CanvasRenderingContext2D, b: Area, color: string) {
      c.fillStyle=color;
      c.fillRect(b.x-b.width/2,b.z-b.depth/2,b.width,b.depth);
    }
    const detailed=new Set(source.objects.filter(p=>published.has(p.asset)).map(p=>p.id));
    for (const b of region.data.objects) {
      if(this.top || !detailed.has(b.id.slice(4,b.id.lastIndexOf(':')))) fill(ctx,b,b.kind==='house'?'#583d25ea':'#23302dd0');
      fill(mini,b,'#263238');
    }
    for (const p of placements) {
      const a = assets.get(p.asset)!;
      if(p.decorative){
        const box={x:p.x,z:p.z,width:a.xyz[0]!*p.scale,depth:a.xyz[2]!*p.scale};
        if(this.top) fill(ctx,box,'#949994b0');
        fill(mini,box,'#949994');
      }
      if (a.category !== 'tree' && a.category !== 'plant') continue;
      if (a.category === 'tree') {
        mini.beginPath();
        mini.fillStyle = '#184b36';
        mini.arc(p.x, p.z, Math.max(.45, .55 * p.scale), 0, Math.PI * 2);
        mini.fill();
      } else {
        mini.beginPath();
        mini.fillStyle = '#38683299';
        mini.arc(p.x, p.z, Math.max(.25, .28 * p.scale), 0, Math.PI * 2);
        mini.fill();
      }
      if(!this.top && detailed.has(p.id)) continue;
      ctx.beginPath();
      ctx.fillStyle = a.category === 'tree'
        ? '#14422f'
        : p.asset === 'Bush' || p.asset === 'Herb'
          ? '#2d5e2ecc'
          : p.asset === 'Fern'
            ? '#3b7834cc'
            : '#578a3ac4';
      const radius = a.category === 'tree'
        ? Math.max(.32, .67 * p.scale)
        : Math.max(.18, Math.min(a.xyz[0]!, a.xyz[2]!) * .45) * p.scale;
      ctx.arc(p.x,p.z,radius,0,Math.PI*2);
      ctx.fill();
    }
    if (this.blocks) for (const b of [...field.blocks,...source.blocked,...region.data.objects])
      fill(ctx,b,'#ef3535bc');
    for(const {boxes,inner} of this.map.walls.joins) for(const area of boxes){
      mini.fillStyle='#ffca60';
      mini.fillRect(area.left,area.top,area.width,area.depth);
      if(inner && area.width===run){
        ctx.strokeStyle='#ffce77';
        ctx.lineWidth=.13;
        ctx.strokeRect(area.left,area.top,area.width,area.depth);
      }
    }
    for (const [index,r] of source.ramps.entries()) {
      if(this.map.walls.joins.some(j=>j.inner && (j.a===r || j.b===r))) continue;
      const {left,right}=this.map.tapers[index]!;
      const length=r.down?run:6;
      const corners=[rampPoint(r,0,-2+left),rampPoint(r,0,2-right),
        rampPoint(r,length,2),rampPoint(r,length,-2)];
      for(const c of [ctx,mini]){
        c.beginPath();
        for(const p of corners) c.lineTo(p.x,p.z);
        c.closePath();
        if(c===mini){
          c.fillStyle='#ffca60';
          c.fill();
        }else{
          c.strokeStyle='#ffce77';
          c.lineWidth=.13;
          c.stroke();
        }
      }
    }
    for (const c of [ctx,mini]) {
      const r = c===mini ? Math.max(.5,size/60) : .68;
      c.beginPath();
      c.arc(region.spawn.x,region.spawn.z,r,0,Math.PI*2);
      c.fillStyle='#39fbd3';
      c.fill();
      c.strokeStyle='#0e3934';
      c.lineWidth=r*.26;
      c.stroke();
    }
    this.marks.needsUpdate=true;
    this.draw();
  }

  preview(points: Point[]) {
    const ctx=this.overlay.getContext('2d')!;
    ctx.fillStyle='#ffcd7288';
    for (const p of points) ctx.fillRect(p.x-2,p.z-2,4,4);
    if (points.length) {
      this.marks.needsUpdate=true;
      this.draw();
    }
  }

  select(p?: Point) {
    this.selected.value.set(p?.x??0,p?.z??0,p?4:0,4);
    this.draw();
  }
  highlight(b?: Area, layer?: 'ground'|'ramp'|'falling'|'rising',circle=false) {
    this.cancelPreview();
    for(const v of this.turns.value) v.set(0,0,0,0);
    this.taper.value.set(0,0,0,0);
    this.brushLayer.value=layer==='ramp'?2:layer==='ground'?1:layer==='falling'?3:layer==='rising'?4:0;
    this.hover.value.set(b?.x??0,b?.z??0,b?.width??0,(circle?-1:1)*(b?.depth??0));
    this.draw();
  }
  cancelPreview(){
    const original=this.rampPreview?.original;
    this.rampPreview=undefined;
    if(!original || !this.floor) return;
    this.floor.geometry.dispose();
    this.floor.geometry=original;
    this.paint(this.map.source);
  }
  previewDiagonal(r:RampAnchor,prepare:()=>CompiledRegion){
    const key=[r.x,r.z,r.down,r.downZ].join('/');
    if(this.rampPreview?.key===key || !this.floor) return;
    this.highlight();
    let next:CompiledRegion;
    try {next=prepare();}
    catch {this.rampPreview={key};return;}
    this.rampPreview={key,original:this.floor.geometry};
    this.floor.geometry=terraceGrid(next.field,next.source.size/2);
    this.paint(next.source);
    this.highlightRamp(r);
  }
  highlightRamp(r:RampAnchor) {
    const box=rampBox(r);
    if(r.downZ){
      const center=rampPoint(r,run/2,0);
      this.hover.value.set(center.x,center.z,run,4);
    }else this.hover.value.set(box.x,box.z,box.width,box.depth);
    this.brushLayer.value=0;
    const source=this.map.source;
    const ramps: RampAnchor[]=source.ramps.includes(r)?source.ramps:[...source.ramps,r];
    const turns=junctions(ramps).filter(j=>j.a===r || j.b===r).flatMap(j=>j.extras);
    this.turns.value.forEach((v,i)=>{
      const box=turns[i];
      if(box) v.set(box.left+box.width/2,box.top+box.depth/2,box.width,box.depth);
      else v.set(0,0,0,0);
    });
    const {left,right}=measureTop({...source,ramps},r,this.map.base);
    this.heading.value.set(r.down??0,r.downZ??0);
    this.taper.value.set(left,right,r.downZ?1:r.down??0,r.axis==='x'?1:0);
    this.draw();
  }
  fit() {
    const { min,max } = this.map.field;
    this.target.set(0,(min+max)/2,0);
    const aspect=this.host.clientWidth/this.host.clientHeight;
    const size=this.map.source.size;
    this.span=this.top ? 1.18*size*Math.max(1,1/aspect)
      : 1.08*Math.max(size*Math.SQRT2/aspect,size+.82*(max-min));
    this.draw();
  }
  zoom(factor: number) {
    this.span=MathUtils.clamp(this.span*factor,5,850);
    this.draw();
  }
  pan(dx:number,dy:number) {
    const k=this.span/this.host.clientHeight;
    const angle=this.top ? 0 : MathUtils.degToRad(settings.camera.azimuthDegrees);
    const s=Math.sin(angle),c=Math.cos(angle);
    const v=dy/(this.top ? 1 : Math.sin(MathUtils.degToRad(settings.camera.elevationDegrees)));
    this.target.x-=k*(dx*c+v*s);
    this.target.z-=k*(v*c-dx*s);
    const edge=this.map.source.size/2;
    this.target.x=MathUtils.clamp(this.target.x,-edge,edge);
    this.target.z=MathUtils.clamp(this.target.z,-edge,edge);
    this.draw();
  }
  private project() {
    const {clientWidth:w,clientHeight:h}=this.host;
    const a=this.span/2,b=a*w/h;
    const cam=this.camera;
    Object.assign(cam,{left:-b,right:b,top:a,bottom:-a});
    if(this.top) {
      cam.up.set(0,0,-1);
      cam.position.set(0,600,0);
    } else {
      cam.up.set(0,1,0);
      cam.position.setFromSphericalCoords(600,MathUtils.degToRad(90-settings.camera.elevationDegrees),
        MathUtils.degToRad(settings.camera.azimuthDegrees));
    }
    cam.position.add(this.target);
    cam.lookAt(this.target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  pick(e: PointerEvent) {
    if (!this.floor) return;
    const rect=this.host.getBoundingClientRect();
    this.project();
    this.floor.updateMatrixWorld();
    this.ray.setFromCamera(new Vector2((e.clientX-rect.left)*2/rect.width-1,
      1-(e.clientY-rect.top)*2/rect.height),this.camera);
    // O cursor continua sobre a escarpa original enquanto a prévia substitui a grade.
    const shown=this.floor.geometry;
    if(this.rampPreview?.original) this.floor.geometry=this.rampPreview.original;
    const p=this.ray.intersectObject(this.floor,false)[0]?.point;
    this.floor.geometry=shown;
    if (p && Math.max(Math.abs(p.x),Math.abs(p.z))<this.map.source.size/2) return p;
  }
  screenPoint(e:PointerEvent){
    const rect=this.host.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  projectPoint(x:number,z:number){
    const v=new Vector3(x,this.map.field.height(x,z),z).project(this.camera);
    return {x:(v.x+1)*this.host.clientWidth/2,y:(1-v.y)*this.host.clientHeight/2};
  }
  drawGuides(){
    const canvas=this.guides;
    const w=this.host.clientWidth,h=this.host.clientHeight;
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d')!;
    ctx.clearRect(0,0,w,h);
    if(this.selection.size && !this.groupPreview){
      ctx.fillStyle='#75efff';
      ctx.strokeStyle='#092c40';
      ctx.lineWidth=2;
      ctx.beginPath();
      for(const o of this.map.source.objects) if(this.selection.has(o.id)){
        const p=this.projectPoint(o.x,o.z);
        ctx.moveTo(p.x+5,p.y);
        ctx.arc(p.x,p.y,5,0,Math.PI*2);
      }
      ctx.fill();ctx.stroke();
    }
    if(this.groupPreview){
      const {rows,reason}=this.groupPreview;
      const half=this.map.source.size/2;
      const limit=(v:number)=>Math.max(-half,Math.min(half,v));
      ctx.lineWidth=2;
      ctx.strokeStyle=reason?'#ff6666':'#60ffae';
      ctx.fillStyle=reason?'#ff303047':'#40ff9833';
      ctx.beginPath();
      for(const p of rows){
        const {area}=footprint(p);
        const hw=area.width/2,hd=area.depth/2;
        if(Math.abs(p.x)>half+hw || Math.abs(p.z)>half+hd) continue;
        for(const [i,[x,z]] of [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].entries()){
          const q=this.projectPoint(limit(p.x+x!),limit(p.z+z!));
          if(i) ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);
        }
        ctx.closePath();
        const c=this.projectPoint(limit(p.x),limit(p.z));
        ctx.moveTo(c.x+3,c.y);
        ctx.arc(c.x,c.y,3,0,Math.PI*2);
      }
      ctx.fill();ctx.stroke();
    }
    if(this.brush){
      const {p,radius,erase}=this.brush;
      const half=this.map.source.size/2;
      ctx.beginPath();
      for(let i=0;i<=96;i++){
        const angle=i*Math.PI/48;
        const x=p.x+radius*Math.cos(angle),z=p.z+radius*Math.sin(angle);
        const limit=(v:number)=>Math.max(-half+.001,Math.min(half-.001,v));
        const q=this.projectPoint(limit(x),limit(z));
        ctx.lineTo(q.x,q.y);
      }
      ctx.closePath();
      ctx.fillStyle=erase?'#ff665533':'#79ff9533';
      ctx.strokeStyle=erase?'#ff8575':'#a4ffb6';
      ctx.lineWidth=2;
      ctx.fill();ctx.stroke();
    }
    const r=this.marquee;
    if(r){
      ctx.fillStyle='#55cfff33';ctx.strokeStyle='#75eaff';
      ctx.fillRect(r.x,r.y,r.w,r.h);
      ctx.strokeRect(r.x,r.y,r.w,r.h);
    }
  }
  draw() {
    if (this.frame) return;
    this.frame=requestAnimationFrame(()=>{
      this.frame=0;
      const {clientWidth:w,clientHeight:h}=this.host;
      if(!this.floor || !w || !h) return;
      this.project();
      const canvas=this.renderer.domElement;
      if(canvas.clientWidth!==w || canvas.clientHeight!==h) this.renderer.setSize(w,h);
      this.models.group.visible=!this.top;
      this.contact.value=this.top?0:1;
      this.renderer.render(this.scene,this.camera);
      this.drawGuides();
      document.getElementById('zoom')!.textContent=unit(100*settings.camera.viewHeight/this.span)+'%';
    });
  }
}
export { rampBox };
