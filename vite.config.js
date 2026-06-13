import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the build relocatable — works on any GitHub Pages path
// (https://user.github.io/manga-vault/) without configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: { api: 'modern-compiler' },
    },
  },
});
