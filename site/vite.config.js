import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// The 3D book lives in ../experiments/book-flip and is shared with this site.
export default defineConfig({
  // The book's pictures (/art/...) are served straight from the experiment.
  publicDir: resolve(import.meta.dirname, '../experiments/book-flip/public'),
  resolve: {
    // The book's imports (three, gsap, fonts) come from this folder's
    // node_modules, since only site/ is installed when it's put online.
    dedupe: ['three', 'gsap', 'lil-gui', '@fontsource/lora'],
  },
  server: { fs: { allow: ['..'] } },
  build: {
    chunkSizeWarningLimit: 800, // Three.js alone is about 650 kB; it loads after the text
    rollupOptions: {
      input: {
        // The series home, then each recipe's pages.
        home: resolve(import.meta.dirname, 'index.html'),
        bookFlip: resolve(import.meta.dirname, 'book-flip/index.html'),
        bookFlipDemo: resolve(import.meta.dirname, 'book-flip/demo/index.html'),
        watercolorScroll: resolve(import.meta.dirname, 'watercolor-scroll/index.html'),
      },
    },
  },
});
