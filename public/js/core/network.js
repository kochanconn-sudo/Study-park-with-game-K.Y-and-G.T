// Hybrid Multiplayer Engine:
// 1. Primary: Tornado WebSocket Server (/ws) for low-latency room multiplayer
// 2. Fallback A: PeerJS WebRTC P2P rooms (works even on pure static hosting like GitHub Pages!)
// 3. Fallback B: BroadcastChannel multi-tab local multiplayer (works completely offline!)

const PLAYER_COLORS = [
  "#00f5d4", "#ff2a85", "#fee440", "#9b5de5",
  "#00bbf9", "#ff6b35", "#38b000", "#f15bb5",
];

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

class NetworkManager {
  constructor() {
    this.mode = "connecting"; // 'ws' | 'p2p' | 'local'
    this.ws = null;
    this.peer = null;
    this.p2pConns = new Map(); // peerId -> DataConnection (host)
    this.hostConn = null; // DataConnection (guest)
    this.bc = null;

    this.playerId = "p_" + Math.random().toString(36).slice(2, 10);
    this.onlineCount = 1;
    this.room = null;
    this.listeners = new Map();
    this._pingTimer = null;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  emitLocal(event, data) {
    const set = this.listeners.get(event);
    if (set) {
      for (const fn of set) {
        try {
          fn(data);
        } catch (err) {
          console.error("Network listener error:", err);
        }
      }
    }
  }

  init() {
    this._tryWebSocket();
  }

  _tryWebSocket() {
    if (location.protocol === "file:") {
      this._setupFallback();
      return;
    }
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${location.host}/ws`;
    let settled = false;

    try {
      const ws = new WebSocket(url);
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch {}
          this._setupFallback();
        }
      }, 2200);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.ws = ws;
        this.mode = "ws";
        this.emitLocal("status", { mode: "ws", onlineCount: this.onlineCount });

        this._pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
          }
        }, 15000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this._handleServerMessage(msg);
        } catch {}
      };

      ws.onclose = () => {
        clearInterval(this._pingTimer);
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          this._setupFallback();
        } else if (this.mode === "ws") {
          this.room = null;
          this.emitLocal("disconnected", {});
          // Attempt reconnect after 3s
          setTimeout(() => this._tryWebSocket(), 3000);
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          this._setupFallback();
        }
      };
    } catch {
      this._setupFallback();
    }
  }

  _setupFallback() {
    // Setup BroadcastChannel for instant multi-tab sync AND PeerJS if available
    if (typeof BroadcastChannel !== "undefined") {
      this.bc = new BroadcastChannel("neon_arcade_20_channel");
      this.bc.onmessage = (ev) => this._handleLocalBusMessage(ev.data);
    }
    this.mode = window.Peer ? "p2p" : "local";
    this.emitLocal("status", { mode: this.mode, onlineCount: 1 });
  }

  _handleServerMessage(msg) {
    switch (msg.type) {
      case "welcome":
        this.playerId = msg.playerId;
        this.onlineCount = msg.onlineCount || 1;
        this.emitLocal("status", { mode: "ws", onlineCount: this.onlineCount });
        break;
      case "pong":
        this.onlineCount = msg.onlineCount || this.onlineCount;
        this.emitLocal("status", { mode: "ws", onlineCount: this.onlineCount });
        break;
      case "rooms_list":
        this.emitLocal("rooms_list", msg.rooms || []);
        break;
      case "room_joined":
        this.room = msg.room;
        this.playerId = msg.playerId || this.playerId;
        this.emitLocal("room_joined", this.room);
        break;
      case "room_updated":
        this.room = msg.room;
        this.emitLocal("room_updated", msg);
        break;
      case "left_room":
        this.room = null;
        this.emitLocal("left_room", {});
        break;
      case "game_start":
        this.room = msg.room;
        this.emitLocal("game_start", msg);
        break;
      case "peer_score":
        if (this.room) {
          const p = this.room.players.find((x) => x.id === msg.playerId);
          if (p) {
            p.score = msg.score;
            p.alive = msg.alive;
            p.finished = msg.finished;
            p.extra = msg.extra;
          }
        }
        this.emitLocal("peer_score", msg);
        break;
      case "attack_received":
        this.emitLocal("attack_received", msg);
        break;
      case "game_event":
        this.emitLocal("game_event", msg);
        break;
      case "emote":
        this.emitLocal("emote", msg);
        break;
      case "error":
        this.emitLocal("error", msg.message);
        break;
    }
  }

  // ==================== Public API ====================

  isHost() {
    if (!this.room) return true;
    return this.room.hostId === this.playerId;
  }

  inRoom() {
    return Boolean(this.room);
  }

  getOpponents() {
    if (!this.room) return [];
    return this.room.players.filter((p) => p.id !== this.playerId);
  }

  listRooms() {
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "list_rooms" }));
    } else {
      this.emitLocal("rooms_list", []);
    }
  }

  createRoom(name, gameId, isPublic = true) {
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "create_room", name, gameId, isPublic }));
      return;
    }
    this._createFallbackRoom(name, gameId);
  }

  joinRoom(roomId, name) {
    const clean = (roomId || "").trim().toUpperCase();
    if (!clean) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "join_room", roomId: clean, name }));
      return;
    }
    this._joinFallbackRoom(clean, name);
  }

  quickMatch(name, gameId) {
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "quick_match", name, gameId }));
      return;
    }
    this._createFallbackRoom(name, gameId);
  }

  leaveRoom() {
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "leave_room" }));
      this.room = null;
      return;
    }
    this._leaveFallbackRoom();
  }

  changeGame(gameId) {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "change_game", gameId }));
      return;
    }
    if (this.isHost()) {
      this.room.gameId = gameId;
      this.room.state = "lobby";
      this._broadcastFallback({ type: "room_updated", room: this.room });
      this.emitLocal("room_updated", { room: this.room });
    }
  }

  returnLobby() {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "return_lobby" }));
      return;
    }
    if (this.isHost()) {
      this.room.state = "lobby";
      this.room.players.forEach((p) => {
        p.score = 0;
        p.alive = true;
        p.finished = false;
      });
      this._broadcastFallback({ type: "room_updated", room: this.room });
      this.emitLocal("room_updated", { room: this.room });
    }
  }

  startGame(gameId, config = {}) {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "start_game", gameId, config }));
      return;
    }
    if (this.isHost()) {
      if (gameId) this.room.gameId = gameId;
      this.room.seed = Math.floor(Math.random() * 2147483640) + 1;
      this.room.state = "playing";
      this.room.players.forEach((p) => {
        p.score = 0;
        p.alive = true;
        p.finished = false;
        p.extra = {};
      });
      const payload = {
        type: "game_start",
        room: this.room,
        seed: this.room.seed,
        config,
        serverTime: Date.now(),
      };
      this._broadcastFallback(payload);
      this.emitLocal("game_start", payload);
    }
  }

  sendScore(score, extra = {}, alive = true, finished = false) {
    if (!this.room) return;
    const me = this.room.players.find((p) => p.id === this.playerId);
    if (me) {
      me.score = score;
      me.alive = alive;
      me.finished = finished;
      me.extra = extra;
    }
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "score_update", score, extra, alive, finished }));
      return;
    }
    this._sendFallbackAction({
      type: "peer_score",
      playerId: this.playerId,
      name: me?.name || "PLAYER",
      color: me?.color || "#00f5d4",
      score,
      alive,
      finished,
      extra,
    });
  }

  sendAttack(power = 1, kind = "garbage", data = {}, targetId = null) {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "attack", power, kind, data, targetId }));
      return;
    }
    const me = this.room.players.find((p) => p.id === this.playerId);
    this._sendFallbackAction({
      type: "attack_received",
      fromId: this.playerId,
      fromName: me?.name || "PLAYER",
      power,
      kind,
      data,
    });
  }

  sendEvent(event, payload = {}, echo = false) {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "game_event", event, payload, echo }));
      return;
    }
    const me = this.room.players.find((p) => p.id === this.playerId);
    const msg = {
      type: "game_event",
      fromId: this.playerId,
      fromName: me?.name || "PLAYER",
      event,
      payload,
    };
    this._sendFallbackAction(msg);
    if (echo) this.emitLocal("game_event", msg);
  }

  sendEmote(emoji, text = "") {
    if (!this.room) return;
    if (this.mode === "ws" && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "emote", emoji, text }));
      return;
    }
    const me = this.room.players.find((p) => p.id === this.playerId);
    const msg = {
      type: "emote",
      fromId: this.playerId,
      fromName: me?.name || "PLAYER",
      color: me?.color || "#00f5d4",
      emoji,
      text,
    };
    this._sendFallbackAction(msg);
    this.emitLocal("emote", msg);
  }

  // ==================== P2P / BroadcastChannel Fallback ====================

  _createFallbackRoom(name, gameId) {
    this._leaveFallbackRoom();
    const code = randomCode();
    this.room = {
      roomId: code,
      gameId: gameId || "g01_2048",
      isPublic: true,
      state: "lobby",
      seed: Math.floor(Math.random() * 2147483640) + 1,
      hostId: this.playerId,
      players: [
        {
          id: this.playerId,
          name: (name || "PLAYER").slice(0, 16),
          color: PLAYER_COLORS[0],
          isHost: true,
          score: 0,
          alive: true,
          finished: false,
          extra: {},
        },
      ],
    };

    if (window.Peer) {
      try {
        this.peer = new window.Peer(`neonarcade20-room-${code}`);
        this.peer.on("connection", (conn) => {
          conn.on("data", (data) => this._handleHostP2PData(conn, data));
          conn.on("close", () => this._removeGuestPeer(conn.peer));
        });
      } catch {}
    }

    this.emitLocal("room_joined", this.room);
  }

  _joinFallbackRoom(code, name) {
    this._leaveFallbackRoom();
    // Try BroadcastChannel discovery first (instant for local multi-tab), and PeerJS simultaneously
    let joined = false;
    if (this.bc) {
      this._pendingJoinCode = code;
      this.bc.postMessage({
        bus: "join_req",
        roomId: code,
        player: { id: this.playerId, name: (name || "PLAYER").slice(0, 16) },
      });
      setTimeout(() => {
        if (this.room) joined = true;
      }, 250);
    }

    if (window.Peer) {
      setTimeout(() => {
        if (this.room) return;
        try {
          this.peer = new window.Peer();
          this.peer.on("open", () => {
            const conn = this.peer.connect(`neonarcade20-room-${code}`);
            conn.on("open", () => {
              this.hostConn = conn;
              conn.send({
                bus: "join_req",
                roomId: code,
                player: { id: this.playerId, name: (name || "PLAYER").slice(0, 16) },
              });
            });
            conn.on("data", (msg) => this._handleServerMessage(msg));
            conn.on("error", () => this.emitLocal("error", `Could not connect to room '${code}'`));
          });
        } catch {
          if (!joined) this.emitLocal("error", `Room '${code}' not found`);
        }
      }, 300);
    } else {
      setTimeout(() => {
        if (!this.room) {
          this.emitLocal("error", `Room '${code}' not found (create a room in another tab first)`);
        }
      }, 450);
    }
  }

  _leaveFallbackRoom() {
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.p2pConns.clear();
    this.hostConn = null;
    if (this.room && this.bc) {
      this.bc.postMessage({ bus: "leave", roomId: this.room.roomId, playerId: this.playerId });
    }
    this.room = null;
    this._pendingJoinCode = null;
  }

  _handleHostP2PData(conn, data) {
    if (!this.room || !this.isHost()) return;
    if (data.bus === "join_req") {
      const p = data.player;
      const color = PLAYER_COLORS[this.room.players.length % PLAYER_COLORS.length];
      this.room.players.push({
        id: p.id,
        name: p.name,
        color,
        isHost: false,
        score: 0,
        alive: true,
        finished: false,
        extra: {},
        _peerKey: conn.peer,
      });
      this.p2pConns.set(p.id, conn);
      conn.send({ type: "room_joined", room: this.room, playerId: p.id });
      this._broadcastFallback({ type: "room_updated", room: this.room, joinedPlayerName: p.name }, p.id);
      this.emitLocal("room_updated", { room: this.room, joinedPlayerName: p.name });
    } else if (data.bus === "relay") {
      this._handleServerMessage(data.msg);
      this._broadcastFallback(data.msg, data.senderId);
    }
  }

  _removeGuestPeer(peerKey) {
    if (!this.room || !this.isHost()) return;
    const idx = this.room.players.findIndex((p) => p._peerKey === peerKey);
    if (idx >= 0) {
      const [removed] = this.room.players.splice(idx, 1);
      this.p2pConns.delete(removed.id);
      this._broadcastFallback({ type: "room_updated", room: this.room, leftPlayerName: removed.name });
      this.emitLocal("room_updated", { room: this.room, leftPlayerName: removed.name });
    }
  }

  _handleLocalBusMessage(data) {
    if (!data) return;
    if (data.bus === "join_req" && this.room && this.isHost() && data.roomId === this.room.roomId) {
      const p = data.player;
      if (!this.room.players.some((x) => x.id === p.id)) {
        const color = PLAYER_COLORS[this.room.players.length % PLAYER_COLORS.length];
        this.room.players.push({
          id: p.id,
          name: p.name,
          color,
          isHost: false,
          score: 0,
          alive: true,
          finished: false,
          extra: {},
        });
      }
      this.bc.postMessage({ bus: "join_ack", roomId: this.room.roomId, targetId: p.id, room: this.room });
      this.bc.postMessage({
        bus: "room_msg",
        roomId: this.room.roomId,
        excludeId: p.id,
        msg: { type: "room_updated", room: this.room, joinedPlayerName: p.name },
      });
      this.emitLocal("room_updated", { room: this.room, joinedPlayerName: p.name });
    } else if (data.bus === "join_ack" && data.targetId === this.playerId && this._pendingJoinCode === data.roomId) {
      this._pendingJoinCode = null;
      this.room = data.room;
      this.emitLocal("room_joined", this.room);
    } else if (data.bus === "leave" && this.room && data.roomId === this.room.roomId) {
      this.room.players = this.room.players.filter((p) => p.id !== data.playerId);
      this.emitLocal("room_updated", { room: this.room });
    } else if (data.bus === "room_msg" && this.room && data.roomId === this.room.roomId) {
      if (data.excludeId !== this.playerId) {
        this._handleServerMessage(data.msg);
      }
    }
  }

  _broadcastFallback(msg, excludeId = null) {
    if (!this.room) return;
    for (const [pid, conn] of this.p2pConns.entries()) {
      if (pid !== excludeId) {
        try { conn.send(msg); } catch {}
      }
    }
    if (this.bc) {
      this.bc.postMessage({
        bus: "room_msg",
        roomId: this.room.roomId,
        excludeId: excludeId || this.playerId,
        msg,
      });
    }
  }

  _sendFallbackAction(msg) {
    if (!this.room) return;
    if (this.hostConn) {
      try {
        this.hostConn.send({ bus: "relay", senderId: this.playerId, msg });
      } catch {}
    } else {
      this._broadcastFallback(msg, this.playerId);
    }
  }
}

export const network = new NetworkManager();
