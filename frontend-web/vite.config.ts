import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Web history routes resolve assets from the deployment root. Electron overrides this with --base=./.
  base: '/',
  plugins: [react()],
  server: {
    port: 3000,
  },
})
