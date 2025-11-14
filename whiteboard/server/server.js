// server.js
const http = require('http');
const WebSocket = require('ws');
const setupWSConnection = require('y-websocket/bin/utils').setupWSConnection;

const PORT = process.env.PORT || 1234;

// Disable permessage-deflate (it slows syncing massively)
const wss = new WebSocket.Server({
  noServer: true,
  perMessageDeflate: false   // 🚀 huge improvement for real-time whiteboards
});

// Optional: shorter ping interval improves detecting dead clients
const PING_INTERVAL = 15000; // 15s for stability

// Create HTTP server
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404);
  res.end();
});

// Upgrade WS & connect to Yjs
server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, ws => {
    setupWSConnection(ws, request, {
      gc: false,  // 🔥 disable Yjs garbage collection for fastest sync
                  // (still safe — whiteboards usually keep full history)

      // Yjs metadata tuning
      maxDebounceTime: 0,       // 🔥 process messages immediately
      maxWriteTimeout: 0        // 🔥 avoid batching delays
    });

    ws.isAlive = true;
    ws.on('pong', () => ws.isAlive = true);
  });
});

// Heartbeat (prevents stale connections slowing sync)
setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, PING_INTERVAL);

server.listen(PORT, () => {
  console.log(`🟢 Ultra-fast Yjs WebSocket running at ws://localhost:${PORT}`);
});
