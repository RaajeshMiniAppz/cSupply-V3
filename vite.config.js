import { defineConfig } from 'vite';

// V3 is mounted under https://csupply.miniappz.in/v3/.
// Without a scoped base, Vite emits /assets/* URLs at the domain root.
export default defineConfig({
  base: '/v3/',
  build: { outDir: 'dist', emptyOutDir: true },
});
