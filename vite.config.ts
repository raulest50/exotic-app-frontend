import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { appVersionDevPlugin, readAppVersion } from './scripts/app-version.ts'

export default defineConfig(async ({ command, mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const version = await readAppVersion({ root, development: command === 'serve', building: command === 'build' });
  return {
    plugins: [react(), appVersionDevPlugin(root)],
    // Workers discover these imports after the initial crawl. Prebundle them at
    // startup so the first segmentation/reconstruction does not reload the page.
    optimizeDeps: {
      include: ['delaunator', 'onnxruntime-web/wasm']
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      proxy: {
        '/datos-gov': {
          target: 'https://www.datos.gov.co',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/datos-gov/, '')
        }
      }
    },
    build: {
      outDir: 'dist',
      sourcemap: mode === 'development', // Keep source maps for development
      minify: mode !== 'development' // Avoid minification for development
    },
    define: {
      __EXOTIC_APP_VERSION__: JSON.stringify(version),
      'process.env.NODE_ENV': JSON.stringify(mode)
    }
  };
});
