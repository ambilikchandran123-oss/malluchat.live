import http from 'http';
import express from 'express';
import { ExpressPeerServer } from 'peer';
import { hasBlockedLink } from './src/utils/invite-links.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;

// Message history cache (in-memory)
let messageHistory = [];

// Clean up messages older than 12 hours periodically
setInterval(() => {
  const cutoff = Date.now() - 12 * 60 * 60 * 1000; // 12 hours ago
  const beforeCount = messageHistory.length;
  messageHistory = messageHistory.filter(msg => msg.timestamp >= cutoff);
  const afterCount = messageHistory.length;
  if (beforeCount !== afterCount) {
    console.log(`Auto-cleaned ${beforeCount - afterCount} messages older than 12 hours.`);
  }
}, 60000); // Check every minute

const app = express();
const server = http.createServer(app);
const signaling = new WebSocketServer({ noServer: true, path: '/signal/peerjs' });
app.use('/signal', ExpressPeerServer(server, { createWebSocketServer: () => signaling }));

app.use((req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const requestUrl = (req.url || '/').split('?')[0];

  // GET /api/messages -> Retrieve message history
  if (req.method === 'GET' && requestUrl === '/api/messages') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(messageHistory));
    return;
  }

  // POST /api/messages -> Post a new message, save to cache, and broadcast
  if (req.method === 'POST' && requestUrl === '/api/messages') {
    let body = '';
    let bodyLimitExceeded = false;

    req.on('data', chunk => {
      if (bodyLimitExceeded) return;
      body += chunk.toString();
      // Impose 2 MB payload size limit to support images and voice messages
      if (body.length > 2097152) {
        bodyLimitExceeded = true;
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Payload too large (limit 2MB)' }));
        req.destroy();
      }
    });

    req.on('end', () => {
      if (bodyLimitExceeded) return;
      try {
        const msg = JSON.parse(body);
        if (msg && msg.id) {
          if (msg.type === 'text' && (typeof msg.text !== 'string' || hasBlockedLink(msg.text))) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Only MalluChat room invite links are allowed.' }));
            return;
          }
          msg.timestamp = msg.timestamp || Date.now();

          // Only cache public messages in global history (don't store private relay msgs)
          if (!msg.targetId && !msg.recipientId && !msg.isPrivate) {
            messageHistory.push(msg);

            // Keep cache clean immediately (limit to last 12 hours)
            const cutoff = Date.now() - 12 * 60 * 60 * 1000;
            messageHistory = messageHistory.filter(m => m.timestamp >= cutoff);

            // Cap the cache to the latest 500 messages to prevent memory bloating
            if (messageHistory.length > 500) {
              messageHistory = messageHistory.slice(-500);
            }
          }

          // Broadcast message to all WebSocket subscribers
          const broadcastData = JSON.stringify({ event: 'message', message: JSON.stringify(msg) });
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(broadcastData);
            }
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON body' }));
      }
    });
    return;
  }

  // Fallback: Serve static files from the build ('dist') directory safely
  const distRoot = path.resolve(__dirname, 'dist');
  const safeSubPath = path.normalize(requestUrl === '/' ? '/index.html' : requestUrl).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.resolve(distRoot, '.' + (safeSubPath.startsWith('/') ? safeSubPath : '/' + safeSubPath));
  if (!filePath.startsWith(distRoot)) {
    filePath = path.join(distRoot, 'index.html');
  }

  // If file doesn't exist or doesn't have an extension, fall back to index.html for SPA routing
  const ext = path.extname(filePath);
  if (!ext) {
    filePath = path.join(distRoot, 'index.html');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      filePath = path.join(distRoot, 'index.html');
    }

    const mimeTypes = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.json': 'application/json',
      '.woff2': 'font/woff2',
      '.apk': 'application/vnd.android.package-archive'
    };

    const extName = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[extName] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

// Keep private WebRTC signaling separate from the World Chat broadcast socket.
const wss = new WebSocketServer({ noServer: true, path: '/ws' });
server.on('upgrade', (req, socket, head) => {
  const target = signaling.shouldHandle(req) ? signaling : wss;
  target.handleUpgrade(req, socket, head, client => target.emit('connection', client, req));
});

const broadcastClientCount = () => {
  const count = wss.clients.size;
  const countData = JSON.stringify({ event: 'user_count', count });
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(countData);
    }
  });
};

wss.on('connection', (ws) => {
  console.log('New WebSocket connection established');
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  broadcastClientCount();

  ws.on('close', () => {
    console.log('WebSocket connection closed');
    broadcastClientCount();
  });

  ws.on('error', console.error);
});

const wsHeartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => {
  clearInterval(wsHeartbeat);
});

server.listen(PORT, () => {
  console.log(`Server is running on port ${server.address().port}`);
});
