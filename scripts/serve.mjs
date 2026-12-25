// Serves dist/ at /pocket-guide/, the same path as the real site.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const port = +(process.env.PORT || 4173);
createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith('/pocket-guide/')) { r.writeHead(404).end(); return; }
  p = p.slice(14) || 'index.html';
  try { const b = await readFile(join('dist', p)); r.writeHead(200, { 'Content-Type': types[extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(b); }
  catch { r.writeHead(404).end(); }
}).listen(port, () => console.log(`http://localhost:${port}/pocket-guide/`));
