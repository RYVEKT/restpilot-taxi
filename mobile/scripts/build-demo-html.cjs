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
const favicon =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22%3E%3Crect width=%2224%22 height=%2224%22 fill=%22%2309090b%22/%3E%3Crect x=%222%22 y=%222%22 width=%2220%22 height=%2220%22 fill=%22none%22 stroke=%22%23ffffff%22 stroke-width=%221.5%22/%3E%3Crect x=%228%22 y=%228%22 width=%228%22 height=%228%22 fill=%22%230055ff%22/%3E%3C/svg%3E';
const html =
  '<!doctype html><html lang="ja"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>RestPilot Taxi — 隔日勤務の次の一手を、データで支える | RYVEKT</title>' +
  `<link rel="icon" href="${favicon}">` +
  '<style>' +
  'html,body,#root{height:100%;margin:0}' +
  '#root{display:flex}' +
  'body{background:#ffffff;color:#09090b;font-family:"Inter","Noto Sans JP",-apple-system,BlinkMacSystemFont,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}' +
  '::selection{background:rgba(0,85,255,0.12);color:#09090b}' +
  '</style>' +
  '<div id="root"></div><script>' +
  js +
  '</script></html>\n';
const out = path.resolve(root, '../docs/demo/index.html');
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);
console.log('wrote', path.relative(process.cwd(), out), Math.round(html.length / 1024) + 'KB');
