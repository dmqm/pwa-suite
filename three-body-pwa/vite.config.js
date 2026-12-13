import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { viteSingleFile } from 'vite-plugin-singlefile';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_PORT = 8793;
const DEV_PORT = 5173;

/** 静态外壳资源，构建产物里必须存在才写入预缓存清单 */
const SHELL_URLS = [
  './',
  './index.html',
  './manifest.json',
  './sw.js',
  './sw-precache.js',
  './icon.svg',
  './apple-touch-icon.png',
];

/** 构建时生成预缓存清单（单文件 HTML 只需缓存 index + 静态外壳） */
function threeBodyPrecache() {
  return {
    name: 'three-body-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.join(rootDir, 'dist');
      if (!fs.existsSync(distDir)) return;

      const precache = new Set(SHELL_URLS);

      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        const html = fs.readFileSync(indexPath, 'utf8');
        for (const match of html.matchAll(/(?:src|href)="(\.\/[^"?#]+)"/g)) {
          precache.add(match[1]);
        }
      }

      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        for (const entry of fs.readdirSync(assetsDir, { withFileTypes: true })) {
          if (entry.isFile()) precache.add(`./assets/${entry.name}`);
        }
      }

      // 只保留产物里真实存在的条目，避免 SW 预缓存 404
      const urls = [...precache]
        .filter((url) => url === './' || fs.existsSync(path.join(distDir, url.replace(/^\.\//, ''))))
        .sort();

      const out = [
        '/* 构建自动生成 — 勿手动编辑 */',
        `self.PRECACHE_URLS = ${JSON.stringify(urls)};`,
        'self.OFFLINE_CACHE_ONLY = true;',
        '',
      ].join('\n');
      fs.writeFileSync(path.join(distDir, 'sw-precache.js'), out);

      const manifestPath = path.join(distDir, 'manifest.json');
      if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        manifest.start_url = './index.html';
        manifest.scope = './';
        manifest.id = 'three-body-explorer-local';
        if (Array.isArray(manifest.icons)) {
          manifest.icons = manifest.icons.map((icon) => ({
            ...icon,
            src: typeof icon.src === 'string' && icon.src.startsWith('/') ? `.${icon.src}` : icon.src,
          }));
        }
        fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
      }

      console.log(`[three-body-precache] ${urls.length} 个资源，预览端口请用 ${PREVIEW_PORT}`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [viteSingleFile({ useRecommendedBuildConfig: true }), threeBodyPrecache()],
  server: {
    host: true,
    port: DEV_PORT,
    strictPort: true,
    https: false,
    open: false,
  },
  preview: {
    host: '0.0.0.0',
    port: PREVIEW_PORT,
    strictPort: true,
    https: false,
    open: false,
  },
});
