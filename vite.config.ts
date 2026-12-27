import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: {
    'import.meta.env.HAS_LOCAL_ROCK': existsSync(
      new URL('./local-assets/pinavia/SM_RP2_Rock_2m_0.glb', import.meta.url),
    ),
  },
});
