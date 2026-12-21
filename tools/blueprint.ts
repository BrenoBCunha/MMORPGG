import { loadRegion } from '../src/world/region.ts';
import type { RegionData } from '../src/world/region.ts';

export const palette = {
  ground: '#ffffff',
  building: '#ff0000',
  spawn: '#0000ff',
  exit: '#ffff00',
};

export function convertPlan(size: number, pixels: Uint8ClampedArray, radius: number): RegionData {
  if (![32, 64, 128].includes(size) || pixels.length !== size * size * 4) {
    throw new Error('Use uma planta quadrada de 32, 64 ou 128 pixels de lado.');
  }
  const colors = new Set(Object.values(palette));
  const cells: string[] = [];
  const halfSize = size / 2;
  const region: RegionData = {
    schemaVersion: 1, id: 'campo-teste', name: 'Campo de testes', halfSize,
    start: 'inicio', spawns: [], objects: [], exits: [],
  };

  for (let i = 0; i < size * size; i++) {
    const offset = i * 4;
    const rgb = Array.from(pixels.subarray(offset, offset + 3), n => n.toString(16).padStart(2, '0'));
    const color = '#' + rgb.join('');
    if (!colors.has(color) || pixels[offset + 3] !== 255) {
      throw new Error(`Cor ou transparência inválida na coluna ${i % size + 1}, linha ${Math.floor(i / size) + 1}.`);
    }
    cells.push(color);
  }

  // Junta retângulos inteiros para evitar um colisor em cada pixel.
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const index = row * size + col;
      const color = cells[index]!;
      if (color === palette.ground) continue;
      if (color === palette.spawn) {
        region.spawns.push({ id: 'inicio', x: col + 0.5 - halfSize, z: row + 0.5 - halfSize, headingDegrees: 20 });
        continue;
      }
      let width = 1;
      while (col + width < size && cells[index + width] === color) width++;
      let depth = 0;
      while (row + depth < size && cells[index + depth * size] === color) {
        const start = index + depth * size;
        const leftConnected = col > 0 && cells[start - 1] === color;
        const rightConnected = col + width < size && cells[start + width] === color;
        if (leftConnected || rightConnected || cells.slice(start, start + width).some(c => c !== color)) {
          throw new Error('Desenhe retângulos preenchidos. Separe os da mesma cor com espaço branco.');
        }
        cells.fill(palette.ground, start, start + width);
        depth++;
      }
      const nextRow = index + depth * size;
      if (cells.slice(nextRow, nextRow + width).includes(color)) {
        throw new Error('Separe os retângulos da mesma cor com espaço branco.');
      }
      const box = { x: col + width / 2 - halfSize, z: row + depth / 2 - halfSize, width, depth };
      if (color === palette.exit) {
        const number = region.exits.length + 1;
        region.exits.push({ id: 'saida-' + number, name: 'Saída ' + number, enabled: false, ...box, height: 1.2 });
      } else {
        region.objects.push({ id: 'bloco-' + (region.objects.length + 1), ...box, height: 1.5 });
      }
    }
  }
  if (region.spawns.length !== 1) throw new Error('Marque exatamente um pixel azul para o início.');
  if (region.objects.length + region.exits.length > 80) {
    throw new Error('Simplifique a planta para até 80 blocos e saídas neste protótipo.');
  }
  return loadRegion(region, radius).data;
}
