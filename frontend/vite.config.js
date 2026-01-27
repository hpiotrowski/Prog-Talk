import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    host: '0.0.0.0',
    https: {
      key: fs.readFileSync(path.resolve(__dirname, 'ssl/key.pem')),
      cert: fs.readFileSync(path.resolve(__dirname, 'ssl/cert.pem')),
    },
    proxy: {
      '/auth': { target: 'https://progtalk-backend:3000', secure: false },
      '/topics': { target: 'https://progtalk-backend:3000', secure: false },
      '/posts': { target: 'https://progtalk-backend:3000', secure: false },
      '/tags': { target: 'https://progtalk-backend:3000', secure: false },
      '/admin': { target: 'https://progtalk-backend:3000', secure: false },
      '/users': { target: 'https://progtalk-backend:3000', secure: false },
      '/notifications': { target: 'https://progtalk-backend:3000', secure: false },
      '/socket.io': {
        target: 'https://progtalk-backend:3000',
        ws: true,
        secure: false
      },
    },
  },
})
