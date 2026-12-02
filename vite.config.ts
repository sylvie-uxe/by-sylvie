import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base: the same build works at https://sylvie-uxe.github.io/by-sylvie/
// today and at https://by-sylvie.com/ once the custom domain is set up.
export default defineConfig({
  base: './',
  plugins: [react()],
});
