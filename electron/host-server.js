'use strict';

const os = require('os');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

function getLocalIPv4Addresses() {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isIPv4 = net.family === 'IPv4' || net.family === 4;
      if (isIPv4 && !net.internal) {
        addresses.push({ interface: name, address: net.address });
      }
    }
  }
  return addresses;
}

class EmbeddedHostServer {
  constructor(options = {}) {
    this.onEvent = typeof options.onEvent === 'function' ? options.onEvent : () => {};
    this.wss = null;
    this.port = null;
    this.roomToken = null;
    this.clients = new Map();
    this.pingTimer = null;
    this.hostPlayerName = options.hostPlayerName || 'Host';
  }

  async start(preferredPort = 27015, maxAttempts = 10) {
    if (this.wss) {
      return this.getInfo();
    }

    let lastErr = null;
    for (let i = 0; i <= maxAttempts; i++) {
      const port = preferredPort + i;
      try {
        await this._bind(port);
        const addr = this.wss.address();
        this.port = typeof addr === 'object' && addr ? addr.port : port;
        this.roomToken = crypto.randomBytes(3).toString('hex').toUpperCase();
        this._startHeartbeat();
        return this.getInfo();
      } catch (err) {
        lastErr = err;
        if (err && err.code === 'EADDRINUSE') continue;
        throw err;
      }
    }
    throw lastErr || new Error('Could not bind EmbeddedHostServer port');
  }

  _bind(port) {
    return new Promise((resolve, reject) => {
      const wss = new WebSocketServer({ host: '0.0.0.0', port });
      const onError = (err) => {
        wss.removeListener('listening', onListening);
        try { wss.close(); } catch (_) {}
        reject(err);
      };
      const onListening = () => {
        wss.removeListener('error', onError);
        this.wss = wss;
        wss.on('connection', (ws, req) => this._handleConnection(ws, req));
        wss.on('error', (err) => {
          this.onEvent({ kind: 'error', message: err.message });
        });
        resolve();
      };
      wss.once('error', onError);
      wss.once('listening', onListening);
    });
  }

  _handleConnection(ws, req) {
    // Allow 1 active co-op partner cleanly (replace stale/closed sockets)
    const id = crypto.randomBytes(4).toString('hex');
    const clientMeta = {
      id,
      ws,
      remoteAddress: req.socket?.remoteAddress || 'unknown',
      rttMs: 0,
      lastPingSentAt: 0,
      name: 'Friend',
      connectedAt: Date.now(),
    };
    this.clients.set(id, clientMeta);

    ws.send(JSON.stringify({
      type: 'server_welcome',
      clientId: id,
      roomToken: this.roomToken,
      serverTime: Date.now(),
    }));

    this.onEvent({
      kind: 'client_connected',
      clientId: id,
      remoteAddress: clientMeta.remoteAddress,
      clientCount: this.clients.size,
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch (_) {
        return;
      }
      if (msg.type === 'pong_ts' && typeof msg.ts === 'number') {
        clientMeta.rttMs = Math.max(1, Date.now() - msg.ts);
        this.onEvent({ kind: 'rtt', clientId: id, rttMs: clientMeta.rttMs });
        return;
      }
      if (msg.type === 'hello' && msg.name) {
        clientMeta.name = String(msg.name).slice(0, 24);
      }
      this.onEvent({
        kind: 'message',
        clientId: id,
        data: msg,
        rttMs: clientMeta.rttMs,
      });
    });

    ws.on('close', () => {
      this.clients.delete(id);
      this.onEvent({
        kind: 'client_disconnected',
        clientId: id,
        clientCount: this.clients.size,
      });
    });

    ws.on('error', (err) => {
      this.onEvent({
        kind: 'client_error',
        clientId: id,
        message: err.message,
      });
    });
  }

  _startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = setInterval(() => {
      const now = Date.now();
      for (const client of this.clients.values()) {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.lastPingSentAt = now;
          try {
            client.ws.send(JSON.stringify({ type: 'ping_ts', ts: now, rttMs: client.rttMs }));
          } catch (_) {}
        }
      }
    }, 2000);
    if (this.pingTimer.unref) this.pingTimer.unref();
  }

  stopHeartbeat() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  broadcast(payload) {
    if (!this.wss) return 0;
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    let sent = 0;
    for (const client of this.clients.values()) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw);
        sent++;
      }
    }
    return sent;
  }

  getInfo() {
    return {
      running: Boolean(this.wss),
      port: this.port,
      roomToken: this.roomToken,
      addresses: getLocalIPv4Addresses(),
      clientCount: this.clients.size,
    };
  }

  async stop() {
    this.stopHeartbeat();
    for (const client of this.clients.values()) {
      try { client.ws.close(1000, 'Host stopped'); } catch (_) {}
    }
    this.clients.clear();
    if (!this.wss) return;
    const wss = this.wss;
    this.wss = null;
    await new Promise((resolve) => wss.close(() => resolve()));
  }
}

class DirectClientConnection {
  constructor(onEvent = () => {}) {
    this.onEvent = onEvent;
    this.ws = null;
    this.url = null;
    this.rttMs = 0;
  }

  connect(host, port = 27015, timeoutMs = 8000) {
    this.disconnect();
    let cleanHost = String(host || '').trim();
    if (cleanHost.startsWith('ws://') || cleanHost.startsWith('wss://')) {
      this.url = cleanHost;
    } else if (cleanHost.includes(':')) {
      this.url = `ws://${cleanHost}`;
    } else {
      this.url = `ws://${cleanHost}:${port}`;
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          reject(new Error(`Connection timed out (${this.url})`));
        }
      }, timeoutMs);

      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.on('open', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.onEvent({ kind: 'open', url: this.url });
          resolve({ connected: true, url: this.url });
        }
      });

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch (_) {
          return;
        }
        if (msg.type === 'ping_ts' && typeof msg.ts === 'number') {
          if (typeof msg.rttMs === 'number') this.rttMs = msg.rttMs;
          try { ws.send(JSON.stringify({ type: 'pong_ts', ts: msg.ts })); } catch (_) {}
          this.onEvent({ kind: 'rtt', rttMs: this.rttMs });
          return;
        }
        this.onEvent({ kind: 'message', data: msg });
      });

      ws.on('close', (code, reason) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error(`Connection closed (${code})`));
        }
        this.onEvent({ kind: 'close', code, reason: reason?.toString() || '' });
      });

      ws.on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
        this.onEvent({ kind: 'error', message: err.message });
      });
    });
  }

  send(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    this.ws.send(raw);
    return true;
  }

  disconnect() {
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try { ws.close(1000, 'Client disconnect'); } catch (_) {}
    }
  }
}

module.exports = {
  EmbeddedHostServer,
  DirectClientConnection,
  getLocalIPv4Addresses,
};
