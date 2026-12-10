// Local dev server: serves public/ and the same api/ handlers Vercel runs. npm start -> http://127.0.0.1:4188
import './env.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.js';
import board from '../api/board.js';
import pool from '../api/pool/[address].js';
import status from '../api/status.js';
const PORT = Number(process.env.PORT || 4188);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/board') return await board(req, res);
    if (u.pathname.startsWith('/api/pool/')) { req.query = { address: u.pathname.split('/').pop() }; return await pool(req, res); }
    if (u.pathname === '/api/status') return status(req, res);
    let f = path.join(ROOT, 'public', u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
    if (!f.startsWith(path.join(ROOT, 'public')) || !fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  } catch (e) { res.statusCode = 500; res.end('error'); }
}).listen(PORT, '127.0.0.1', () => console.log('Stock-Paired Memecoin Board on http://127.0.0.1:' + PORT));
