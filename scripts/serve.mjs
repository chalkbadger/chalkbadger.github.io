import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const types = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['app.js', 'text/javascript; charset=utf-8'],
  ['guide.js', 'text/javascript; charset=utf-8'],
  ['fonts.css', 'text/css; charset=utf-8'],
  ['style.css', 'text/css; charset=utf-8'],
  ['chalkbadger.png', 'image/png']
]);
const server = createServer((req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!types.has(name)) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'Content-Type': types.get(name), 'Cache-Control': 'no-store' });
  res.end(readFileSync('dist/' + name));
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
  console.log('Preview at http://127.0.0.1:' + server.address().port);
});
