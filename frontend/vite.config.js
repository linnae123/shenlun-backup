import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue' // <--- 必须添加这行引入

export default defineConfig({
  plugins: [vue()], // <--- 必须添加这个插件配置，放到数组里
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  }
})