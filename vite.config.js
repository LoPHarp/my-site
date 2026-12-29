import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import i18n from './i18n.plugin.js'

// GitHub Pages: https://<user>.github.io/my-site/
export default defineConfig({
  base: '/my-site/',
  plugins: [react(), i18n()],
  build: {
    // Три страницы: сам сайт, игра NEON FRONT и лёгкая страница-портфолио.
    rolldownOptions: { input: { main: 'index.html', neonfront: 'neonfront/index.html', portfolio: 'portfolio/index.html' } },
    // Модели игры лежат в коде, поэтому один кусок получается большим.
    chunkSizeWarningLimit: 1800,
  },
})
