import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/topics': 'http://localhost:3000',
      '/posts': 'http://localhost:3000',
      '/tags': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
      '/users': 'http://localhost:3000',
    },
  },
})
