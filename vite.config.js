import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// 个人词汇记忆 PWA：纯前端 + IndexedDB 本地存储，零后端
export default defineConfig({
  // GitHub Pages 项目页部署在 /wordpop-pwa/ 子路径
  base: '/wordpop-pwa/',
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: '词汇记忆',
        short_name: '词汇',
        description: '个人词汇录入与间隔复习',
        lang: 'zh-CN',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        theme_color: '#F2EDE3',
        background_color: '#F2EDE3',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
})
