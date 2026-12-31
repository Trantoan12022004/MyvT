import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myvt.doraemonfood',
  appName: 'MyvT',
  webDir: 'dist',
  server: {
    // Dùng https://localhost để GPS (Geolocation) & IndexedDB hoạt động ổn định trên Android WebView
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#FFFDF7',
  },
};

export default config;
