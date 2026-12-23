import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import i18n from './i18n.plugin.js'

// GitHub Pages: https://<user>.github.io/my-site/
export default defineConfig({
  base: '/my-site/',
  plugins: [react(), i18n()],
})
