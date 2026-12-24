import { drawPilot } from './pilot.ts';
import prototype from '../src/data/prototype.json' with { type: 'json' };
import { convertPlan, palette } from './blueprint.ts';

const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d', { willReadFrequently: true })!;
const status = document.querySelector<HTMLElement>('#result')!;
const fileInput = document.querySelector<HTMLInputElement>('#file')!;
const save = document.querySelector<HTMLButtonElement>('#export')!;
const legend = document.querySelector('#legend')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const labels = {
  grass: 'Gramado livre', woods: 'Bosque livre', road: 'Estrada livre',
  water: 'Água sólida', limit: 'Rocha sólida', house: 'Casa sólida', ruin: 'Ruína sólida',
  ground: 'Terreno livre',
  building: 'Bloco sólido · retângulo',
  spawn: 'Início · um único pixel',
  exit: 'Saída bloqueada · retângulo',
};

for (const key of Object.keys(palette) as (keyof typeof palette)[]) {
  const row = document.createElement('li');
  const swatch = document.createElement('i');
  const hex = document.createElement('code');
  swatch.style.backgroundColor = palette[key];
  hex.textContent = palette[key];
  row.append(swatch, labels[key], hex);
  legend.append(row);
}

function download(url: string, name: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = url;
  link.click();
}

function convert() {
  const size = canvas.width;
  const pixels = context.getImageData(0, 0, size, size).data;
  const region = convertPlan(size, pixels, prototype.player.radius);
  status.textContent = `${size} × ${size} unidades · Blocos: ${region.objects.length} · Saídas: ${region.exits.length}`;
  play.disabled = false;
  play.onclick = () => {
    sessionStorage.setItem('region-preview', JSON.stringify(region));
    location.href = '/?mapa=previa';
  };
  save.disabled = false;
  save.onclick = () => {
    const blob = new Blob([JSON.stringify(region, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    download(url, 'campo-teste.json');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
}

context.fillStyle = palette.ground;
context.fillRect(0, 0, 32, 32);
context.fillStyle = palette.building;
context.fillRect(13, 11, 6, 2);
context.fillRect(20, 16, 3, 3);
context.fillRect(10, 18, 2, 3);
context.fillStyle = palette.spawn;
context.fillRect(16, 16, 1, 1);
context.fillStyle = palette.exit;
context.fillRect(14, 0, 4, 1);
document.querySelector('#pilot')!.addEventListener('click', () => {
  canvas.width = canvas.height = 64;
  drawPilot((kind, x, y, width, depth) => {
    context.fillStyle = palette[kind];
    context.fillRect(x, y, width, depth);
  });
  convert();
});
document.querySelector('#example')!.addEventListener('click', () => download(canvas.toDataURL(), 'planta-exemplo.png'));
convert();

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  fileInput.disabled = true;
  play.disabled = true;
  save.disabled = true;
  save.onclick = null;
  fileInput.value = '';
  try {
    if (file.type !== 'image/png') throw new Error('Selecione um arquivo PNG.');
    const image = await createImageBitmap(file, { colorSpaceConversion: 'none' });
    try {
      if (image.width !== image.height || ![32, 64, 128].includes(image.width)) {
        throw new Error('Use um PNG quadrado de 32, 64 ou 128 pixels de lado.');
      }
      canvas.width = image.width;
      canvas.height = image.height;
      context.drawImage(image, 0, 0);
      convert();
    } finally {
      image.close();
    }
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Erro ao ler o PNG.';
  } finally {
    fileInput.disabled = false;
  }
});
