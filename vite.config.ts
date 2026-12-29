import { existsSync, createReadStream, readFileSync } from 'node:fs';
import { defineConfig, type Connect } from 'vite';

// Apenas dados. Nunca execute o bundle experimental nem copie arte privada para dist.
const packs = new Map([
  ['bosque', ['m2510/processed/bosque.js', 'const pinaviaBase=']],
  ['sprites', ['m2510/processed/sprites.js', 'const architecturePNG=']],
  ['village', ['m2511/processed/village.js', 'const ambientPNG=']],
] as const);
function privateAssets(server: { middlewares: Connect.Server }) {
  server.middlewares.use((req, res, next) => {
    const root = new URL('./local-assets/', import.meta.url);
    const send = () => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
    };
    for (const [key, [path, prefix]] of packs) {
      if (req.url !== '/pinavia/' + key + '.json') continue;
      const url = new URL(path, root);
      if (!existsSync(url)) return next();
      send();
      createReadStream(url, { start: prefix.length }).on('error', next).pipe(res);
      return;
    }
    if (req.url !== '/pinavia/terrain.json') return next();
    const url = new URL('m2511/Pinavia-M2511-Ambientacao.html', root);
    if (!existsSync(url)) return next();
    const source = readFileSync(url, 'utf8');
    const terrain: Record<string, string> = {};
    for (const [id, name] of Object.entries({
      fb: 'earth',
      mb: 'grass',
      vb: 'roof',
      bb: 'stone',
      Sb: 'wall',
      wb: 'wood',
    })) {
      const marker = id + '=`data:image/webp;base64,';
      const offset = source.indexOf(marker);
      if (offset < 0) return next();
      const start = offset + 4;
      terrain[name] = source.slice(start, source.indexOf('`', start));
    }
    send();
    res.end(JSON.stringify(terrain));
  });
}

export default defineConfig({
  plugins: [{ name: 'pinavia-local', configureServer: privateAssets, configurePreviewServer: privateAssets }],
  base: './',
  define: {
    'import.meta.env.HAS_PINAVIA':
      [...packs.values()].every(([file]) => existsSync(new URL('./local-assets/' + file, import.meta.url))) &&
      existsSync(new URL('./local-assets/m2511/Pinavia-M2511-Ambientacao.html', import.meta.url)),
    'import.meta.env.HAS_LOCAL_STONE': existsSync(
      new URL('./local-assets/pinavia/Stone_1.glb', import.meta.url),
    ),
    'import.meta.env.HAS_LOCAL_ROCK': existsSync(
      new URL('./local-assets/pinavia/SM_RP2_Rock_2m_0.glb', import.meta.url),
    ),
  },
});
