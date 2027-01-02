import village from '../data/regions/village.json' with { type: 'json' };
import {librariesForSection,librariesOfModel,UNASSIGNED_SUBGROUP} from './model-libraries.ts';

export const cliffs = [
  ['a','Rock 030'], ['c','Rock Face'], ['027','Rock 027'], ['058','Rock 058'],
  ['dry','Dry Ground Rocks'], ['mud','Dry Mud Field 001'],
] as const;

// Ordem persistente da máscara. Adições sempre no fim, mesmo com a paleta filtrada.
export const materials = [
  {id:'grass', name:'Grama', group:'Grama', file:'pinavia/terrain.json#grass'},
  {id:'earth', name:'Terra', group:'Terra', file:'pinavia/terrain.json#earth'},
  {id:'stone', name:'Pedra', group:'Pedra', file:'pinavia/terrain.json#stone'},
  ...cliffs.map(([id,name])=>({id:String(id),name:String(name),
    group:id==='mud'?'Terra':'Pedra',file:'terraces/'+id+'.jpg'})),
  {id:'gravel',name:'Gravel 035',group:'Cascalho',file:'river/gravel.png'},
  {id:'pebbles',name:'Ganges River Pebbles',group:'Cascalho',file:'river/pebbles.png'},
  {id:'river-rocks',name:'River Small Rocks',group:'Outras',file:'river/rocks.png'},
].map((item,index)=>({...item,category:index<3?'ground':'cliff'}));

export const tiles=materials.filter(m=>m.category==='cliff');
export const paintCodes='0123456789abcdefghijklmnopqrstuvwxyz'.slice(0,materials.length);
export type TileScale={id:string;scale:number};
export function validScales(values:unknown,extra:{id:string}[]=[]): values is TileScale[] {
  return Array.isArray(values) && values.length<=materials.length+extra.length &&
    values.every(v=>v && (materials.some(m=>m.id===v.id) || extra.some(m=>m.id===v.id)) && Number.isFinite(v.scale) &&
      v.scale>=.25 && v.scale<=4) && new Set(values.map(v=>v.id)).size===values.length;
}

export type Asset = {
  category: 'building' | 'tree' | 'plant' | 'rock' | 'prop';
  id: string;
  file: string;
  xyz: number[];
  pivot: number[];
  boxes: number[][];
  rotation: 'fixed' | 'free';
};

export const forgeLiveProps = new Set(['Well', 'Stall', 'Wood', 'Bale', 'Cart', 'Log', 'Stone', 'Moss']);

export const assets = new Map<string, Asset>();
for (const m of village.arch) {
  assets.set(m.id, { id: m.id, category: 'building', file: 'variants' in m ? 'pinavia/sprites.json#' + m.id + '_B' : 'pinavia/village.json#' + m.id,
    xyz: m.xyz, pivot: m.pivot, boxes: m.boxes, rotation: 'fixed' });
}
for (const m of Object.values(village.outdoors)) {
  const plant = ['Bush','Grass','Herb','Fern'].includes(m.id);
  const live = 'live' in m || forgeLiveProps.has(m.id);
  assets.set(m.id, { id: m.id, category: plant ? 'plant' : ['Stone','Moss'].includes(m.id) ? 'rock' : 'prop',
    file: forgeLiveProps.has(m.id) ? 'forge/props/' + m.id + '.glb' : 'pinavia/village.json#' + m.id,
    xyz: m.xyz, pivot: 'pivot' in m ? m.pivot : [0,0,0],
    boxes: plant ? [] : [[0, 0, m.xyz[0]!, m.xyz[2]!]], rotation: live ? 'free' : 'fixed' });
}
type TreeMeta = {
  height: number;
  trunk: number;
  name: string;
  subgroup: string;
  species: string;
  author: string;
  origin: string;
  license: string;
};

const treeSpecs: Record<string, TreeMeta> = {
  lol0: { height: 7, trunk: 0.6, name: 'Abeto alto A', subgroup: 'Árvores LOLIPOP', species: 'abeto-lolipop', author: 'LOLIPOP', origin: 'Realistic fir trees pack', license: 'CC BY 4.0' },
  lol1: { height: 7, trunk: 0.6, name: 'Abeto alto B', subgroup: 'Árvores LOLIPOP', species: 'abeto-lolipop', author: 'LOLIPOP', origin: 'Realistic fir trees pack', license: 'CC BY 4.0' },
  lol2: { height: 5, trunk: 0.45, name: 'Abeto médio', subgroup: 'Árvores LOLIPOP', species: 'abeto-lolipop', author: 'LOLIPOP', origin: 'Realistic fir trees pack', license: 'CC BY 4.0' },
  lol3: { height: 2.5, trunk: 0.35, name: 'Abeto jovem', subgroup: 'Árvores LOLIPOP', species: 'abeto-lolipop', author: 'LOLIPOP', origin: 'Realistic fir trees pack', license: 'CC BY 4.0' },
  ph0: { height: 9, trunk: 0.6, name: 'Abeto nórdico A', subgroup: 'Árvores Poly Haven', species: 'abeto-poly-haven', author: 'Poly Haven', origin: 'Fir Tree 01', license: 'CC0 1.0' },
  ph1: { height: 7, trunk: 0.6, name: 'Abeto nórdico B', subgroup: 'Árvores Poly Haven', species: 'abeto-poly-haven', author: 'Poly Haven', origin: 'Fir Tree 01', license: 'CC0 1.0' },
  ph2: { height: 9.5, trunk: 0.6, name: 'Pinheiro alto A', subgroup: 'Árvores Poly Haven', species: 'pinheiro-poly-haven', author: 'Poly Haven', origin: 'Pine Tree 01', license: 'CC0 1.0' },
  ph3: { height: 7.5, trunk: 0.6, name: 'Pinheiro alto B', subgroup: 'Árvores Poly Haven', species: 'pinheiro-poly-haven', author: 'Poly Haven', origin: 'Pine Tree 01', license: 'CC0 1.0' },
};

const plantSpecs = [
  { id: 'Bush', name: 'Arbusto cheio', subgroup: 'Arbustos', species: 'arbusto-cheio', origin: 'shrub_02 (Pinávia M2.5.11)' },
  { id: 'Herb', name: 'Arbusto baixo', subgroup: 'Arbustos', species: 'arbusto-baixo', origin: 'shrub_01 (Pinávia M2.5.11)' },
  { id: 'Grass', name: 'Touceira de grama', subgroup: 'Gramíneas', species: 'graminea', origin: 'grass_medium_02 (Pinávia M2.5.11)' },
  { id: 'Fern', name: 'Samambaia', subgroup: 'Samambaias', species: 'samambaia', origin: 'fern_02 (Pinávia M2.5.11)' },
] as const;

// Cada família usa o pacote de profundidade e recorte solar de Pinávia.
for (const [id, spec] of Object.entries(treeSpecs)) {
  assets.set(id, {
    id, category: 'tree', file: 'pinavia/bosque.json#sprites/' + id + '_80',
    xyz: [spec.trunk, spec.height, spec.trunk], pivot: [0, 0, 0],
    boxes: [[0, 0, spec.trunk, spec.trunk]], rotation: 'fixed',
  });
}

// Trecho de 2 m da primeira cerca em village-plan, com a mesma seção física.
assets.set('Fence',{id:'Fence',category:'prop',file:'pinavia/terrain.json#wood',
  xyz:[2,1.05,.16],pivot:[0,0,0],boxes:[[0,0,2,.16]],rotation:'free'});

const props=[
  ['Bench','Banco de madeira','Mobiliário'],['Stall','Banca de mercado','Mobiliário'],
  ['Anvil','Bigorna','Ofícios'],['Well','Poço','Ofícios'],
  ['Cart','Carroça','Transporte'],['Wheelbarrow','Carrinho de mão','Transporte'],
  ['BarrelTap','Barril com torneira','Provisões'],['Bucket','Balde','Provisões'],
  ['AppleBasket','Cesta de maçãs','Provisões'],['Sack','Saco','Provisões'],
  ['Bale','Fardo de feno','Provisões'],['Wood','Lenha','Provisões'],
  ['Stone','Pedra texturizada','Pedras'],['Moss','Pedra com musgo','Pedras'],
  ['Log','Tronco caído','Madeira natural'],['Stump','Toco','Madeira natural'],
] as const;
export const allowsDetail=(id:string)=>assets.get(id)?.category==='rock' || id.startsWith('glb-');

export type Section = 'tree' | 'building' | 'prop' | 'rock';
type Presentation = {
  name: string; section: Section; subgroup: string; species: string;
  render: '3D' | 'Depth Impostor' | 'Sprite';
  author: string; origin: string; license: string; preview: string;
  depth?: string; shadow: string; ao: string;
  entrances?: number[][]; sink: number;
  dimensionsKey?: string; ppm?:number;
};

export function publish(id: string, info: Presentation) {
  const asset = assets.get(id)!;
  return {
    ...asset, ...info, orientation: 0, scale: 1, minScale: .1, maxScale: 5,
    blocking: asset.boxes.length > 0,
    coreRatio: asset.category === 'plant' ? .35 : 1,
    densityPpm: info.ppm??(asset.category==='building'?96:info.render==='3D'?0:80),
    footprint: [asset.xyz[0]!, asset.xyz[2]!] as const,
  };
}
export const catalog = [
  ...Object.entries(treeSpecs).map(([id, spec]) => publish(id, {
    section: 'tree', name: spec.name, subgroup: spec.subgroup, species: spec.species,
    render: 'Depth Impostor', sink: 0, dimensionsKey: 'height',
    preview: 'color', depth: 'z', shadow: 'sun/' + id, ao: 'Captura e contato do tronco',
    author: spec.author, origin: spec.origin, license: spec.license,
  })),
  ...plantSpecs.map(spec => {
    const model = village.outdoors[spec.id];
    return publish(spec.id, {
      section: 'tree', name: spec.name, subgroup: spec.subgroup, species: spec.species,
      render: 'Depth Impostor', sink: model.sink,
      preview: spec.id, depth: spec.id + '_depth', shadow: spec.id + '_sun', ao: 'Contato da vegetação',
      author: 'Poly Haven', origin: spec.origin, license: 'CC0 1.0',
    });
  }),
  ...village.arch.map(m => publish(m.id, {
    section: 'building', name: m.id.replaceAll('_', ' '), subgroup: 'Estruturas', species: m.id.toLowerCase(),
    render: 'Depth Impostor', sink: m.sink,
    entrances: [m.door, ...village.access.filter(a => a.id === m.id + '_side').map(a => [a.x - m.x, a.z - m.z])],
    preview: m.id + ('variants' in m ? '_B' : ''), depth: m.id + ('variants' in m ? '_96_depth' : '_depth'),
    shadow: m.id + '_sun', ao: m.id + '_contact',
    author: 'Autor do projeto · Gemini e Meshy AI', origin: 'Pinávia ' + ('variants' in m ? 'M2.5.10' : 'M2.5.11'),
    license: 'Derivados autorizados em M2.5.11',
  })),
  ...props.map(([id,name,subgroup])=>{
    const m=village.outdoors[id];
    const credits=id==='Cart'
      ? {author:'Dominik Biały',origin:'Modular Wooden Carts',license:'CC BY 4.0'}
      : allowsDetail(id) || id==='Log' || id==='Stump'
        ? {author:'Poly Haven',origin:'source' in m?m.source:id,license:'CC0 1.0'}
        : {author:'Agent On Air',origin:'50 Medieval Props',license:'CC0 1.0'};
    return publish(id,{...credits,section:allowsDetail(id)?'rock':'prop',name,subgroup,species:id,ao:'Contato no terreno',
      ...('live' in m
        ? {render:'3D' as const,sink:.012,preview:'3D',shadow:'Malha'}
        : forgeLiveProps.has(id)
          ? {render:'3D' as const,sink:m.sink,preview:'3D',shadow:'Malha'}
          : {render:'Depth Impostor' as const,sink:m.sink,preview:id,ppm:m.ppm,depth:id+'_depth',shadow:id+'_sun'})});
  }),
  publish('Fence',{section:'prop',name:'Cerca de madeira',subgroup:'Cercas',species:'cerca',
    render:'3D',sink:0,preview:'3D',shadow:'Malha',ao:'Contato no terreno',
    author:'Projeto e Poly Haven',origin:'Cerca de Pinávia e texturas do terreno',license:'Geometria do projeto · texturas CC0'}),
];
export type CatalogItem = typeof catalog[number];
export const published = new Map(catalog.map(item => [item.id, item]));
export const vegetationCatalog = catalog.filter(item => item.section === 'tree');
export type CatalogBucket={
  key:string;
  label:string;
  items:CatalogItem[];
  libraryId?:string;
};
export function catalogBuckets(section:Section):CatalogBucket[]{
  const buckets:CatalogBucket[]=[];
  const byBuiltin=new Map<string,CatalogBucket>();
  for(const item of catalog){
    if(item.section!==section || item.id.startsWith('glb-')) continue;
    let bucket=byBuiltin.get(item.subgroup);
    if(!bucket){
      bucket={key:'builtin:'+item.subgroup,label:item.subgroup,items:[]};
      byBuiltin.set(item.subgroup,bucket);
      buckets.push(bucket);
    }
    bucket.items.push(item);
  }
  if(section==='prop' || section==='rock'){
    for(const lib of librariesForSection(section)){
      const items=lib.modelIds
        .map(id=>published.get(id))
        .filter((item):item is CatalogItem=>Boolean(item && item.section===section));
      if(items.length) buckets.push({key:'lib:'+lib.id,label:lib.name,items,libraryId:lib.id});
    }
    const unassigned=catalog.filter(
      item=>item.section===section && item.id.startsWith('glb-') && librariesOfModel(item.id,section).length===0,
    );
    if(unassigned.length) buckets.push({key:'unassigned',label:UNASSIGNED_SUBGROUP,items:unassigned});
  }
  return buckets;
}
export function subgroupsOf(section: Section) {
  return catalogBuckets(section).map(b=>b.label);
}
