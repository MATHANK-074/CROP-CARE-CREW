import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// https://vite.dev/config/
// This config keeps defaults but adds a few small production-friendly
// options:
// - `base` driven by BASE_PATH env (useful if deploying to a sub-path)
// - resolve.alias for `@` -> `src` helps cleaner imports
// - build tuning: increased chunk warning limit and explicit outDir
// - server/preview defaults for local testing

export default defineConfig(({ mode }) => {
  const basePath = process.env.BASE_PATH || '/'

  const viteConfig = {
    base: basePath,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'model.tflite'],
        manifest: {
          name: 'Krish Care 360',
          short_name: 'KrishCare',
          description: 'Smart Agriculture System for Disease Detection',
          theme_color: '#ffffff',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10MB to allow model.tflite
          globPatterns: ['**/*.{js,css,html,ico,png,svg,tflite,json}']
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src')
      }
    },
    build: {
      outDir: 'dist',
      // Leave assets inline limit at Vite default (4kb) unless you need larger
      // assetsInlineLimit: 4096,
      // Increase chunk size warning threshold to reduce noisy logs for larger bundles
      chunkSizeWarningLimit: 2000,
      // You can enable sourcemap in production for debugging, but it increases build size.
      sourcemap: false
    },
    optimizeDeps: {
      exclude: ['@tensorflow/tfjs-tflite']
    },
    server: {
      host: true,
      port: 5173
    },
    preview: {
      port: 4173
    }
  }

  return viteConfig
})
