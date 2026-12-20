/* global __dirname */
// Builds one self-contained HTML file of the taxi demo for GitHub Pages: docs/demo/index.html
const { buildSync } = require('esbuild');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const { outputFiles } = buildSync({
  entryPoints: [path.join(__dirname, 'demo/entry.tsx')],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  absWorkingDir: root,
  nodePaths: [path.join(root, 'node_modules')],
  alias: {
    'react-native': path.join(__dirname, 'demo/react-native.js'),
    '@react-native/assets-registry/registry': path.join(__dirname, 'demo/assets-registry.js'),
    '@': path.join(root, 'src'),
  },
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js'],
  loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', global: 'globalThis' },
  logLevel: 'warning',
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html =
  '<!doctype html><html lang="ja"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>RestPilot Taxi デモ</title>' +
  '<style>html,body,#root{height:100%;margin:0}#root{display:flex}body{background:#0f2131}</style>' +
  '<div id="root"></div><script>' + js + '</script></html>\n';
const out = path.resolve(root, '../docs/demo/index.html');
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('wrote', path.relative(process.cwd(), out), Math.round(html.length / 1024) + 'KB');
