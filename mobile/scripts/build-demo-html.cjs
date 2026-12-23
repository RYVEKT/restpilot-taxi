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
// 角丸のコバルト地に、行灯をともしたタクシーの横姿
const favicon =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<rect width="32" height="32" rx="8" fill="#0055ff"/>' +
      '<rect x="13" y="6" width="6" height="3.5" rx="1.2" fill="#ffd24a"/>' +
      '<path d="M4 18.5a3 3 0 0 1 3-3h1l2.3-4.4a2 2 0 0 1 1.8-1.1h7.3a2 2 0 0 1 1.6.8l3.5 4.7h.5a3 3 0 0 1 3 3V21a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="#fff"/>' +
      '<path d="M10.6 15.5l1.7-3.2h2.9v3.2zM17 12.3h2.2l2.4 3.2H17z" fill="#0055ff"/>' +
      '<circle cx="10.5" cy="23" r="3" fill="#fff" stroke="#0055ff" stroke-width="1.6"/>' +
      '<circle cx="21.5" cy="23" r="3" fill="#fff" stroke="#0055ff" stroke-width="1.6"/>' +
      '</svg>'
  );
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
