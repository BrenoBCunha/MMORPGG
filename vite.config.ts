import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: {
    'import.meta.env.HAS_PALADIN': existsSync(new URL('./local-assets/paladin-local.glb', import.meta.url)),
  },
});
