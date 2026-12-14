/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// BASE_PATH is the folder the app is hosted under, e.g. "/pdf-helper/" on GitHub Pages.
const base = process.env.BASE_PATH ?? '/'

// pdf.js loads these by URL at run time: image decoders (fax/JBIG2/JPEG 2000
// scans), fonts PDFs leave out, and a colour profile. Served under
// <base>pdfjs/ (see src/shared/pdfjs.ts). quickjs is for PDF scripts; not used.
const PDFJS_DIRS = ['wasm', 'standard_fonts', 'iccs']
const TYPES: Record<string, string> = { '.wasm': 'application/wasm', '.js': 'text/javascript' }

function pdfjsFiles(): Map<string, string> {
  const files = new Map<string, string>()
  for (const dir of PDFJS_DIRS) {
    const from = join('node_modules/pdfjs-dist', dir)
    for (const name of readdirSync(from)) {
      if (!name.startsWith('quickjs')) files.set(`${dir}/${name}`, join(from, name))
    }
  }
  return files
}

function pdfjsAssets(): Plugin {
  const files = pdfjsFiles()
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use(`${base}pdfjs/`, (req, res, next) => {
        const file = files.get((req.url ?? '').split('?')[0].slice(1))
        if (!file) return next()
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const [name, file] of files) {
        this.emitFile({ type: 'asset', fileName: `pdfjs/${name}`, source: readFileSync(file) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    pdfjsAssets(),
    VitePWA({
      registerType: 'autoUpdate',
      // src/main.tsx registers it, so a new version never reloads over an open PDF.
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'PDF Helper',
        short_name: 'PDF Helper',
        description: 'Fill in, sign, save and email PDFs.',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        file_handlers: [{ action: base, accept: { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] } }],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,png,svg,wasm,pfb,ttf,icc,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // autoUpdate sets these only when the plugin injects the registration; keep them with injectRegister: false.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'eval/**/*.test.ts'],
    // Each file starts its own jsdom; with one worker per core they starve each other and
    // timing-based waits fail at random. Half the cores is steadier and no slower.
    maxWorkers: '50%',
  },
})
