import {defineConfig} from 'vite';

export default defineConfig({
  publicDir:false,
  build:{
    target:'es2020',
    chunkSizeWarningLimit:1100,
    rollupOptions:{input:'arena.html'}
  }
});
