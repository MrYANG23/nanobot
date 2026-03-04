import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/chat': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/sessions': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/config': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/providers': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/channels': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/workspace': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/skills': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
      '/mcp': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
})