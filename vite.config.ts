import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      // Tự động đưa bộ icon & ảnh Doraemon vào cache offline
      includeAssets: ['assets/doraemon/*.png'],
      manifest: {
        name: 'MyvT — Doraemon Food Diary',
        short_name: 'MyvT',
        description: 'Túi thần kỳ lưu quán ăn từ TikTok & Random món ngon theo bán kính',
        theme_color: '#0096E6',
        background_color: '#FFFDF7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        // Cho phép chọn trực tiếp MyvT từ nút Chia sẻ (Share) trong app TikTok (Android PWA)
        share_target: {
          action: '/?share=1',
          method: 'GET',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
          },
        },
        icons: [
          {
            src: '/assets/doraemon/pwa-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      injectManifest: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
