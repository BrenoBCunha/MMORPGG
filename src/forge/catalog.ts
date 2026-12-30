import village from '../data/regions/village.json' with { type: 'json' };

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

type Asset = {
  category: 'building' | 'tree' | 'plant' | 'rock' | 'prop';
  id: string;
  file: string;
  xyz: number[];
  pivot: number[];
  boxes: number[][];
  rotation: 'fixed' | 'free';
};

export const assets = new Map<string, Asset>();
for (const m of village.arch) {
  assets.set(m.id, { id: m.id, category: 'building', file: 'variants' in m ? 'pinavia/sprites.json#' + m.id + '_B' : 'pinavia/village.json#' + m.id,
    xyz: m.xyz, pivot: m.pivot, boxes: m.boxes, rotation: 'fixed' });
}
for (const m of Object.values(village.outdoors)) {
  const plant = ['Bush','Grass','Herb','Fern'].includes(m.id);
  assets.set(m.id, { id: m.id, category: plant ? 'plant' : ['Stone','Moss'].includes(m.id) ? 'rock' : 'prop',
    file: 'pinavia/village.json#' + m.id, xyz: m.xyz, pivot: 'pivot' in m ? m.pivot : [0,0,0],
    boxes: plant ? [] : [[0, 0, m.xyz[0]!, m.xyz[2]!]], rotation: 'live' in m ? 'free' : 'fixed' });
}
// Cada família usa o pacote de profundidade e recorte solar de Pinávia.
for (const id of ['lol0','lol1','lol2','lol3','ph0','ph1','ph2','ph3']) {
  const height = id === 'lol3' ? 2.5 : id === 'lol2' ? 5 : 7;
  assets.set(id, { id, category: 'tree', file: 'pinavia/bosque.json#sprites/' + id + '_80',
    xyz: [0.6, height, 0.6], pivot: [0,0,0], boxes: [[0,0,0.6,0.6]], rotation: 'fixed' });
}
