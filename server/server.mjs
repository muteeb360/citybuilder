// Brightwater game server. Serves the game from ../dist and runs multiplayer rooms over WebSocket at /ws.
//   node server/server.mjs            (port 8080)
//   PORT=9000 node server/server.mjs
// Friends on the same network open http://<this computer's address>:8080 and pick Multiplayer.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { upgrade } from "./ws.mjs";
import { Lobby } from "./game.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../dist");
const PORT = +(process.env.PORT || 8080);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".css": "text/css" };

const lobby = new Lobby(path.resolve(here, "data"));

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: lobby.rooms.size, players: lobby.online() }));
    return;
  }
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.resolve(root, "." + p);
  if (!f.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.readFile(f, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(data);
  });
});

server.on("upgrade", (req, sock) => {
  if (new URL(req.url, "http://x").pathname !== "/ws") {
    sock.end("HTTP/1.1 404 Not Found\r\n\r\n");
    return;
  }
  upgrade(req, sock, (ws) => lobby.connect(ws, req.socket.remoteAddress));
});

server.listen(PORT, "0.0.0.0", () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
  console.log(`Brightwater server on port ${PORT}`);
  console.log(`  This computer:  http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  Same network:   http://${ip}:${PORT}`);
});

const stop = () => {
  lobby.saveAll();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
