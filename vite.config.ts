import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'forge.html'] } },
  plugins: [{
    name: 'shared-game-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!-- game-shell -->')) return html;
        const shell = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
        return shell.replace('/src/game.ts', '/src/forge/main.ts').replace('<title>MMORPG', '<title>World Forge');
      },
    },
  }],
  define: {
    'import.meta.env.HAS_PINAVIA': ['bosque', 'sprites', 'village', 'terrain'].every((name) =>
      existsSync(new URL('./public/pinavia/' + name + '.json', import.meta.url)),
    ),
    'import.meta.env.HAS_LOCAL_STONE': existsSync(
      new URL('./local-assets/pinavia/Stone_1.glb', import.meta.url),
    ),
    'import.meta.env.HAS_LOCAL_ROCK': existsSync(
      new URL('./local-assets/pinavia/SM_RP2_Rock_2m_0.glb', import.meta.url),
    ),
  },
});
