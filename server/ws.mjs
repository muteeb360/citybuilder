// Brightwater game server: a small WebSocket server on top of Node's http module, with no packages to install.
// Speaks the parts of RFC 6455 that browsers use: text frames, fragments, ping, pong and close.
import crypto from "node:crypto";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX = 16 * 1024 * 1024;

export class Socket {
  constructor(sock) {
    this.sock = sock;
    this.buf = Buffer.alloc(0);
    this.parts = [];
    this.open = true;
    this.onmessage = null;
    this.onclose = null;
    sock.on("data", (d) => this.data(d));
    sock.on("close", () => this.closed());
    sock.on("error", () => this.closed());
    sock.setNoDelay(true);
  }
  data(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1], fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
      let len = b1 & 0x7f, at = 2;
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        at = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        len = Number(this.buf.readBigUInt64BE(2));
        at = 10;
      }
      if (len > MAX) return this.close(1009);
      const mk = masked ? at : 0;
      if (masked) at += 4;
      if (this.buf.length < at + len) return;
      let p = this.buf.subarray(at, at + len);
      if (masked) {
        const m = this.buf.subarray(mk, mk + 4);
        p = Buffer.from(p);
        for (let i = 0; i < p.length; i++) p[i] ^= m[i & 3];
      }
      this.buf = this.buf.subarray(at + len);
      if (op === 8) return this.close(1000);
      if (op === 9) {
        this.frame(10, p);
        continue;
      }
      if (op === 10) continue;
      if (op === 1 || op === 2 || op === 0) {
        this.parts.push(p);
        if (fin) {
          const all = Buffer.concat(this.parts);
          this.parts = [];
          if (this.onmessage) {
            try {
              this.onmessage(all.toString("utf8"));
            } catch (e) {
              console.error("message", e);
            }
          }
        }
      }
    }
  }
  frame(op, p) {
    if (!this.open) return;
    const n = p.length;
    const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126 && n < 65536) {
      h[0] = 0x80 | op;
      h[1] = 126;
      h.writeUInt16BE(n, 2);
    } else if (n >= 65536) {
      h[0] = 0x80 | op;
      h[1] = 127;
      h.writeBigUInt64BE(BigInt(n), 2);
    }
    this.sock.write(Buffer.concat([h, p]));
  }
  send(obj) {
    this.frame(1, Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj), "utf8"));
  }
  close(code = 1000) {
    if (!this.open) return;
    const p = Buffer.alloc(2);
    p.writeUInt16BE(code, 0);
    try {
      this.frame(8, p);
    } catch {}
    this.sock.end();
    this.closed();
  }
  closed() {
    if (!this.open) return;
    this.open = false;
    this.onclose?.();
  }
}

// accepts the upgrade request of an http server; calls onSocket with each new Socket
export function upgrade(req, sock, onSocket) {
  const key = req.headers["sec-websocket-key"];
  if (!key || (req.headers.upgrade || "").toLowerCase() !== "websocket") {
    sock.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    return;
  }
  const acc = crypto.createHash("sha1").update(key + GUID).digest("base64");
  sock.write(["HTTP/1.1 101 Switching Protocols", "Upgrade: websocket", "Connection: Upgrade", `Sec-WebSocket-Accept: ${acc}`, "", ""].join("\r\n"));
  onSocket(new Socket(sock));
}
