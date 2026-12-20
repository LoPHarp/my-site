import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages: https://<user>.github.io/my-site/
export default defineConfig({
  base: '/my-site/',
  plugins: [react()],
})
