import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  base: './', // mobil uygulama kabuğunda (Capacitor) da çalışsın
  build: { outDir: mode === 'android' ? 'dist-android' : 'dist' },
  server: { watch: { ignored: ['**/android/**', '**/dist*/**', '**/olcum/**'] } },
  worker: { format: 'es' },
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'android', // dosyalar zaten uygulamanın içinde
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        maximumFileSizeToCacheInBytes: 5e6,
        runtimeCaching: [{ urlPattern: /^https:\/\/tiles\.openfreemap\.org\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'harita', expiration: { maxEntries: 600, maxAgeSeconds: 30 * 86400 } } }],
      },
      manifest: {
        name: 'Düzce Yolda', short_name: 'Düzce Yolda', description: 'Düzce şehir içi otobüs saatleri ve yol tarifi', lang: 'tr', display: 'standalone',
        background_color: '#0B5D4E', theme_color: '#0B5D4E',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
  ],
}))
