import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Tự động đưa 13 ảnh anime Doraemon vào cache offline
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
        icons: [
          {
            src: '/assets/doraemon/doraemon-mascot.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Tăng ngưỡng cache lên 5MB để đảm bảo cache trọn vẹn ảnh anime chất lượng gốc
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
