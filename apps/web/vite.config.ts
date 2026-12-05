import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import path from 'path'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const config = defineConfig({
  plugins: [
    devtools(),
    tsconfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    tanstackStart({
      spa: {
        enabled: true
      }
    }),
    viteReact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: [
        'favicon.ico',
        'favicon.svg',
        'apple-touch-icon.png',
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-192.png',
        'icon-maskable-512.png',
      ],
      manifest: {
        name: 'BookPoolContexts',
        short_name: 'BookPoolContexts',
        description: '読みたい本の管理アプリケーション',
        // ロゴの地色。起動直後のスプラッシュとブラウザのテーマカラーをアイコンの地に合わせる
        theme_color: '#10131A',
        background_color: '#10131A',
        display: 'standalone',
        start_url: '/ranking',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          // Android の適応アイコン用。地色を端まで塗り、ロゴは中央の直径 80% の円に収める。
          // 四隅が透過している any アイコンとは別ファイルにし、purpose は maskable のみにする。
          {
            src: 'icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      selfDestroying: true,
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@bookpoolcontexts/common': path.resolve(__dirname, '../../packages/common/src')
    }
  }
})

export default config
