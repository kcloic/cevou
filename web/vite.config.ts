import { defineConfig, searchForWorkspaceRoot } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { svelteTesting } from '@testing-library/svelte/vite'

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  plugins: [svelte(), svelteTesting()],
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../assets/fonts'] },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    css: { include: [/app\.css/] },
  },
})
