import { defineConfig } from 'vite';

// The address the site lives at is given when building, e.g.
//   vite build --base /watercolor-scroll/demo/
// so this file doesn't need to know it.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        paintTest: 'paint-test.html', // step c: the paint-in effect on one picture, with sliders
      },
    },
  },
});
