const http = require("http");
const WebSocket = require("ws");
const setupWSConnection = require("y-websocket/bin/utils").setupWSConnection;

const PORT = process.env.PORT || 3000;

const wss = new WebSocket.Server({
  noServer: true,
  perMessageDeflate: false,
});

// heartbeat (Replit kills idle sockets!)
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 10000);

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(200);
  res.end("Yjs WebSocket Server Running");
});

// IMPORTANT: Replit WebSocket fix
server.on("upgrade", (request, socket, head) => {
  // Force Replit proxy to treat upgrade as WS
  request.headers["x-forwarded-proto"] = "wss";

  wss.handleUpgrade(request, socket, head, (ws) => {
    ws.isAlive = true;
    ws.on("pong", () => (ws.isAlive = true));

    setupWSConnection(ws, request, {
      gc: false,
      maxDebounceTime: 0,
      maxWriteTimeout: 0,
    });
  });
});

server.listen(PORT, () => {
  console.log(`🟢 Replit Yjs WebSocket running on :${PORT}`);
});
