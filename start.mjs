// Starts the api server (port 8000) and the site (port 3000) together. Ctrl+C stops both.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error(`Нужен Node.js 24 или новее, сейчас ${process.version}.`);
  process.exit(1);
}
const next = path('./frontend/node_modules/next/dist/bin/next');
if (!existsSync(path('./frontend/.next/BUILD_ID')) || !existsSync(path('./pipeline/node_modules'))) {
  console.error('Сначала установите зависимости: npm run setup');
  process.exit(1);
}

const run = (dir, args) => spawn(process.execPath, args, { cwd: path(dir), stdio: 'inherit' });
const children = [
  run('./pipeline/', ['--disable-warning=ExperimentalWarning', '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'src/server.ts']),
  run('./frontend/', [next, 'start', '-p', '3000']),
];

// The site also works without the api server, on the snapshot, so only the site decides when to stop
const stop = () => children.forEach((child) => child.kill());
children[0].on('exit', (code) => {
  if (code) console.error('Сервер данных остановился. Сайт продолжает работать на снимке данных.');
});
children[1].on('exit', (code) => {
  stop();
  process.exitCode = code ?? 0;
});
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
