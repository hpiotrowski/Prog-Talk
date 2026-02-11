import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const https = fs.existsSync(path.resolve(__dirname, 'ssl/key.pem')) ? {
    key: fs.readFileSync(path.resolve(__dirname, 'ssl/key.pem')),
    cert: fs.readFileSync(path.resolve(__dirname, 'ssl/cert.pem')),
  } : false

  return {
    plugins: [vue()],
    server: {
      host: '0.0.0.0',
      https,
      proxy: {
        '/api': {
          target: 'https://progtalk-backend:3000',
          secure: false
        },
        '/socket.io': {
          target: 'https://progtalk-backend:3000',
          ws: true,
          secure: false
        },
      },
    }
  }
})
