import Peer from 'peerjs';
import { generateRoomCode, PEER_PREFIX } from './constants.js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export class NetworkManager {
  constructor(options = {}) {
    this.onStatus = options.onStatus || (() => {});
    this.onMessage = options.onMessage || (() => {});
    this.onPartnerConnected = options.onPartnerConnected || (() => {});
    this.onPartnerDisconnected = options.onPartnerDisconnected || (() => {});

    this.mode = 'solo-practice'; // 'online-host' | 'online-client' | 'local-coop' | 'solo-practice'
    this.transport = null;       // 'peerjs' | 'electron-ws' | 'browser-ws' | null
    this.roomCode = null;
    this.directHostInfo = null;
    this.partnerConnected = false;
    this.rttMs = 0;

    this.peer = null;
    this.conn = null;
    this.browserWs = null;
    this.unsubscribeElectron = null;
    this.pingTimer = null;
    this.isDesktop = Boolean(typeof window !== 'undefined' && window.electronAPI?.isDesktop);
  }

  _bindElectronEvents() {
    if (!this.isDesktop || this.unsubscribeElectron) return;
    this.unsubscribeElectron = window.electronAPI.onNetEvent((evt) => {
      if (evt.side === 'host' && this.mode === 'online-host') {
        if (evt.kind === 'client_connected') {
          if (!this.transport) this.transport = 'electron-ws';
          this.partnerConnected = true;
          this.onPartnerConnected({ via: 'Direct IP / LAN' });
          this.onStatus(`Friend joined via Direct IP (${evt.remoteAddress})`, 'connected');
        } else if (evt.kind === 'client_disconnected') {
          if (this.transport === 'electron-ws') {
            this.transport = null;
            this.partnerConnected = false;
            this.onPartnerDisconnected();
            this.onStatus('Friend disconnected — waiting to reconnect...', 'waiting');
          }
        } else if (evt.kind === 'rtt') {
          this.rttMs = evt.rttMs;
        } else if (evt.kind === 'message') {
          this.onMessage(evt.data);
        }
      } else if (evt.side === 'client' && this.mode === 'online-client') {
        if (evt.kind === 'open') {
          this.transport = 'electron-ws';
          this.partnerConnected = true;
          this.onPartnerConnected({ via: 'Direct IP / LAN' });
          this.onStatus('Connected directly to host!', 'connected');
        } else if (evt.kind === 'close') {
          if (this.transport === 'electron-ws') {
            this.partnerConnected = false;
            this.onPartnerDisconnected();
            this.onStatus('Disconnected from host.', 'error');
          }
        } else if (evt.kind === 'rtt') {
          this.rttMs = evt.rttMs;
        } else if (evt.kind === 'message') {
          this.onMessage(evt.data);
        }
      }
    });
  }

  async startLocalOrSolo(mode) {
    await this.disconnect();
    this.mode = mode;
    this.partnerConnected = mode === 'local-coop';
    return { mode };
  }

  async startHost() {
    await this.disconnect();
    this.mode = 'online-host';
    this.roomCode = generateRoomCode();
    this.onStatus('Starting co-op session...', 'waiting');

    // 1. Desktop embedded Direct-IP WebSocket host server (LAN / VPN / Port Forward)
    if (this.isDesktop) {
      this._bindElectronEvents();
      try {
        this.directHostInfo = await window.electronAPI.hostStart(27015);
      } catch (err) {
        this.directHostInfo = { error: err.message };
      }
    }

    // 2. Internet P2P WebRTC Room Code via PeerJS (zero port forwarding!)
    const peerId = `${PEER_PREFIX}${this.roomCode.toLowerCase()}`;
    try {
      this.peer = new Peer(peerId, {
        debug: 1,
        config: { iceServers: ICE_SERVERS },
      });

      this.peer.on('open', () => {
        if (!this.partnerConnected) {
          this.onStatus(`Room ${this.roomCode} ready — share with your friend!`, 'waiting');
        }
      });

      this.peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          conn.close();
          return;
        }
        this.conn = conn;
        this.transport = 'peerjs';
        this._setupPeerConn(conn, true);
      });

      this.peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
          // Retry with fresh code
          this.roomCode = generateRoomCode();
        }
        if (this.directHostInfo && this.directHostInfo.running) {
          this.onStatus(`Direct IP Host active (Room code server unavailable: ${err.type || 'offline'})`, 'waiting');
        } else {
          this.onStatus(`Room signaling warning: ${err.message}`, 'error');
        }
      });
    } catch (err) {
      if (this.directHostInfo && this.directHostInfo.running) {
        this.onStatus('Direct IP Host active on LAN/VPN.', 'waiting');
      } else {
        this.onStatus(`Could not open room server: ${err.message}`, 'error');
      }
    }

    return {
      roomCode: this.roomCode,
      directHostInfo: this.directHostInfo,
    };
  }

  async joinGame(rawTarget) {
    await this.disconnect();
    this.mode = 'online-client';
    const target = String(rawTarget || '').trim();
    if (!target) {
      throw new Error('Enter a 6-letter Room Code or Host IP:Port');
    }

    // Decide transport: IP/host/ws URL vs 6-char Room Code
    const looksLikeAddress =
      target.includes('.') ||
      target.includes(':') ||
      target.toLowerCase().startsWith('localhost') ||
      target.toLowerCase().startsWith('ws://') ||
      target.toLowerCase().startsWith('wss://');

    if (looksLikeAddress) {
      this.onStatus(`Connecting directly to ${target}...`, 'waiting');
      if (this.isDesktop) {
        this._bindElectronEvents();
        await window.electronAPI.clientConnect(target, 27015);
        return { via: 'electron-ws', target };
      }

      // Browser WebSocket fallback (useful in dev preview)
      const url = target.startsWith('ws') ? target : `ws://${target.includes(':') ? target : `${target}:27015`}`;
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(url);
        this.browserWs = ws;
        const timer = setTimeout(() => {
          ws.close();
          reject(new Error(`Timed out connecting to ${url}`));
        }, 8000);
        ws.onopen = () => {
          clearTimeout(timer);
          this.transport = 'browser-ws';
          this.partnerConnected = true;
          this.onPartnerConnected({ via: 'WebSocket' });
          this.onStatus('Connected to host!', 'connected');
          resolve({ via: 'browser-ws', target: url });
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'ping_ts') {
              ws.send(JSON.stringify({ type: 'pong_ts', ts: msg.ts }));
              if (typeof msg.rttMs === 'number') this.rttMs = msg.rttMs;
              return;
            }
            this.onMessage(msg);
          } catch (_) {}
        };
        ws.onclose = () => {
          clearTimeout(timer);
          this.partnerConnected = false;
          this.onPartnerDisconnected();
        };
        ws.onerror = () => {
          clearTimeout(timer);
          reject(new Error(`Could not reach ${url}`));
        };
      });
    }

    // Room Code P2P WebRTC connection via PeerJS
    const code = target.toUpperCase().replace(/[^A-Z0-9]/g, '');
    this.roomCode = code;
    this.onStatus(`Joining room ${code}...`, 'waiting');

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 1, config: { iceServers: ICE_SERVERS } });
      this.peer = peer;
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Could not find room ${code}. Check that your friend is hosting.`));
          this.disconnect();
        }
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${code.toLowerCase()}`, {
          reliable: false,
          serialization: 'json',
        });
        this.conn = conn;
        conn.on('open', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this.transport = 'peerjs';
            this._setupPeerConn(conn, false);
            resolve({ via: 'peerjs', roomCode: code });
          }
        });
        conn.on('error', (err) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(err);
          }
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Connection error: ${err.type || err.message}`));
        }
      });
    });
  }

  _setupPeerConn(conn, isHost) {
    this.partnerConnected = true;
    this.onPartnerConnected({ via: 'Room Code (P2P)' });
    this.onStatus(isHost ? `Friend joined room ${this.roomCode}!` : `Connected to room ${this.roomCode}!`, 'connected');

    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.conn && this.conn.open) {
        this.conn.send({ type: 'peer_ping', ts: Date.now(), rttMs: this.rttMs });
      }
    }, 2000);

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'peer_ping' && typeof data.ts === 'number') {
        conn.send({ type: 'peer_pong', ts: data.ts });
        if (typeof data.rttMs === 'number') this.rttMs = data.rttMs;
        return;
      }
      if (data.type === 'peer_pong' && typeof data.ts === 'number') {
        this.rttMs = Math.max(1, Date.now() - data.ts);
        return;
      }
      this.onMessage(data);
    });

    conn.on('close', () => {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.partnerConnected = false;
      this.transport = null;
      this.onPartnerDisconnected();
      this.onStatus('Partner disconnected.', 'waiting');
    });
  }

  send(payload) {
    if (!this.partnerConnected) return false;
    if (this.transport === 'peerjs' && this.conn?.open) {
      try {
        this.conn.send(payload);
        return true;
      } catch (_) {
        return false;
      }
    }
    if (this.transport === 'electron-ws' && this.isDesktop) {
      if (this.mode === 'online-host') window.electronAPI.hostBroadcast(payload);
      else window.electronAPI.clientSend(payload);
      return true;
    }
    if (this.transport === 'browser-ws' && this.browserWs?.readyState === WebSocket.OPEN) {
      this.browserWs.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  async disconnect() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.conn) {
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    if (this.browserWs) {
      try { this.browserWs.close(); } catch (_) {}
      this.browserWs = null;
    }
    if (this.isDesktop) {
      if (this.mode === 'online-host') {
        try { await window.electronAPI.hostStop(); } catch (_) {}
      }
      if (this.mode === 'online-client') {
        try { await window.electronAPI.clientDisconnect(); } catch (_) {}
      }
    }
    this.partnerConnected = false;
    this.transport = null;
    this.directHostInfo = null;
    this.rttMs = 0;
  }
}
