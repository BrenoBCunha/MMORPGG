import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'forge.html'] } },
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
