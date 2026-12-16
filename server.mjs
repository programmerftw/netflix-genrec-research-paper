import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith('--') ? args[index + 1] : fallback;
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), args.includes('--dist') ? 'dist' : '.');
const port = Number(option('--port', process.env.PORT || '4173'));
const host = option('--host', '127.0.0.1');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8' };
const publicFiles = new Set(['index.html', 'styles.css', 'experience.css', 'context-lab.css', 'serving-lab.css', 'themes.css', 'app.js', 'experience.js', 'visual-labs.js', 'context-lab.js', 'serving-lab.js', 'GenRec- An LLM-Backed Recommendation Ranker at Netflix.pdf']);

const server = createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }
    const url = new URL(request.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filename = resolve(root, relative);
    if (!(filename.startsWith(root + sep)) || !(publicFiles.has(relative) || filename.startsWith(resolve(root, 'assets') + sep))) {
      response.writeHead(404).end('Not found');
      return;
    }
    const metadata = await stat(filename);
    if (!metadata.isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': types[extname(filename)] || 'application/octet-stream',
      'Content-Length': metadata.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(filename).on('error', () => response.destroy()).pipe(response);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 400).end('Unable to serve this file');
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Try npm run dev -- --port 4174` : error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log(`\n  Margin · GenRec, unpacked\n  http://${host}:${port}\n\n  Press Ctrl+C to stop.\n`));
