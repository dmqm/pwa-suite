import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  // 相对路径：门户把它部署在 /pwa-suite/space-odyssey-pwa/ 子目录下
  base: './',
  server: {
    port: 5173,
    strictPort: true
  },
  preview: {
    port: 8791,
    strictPort: true
  },
  build: {
    // three.js 是主 chunk 的大头，场景按关卡拆分为独立 chunk（动态 import）
    chunkSizeWarningLimit: 900
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // 门户与既有子应用习惯按 manifest.json 引用，保持同名
      manifestFilename: 'manifest.json',
      manifest: {
        name: '太空奥德赛 · 3D 航天任务',
        short_name: '太空奥德赛',
        description: '星舰起飞与回收 · 阿波罗登月 · 暴风雪号：按真实时序执行的分阶段 3D 任务',
        theme_color: '#020617',
        background_color: '#020617',
        display: 'standalone',
        orientation: 'any',
        lang: 'zh-CN',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      }
    })
  ]
});
