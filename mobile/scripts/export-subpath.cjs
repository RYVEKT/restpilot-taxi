/* global __dirname */
const { spawnSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const path = require('node:path');
const result = spawnSync(process.execPath, [require.resolve('expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', 'dist/restpilot'], {
  cwd: path.resolve(__dirname, '..'),
  env: { ...process.env, RESTPILOT_SUBPATH: '1' },
  stdio: 'inherit',
});
if (result.status !== 0) process.exit(result.status ?? 1);
// The Worker handles prefix removal and SPA routes; Pages rewrite rules loop here.
writeFileSync(path.resolve(__dirname, '../dist/restpilot/_redirects'), '# Routing is handled by hosting/worker.js\n');
writeFileSync(path.resolve(__dirname, '../dist/restpilot/.assetsignore'), '_redirects\n');
