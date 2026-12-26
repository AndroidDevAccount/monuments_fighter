const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const INDEX_PATH = path.join(__dirname, 'public', 'index.html');
const INDEX_HTML = fs.readFileSync(INDEX_PATH);

const AUDIO_DIR = path.join(__dirname, 'public', 'audio');

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    res.end(INDEX_HTML);
    return;
  }
  if (urlPath.startsWith('/audio/')) {
    const fname = path.basename(urlPath);
    if (!/^[a-z0-9_.-]+\.mp3$/i.test(fname)) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid audio path');
      return;
    }
    const fpath = path.join(AUDIO_DIR, fname);
    if (!fs.existsSync(fpath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Audio not found');
      return;
    }
    const stat = fs.statSync(fpath);
    const total = stat.size;
    const baseHeaders = {
      'Content-Type': 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*'
    };
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(total - 1, parseInt(m[2], 10)) : total - 1;
        if (start <= end && start < total) {
          res.writeHead(206, {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': (end - start) + 1
          });
          fs.createReadStream(fpath, { start, end }).pipe(res);
          return;
        }
      }
    }
    res.writeHead(200, { ...baseHeaders, 'Content-Length': total });
    fs.createReadStream(fpath).pipe(res);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Monuments Fighter listening on http://localhost:${PORT}`);
});
