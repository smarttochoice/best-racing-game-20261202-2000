// A tiny static server for game/ (Node 22, standard library only), so the
// entry can be played locally without a build step: `node serve.ts` serves
// game/ on http://localhost:8080. Development convenience only.
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const portIndex = process.argv.indexOf('--port');
const port = portIndex === -1 ? 8080 : Number(process.argv[portIndex + 1]) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  let path = normalize(join(root, decodeURIComponent(url.pathname)));
  if (!path.startsWith(root + sep) && path !== root) {
    response.writeHead(403);
    response.end('forbidden');
    return;
  }
  if (path === root || path.endsWith(sep)) path = join(path, 'index.html');
  createReadStream(path)
    .on('error', (e) => {
      console.error('serve error:', (e as Error).message);
      if (!response.headersSent) response.writeHead(404);
      response.end('not found');
    })
    .on('open', () => {
      response.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' });
    })
    .pipe(response);
}).listen(port, () => console.log(`Ember Coast GP at http://localhost:${port}`));
