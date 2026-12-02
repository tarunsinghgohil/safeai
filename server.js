const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { cleanUsage, createDashboard } = require('./lib/usage');

const root = __dirname;
const cleaned = cleanUsage(JSON.parse(fs.readFileSync(path.join(root, 'service-usage.json'), 'utf8')));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

function send(response, status, body, type = 'application/json; charset=utf-8') {
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  response.end(body);
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === '/api/dashboard') {
    const query = Object.fromEntries(url.searchParams.entries());
    return send(response, 200, JSON.stringify(createDashboard(cleaned, query)));
  }
  if (url.pathname === '/README.md') {
    return send(response, 200, fs.readFileSync(path.join(root, 'README.md')), 'text/markdown; charset=utf-8');
  }
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = path.resolve(root, 'public', `.${requested}`);
  if (!filePath.startsWith(path.join(root, 'public')) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return send(response, 404, JSON.stringify({ error: 'Not found' }));
  return send(response, 200, fs.readFileSync(filePath), mime[path.extname(filePath)] || 'application/octet-stream');
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Service briefing running at http://localhost:${port}`));
