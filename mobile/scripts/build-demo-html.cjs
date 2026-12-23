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

// ファビコン：フッターのドット絵（src/lib/taxiScene.ts）に合わせた、月夜を走る黄色いタクシー（16x16）
// n=夜空, y=月・星, r=行灯, b/q=ボディと影, w=窓, t=テール, h=ヘッドライト, k=タイヤ, g=ホイール, d=道路
const ICON_COLORS = {
  n: '#0a1230',
  y: '#fef3c7',
  r: '#ffffff',
  b: '#facc15',
  q: '#eab308',
  w: '#bfe3ff',
  t: '#ef4444',
  h: '#ffffff',
  k: '#05070f',
  g: '#cbd5e1',
  d: '#3f4660',
};
const ICON_ROWS = [
  '.nnnnnnnnnnnnnn.',
  'nnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnyynnn',
  'nnynnnnnnnyynnnn',
  'nnnnnrrnnnyynnnn',
  'nnnbbbbbbnnyynnn',
  'nnbwwbwwwbnnnnnn',
  'nnbwwbwwwwbnnnnn',
  'nbbbbbbbbbbbbbnn',
  'ntbbbbbbbbbbbbhn',
  'nbbbbbbbbbbbbbbn',
  'nqqkkqqqqqqkkqqn',
  'ddkggkddddkggkdd',
  'dddkkddddddkkddd',
  'dddddddddddddddd',
  '.dddddddddddddd.',
];
// 同じ色が横に続くドットは1本の path にまとめる
const iconPixels = ICON_ROWS.flatMap((row, y) =>
  [...row.matchAll(/([a-z])\1*/g)].map(
    ({ 0: run, 1: key, index: x }) => `<path fill="${ICON_COLORS[key]}" d="M${x} ${y}h${run.length}v1H${x}z"/>`
  )
).join('');
const favicon =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${iconPixels}</svg>`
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
