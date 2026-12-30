import village from '../data/regions/village.json' with { type: 'json' };

export const cliffs = [
  ['a','Rock 030'], ['c','Rock Face'], ['027','Rock 027'], ['058','Rock 058'],
  ['dry','Dry Ground Rocks'], ['mud','Dry Mud Field 001'],
] as const;

export const materials = [
  ...['grass', 'earth', 'stone'].map(id => ({ id, category: 'ground', file: 'pinavia/terrain.json#' + id })),
  ...cliffs.map(([id, name]) => ({ id, name, category: 'cliff', file: 'terraces/' + id + '.jpg' })),
];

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
