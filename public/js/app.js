// NEON ARCADE 20 - Main Portal, Multiplayer Lobby & Game Lifecycle Controller (English Edition)

import { CATEGORIES, GAMES, getGameById } from "./registry.js";
import { storage } from "./core/storage.js";
import { juice } from "./core/juice.js";
import { network } from "./core/network.js";
import { createRNG } from "./core/rng.js";

class ArcadeApp {
  constructor() {
    this.activeCategory = "all";
    this.searchQuery = "";
    this.currentGame = null;
    this.currentInstance = null;
    this.currentCleanups = [];
    this.currentScore = 0;
    this.matchFinished = false;
  }

  init() {
    juice.init();
    this._bindUI();
    this._renderCategories();
    this._renderCatalog();
    this._updateStatsUI();
    this._populateModalSelect();

    network.init();
    this._bindNetwork();

    const params = new URLSearchParams(location.search);
    const roomParam = params.get("room");
    const gameParam = params.get("game");
    if (roomParam) {
      setTimeout(() => {
        network.joinRoom(roomParam, storage.getNickname());
      }, 500);
    } else if (gameParam) {
      this.launchSolo(gameParam);
    }
  }

  // ==================== UI Bindings ====================

  _bindUI() {
    const nickInput = document.getElementById("nickname-input");
    nickInput.value = storage.getNickname();
    nickInput.addEventListener("change", () => {
      nickInput.value = storage.setNickname(nickInput.value);
    });

    // Global CPU Level & Speed sync across topbar and arena header
    const cpuSelects = [
      document.getElementById("global-cpu-select"),
      document.getElementById("arena-cpu-select"),
    ];
    const speedSelects = [
      document.getElementById("global-speed-select"),
      document.getElementById("arena-speed-select"),
    ];

    const syncSettingsUI = () => {
      const cpu = storage.getCpuLevel();
      const spd = String(storage.getGameSpeed());
      cpuSelects.forEach((el) => { if (el) el.value = cpu; });
      speedSelects.forEach((el) => { if (el) el.value = spd; });
    };
    syncSettingsUI();

    cpuSelects.forEach((sel) => {
      sel.addEventListener("change", () => {
        const next = storage.setCpuLevel(sel.value);
        syncSettingsUI();
        juice.playClick();
        this.toast(`🤖 CPU Difficulty set to ${next.toUpperCase()}`);
      });
    });

    speedSelects.forEach((sel) => {
      sel.addEventListener("change", () => {
        const next = storage.setGameSpeed(sel.value);
        syncSettingsUI();
        juice.playClick();
        this.toast(`⚡ Game Speed set to ${next}x`);
      });
    });

    const soundBtn = document.getElementById("btn-sound-toggle");
    const syncSoundIcon = () => {
      soundBtn.textContent = storage.data.soundEnabled ? "🔊" : "🔇";
    };
    syncSoundIcon();
    soundBtn.addEventListener("click", () => {
      storage.data.soundEnabled = !storage.data.soundEnabled;
      storage.save();
      syncSoundIcon();
      if (storage.data.soundEnabled) juice.playClick();
    });

    document.getElementById("btn-home").addEventListener("click", () => {
      juice.playClick();
      this.showCatalog();
    });

    document.getElementById("btn-back-catalog").addEventListener("click", () => {
      juice.playClick();
      this.showCatalog();
    });

    document.getElementById("search-input").addEventListener("input", (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this._renderCatalog();
    });

    document.getElementById("btn-hero-quick").addEventListener("click", () => {
      juice.playClick();
      this.openRoomModal("g01_2048");
    });

    document.getElementById("btn-hero-random").addEventListener("click", () => {
      juice.playCoin();
      const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
      if (network.inRoom() && network.isHost()) {
        network.startGame(pick.id, { speed: storage.getGameSpeed(), cpuLevel: storage.getCpuLevel() });
      } else {
        this.launchSolo(pick.id);
      }
    });

    document.getElementById("btn-inline-join").addEventListener("click", () => {
      const code = document.getElementById("inline-room-code").value.trim();
      if (!code) {
        this.toast("Enter a 4-character Room Code first!");
        return;
      }
      juice.playClick();
      network.joinRoom(code, storage.getNickname());
    });

    document.getElementById("btn-open-create").addEventListener("click", () => {
      juice.playClick();
      this.openRoomModal(this.currentGame?.id || "g01_2048");
    });
    document.getElementById("btn-open-join").addEventListener("click", () => {
      juice.playClick();
      this.openRoomModal(this.currentGame?.id || "g01_2048");
      setTimeout(() => document.getElementById("modal-join-code").focus(), 60);
    });

    document.getElementById("btn-close-modal").addEventListener("click", () => {
      document.getElementById("room-modal").classList.add("hidden");
    });

    document.getElementById("btn-confirm-create").addEventListener("click", () => {
      juice.playCoin();
      const name = storage.setNickname(document.getElementById("modal-nickname").value);
      document.getElementById("nickname-input").value = name;
      const gameId = document.getElementById("modal-game-select").value;
      network.createRoom(name, gameId, true);
      document.getElementById("room-modal").classList.add("hidden");
    });

    document.getElementById("btn-confirm-join").addEventListener("click", () => {
      const code = document.getElementById("modal-join-code").value.trim();
      if (!code) {
        this.toast("Please enter a Room Code");
        return;
      }
      juice.playClick();
      const name = storage.setNickname(document.getElementById("modal-nickname").value);
      document.getElementById("nickname-input").value = name;
      network.joinRoom(code, name);
      document.getElementById("room-modal").classList.add("hidden");
    });

    document.getElementById("btn-refresh-rooms").addEventListener("click", () => {
      network.listRooms();
    });

    document.getElementById("btn-copy-code").addEventListener("click", () => {
      if (!network.room) return;
      const inviteUrl = `${location.origin}${location.pathname}?room=${network.room.roomId}`;
      navigator.clipboard?.writeText(inviteUrl).catch(() => {});
      juice.playCoin();
      this.toast(`Copied invite link (Code: ${network.room.roomId})!`);
    });

    document.getElementById("btn-room-start").addEventListener("click", () => {
      if (!network.room) return;
      if (!network.isHost()) {
        this.toast("Waiting for the room host to start...");
        return;
      }
      juice.playJackpot();
      network.startGame(network.room.gameId, { speed: storage.getGameSpeed(), cpuLevel: storage.getCpuLevel() });
    });

    document.getElementById("btn-room-leave").addEventListener("click", () => {
      juice.playClick();
      network.leaveRoom();
      this._syncRoomBar();
      this.toast("Left the room");
    });

    document.getElementById("btn-restart-game").addEventListener("click", () => {
      if (!this.currentGame) return;
      juice.playClick();
      if (network.inRoom()) {
        if (network.isHost()) {
          network.startGame(this.currentGame.id, { speed: storage.getGameSpeed(), cpuLevel: storage.getCpuLevel() });
        } else {
          this.toast("Only the host can restart the match");
        }
      } else {
        this.launchSolo(this.currentGame.id);
      }
    });

    document.getElementById("btn-invite-from-game").addEventListener("click", () => {
      juice.playClick();
      if (network.inRoom()) {
        const inviteUrl = `${location.origin}${location.pathname}?room=${network.room.roomId}`;
        navigator.clipboard?.writeText(inviteUrl).catch(() => {});
        this.toast(`Invite link for room ${network.room.roomId} copied!`);
      } else {
        network.createRoom(storage.getNickname(), this.currentGame?.id || "g01_2048", true);
      }
    });

    document.getElementById("emote-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-emoji]");
      if (!btn) return;
      const emoji = btn.dataset.emoji;
      const text = btn.dataset.text || "";
      juice.playPop(4);
      if (network.inRoom()) {
        network.sendEmote(emoji, text);
      } else {
        this._pushEmoteFeed({ fromName: storage.getNickname(), color: "#00f5d4", emoji, text });
      }
    });

    document.getElementById("btn-result-rematch").addEventListener("click", () => {
      document.getElementById("result-modal").classList.add("hidden");
      if (!this.currentGame) return;
      if (network.inRoom()) {
        if (network.isHost()) {
          network.startGame(this.currentGame.id, { speed: storage.getGameSpeed(), cpuLevel: storage.getCpuLevel() });
        } else {
          this.toast("Waiting for host to start rematch...");
        }
      } else {
        this.launchSolo(this.currentGame.id);
      }
    });

    document.getElementById("btn-result-catalog").addEventListener("click", () => {
      document.getElementById("result-modal").classList.add("hidden");
      if (network.inRoom() && network.isHost()) {
        network.returnLobby();
      }
      this.showCatalog();
    });
  }

  // ==================== Network Event Bindings ====================

  _bindNetwork() {
    network.on("status", ({ mode, onlineCount }) => {
      const el = document.getElementById("net-status-text");
      if (mode === "ws") {
        el.textContent = `Server Online (${onlineCount})`;
      } else if (mode === "p2p") {
        el.textContent = "P2P Online Ready";
      } else {
        el.textContent = "Local Multi-Tab Ready";
      }
    });

    network.on("rooms_list", (list) => {
      const box = document.getElementById("public-rooms-list");
      if (!list.length) {
        box.innerHTML = `<div style="color:var(--text-dim);font-size:0.78rem;">No open public rooms right now</div>`;
        return;
      }
      box.innerHTML = list
        .map((r) => {
          const g = getGameById(r.gameId);
          return `<div class="pub-room-item">
            <span><strong>${r.roomId}</strong> · ${g.icon} ${g.title} (${r.players.length}P)</span>
            <button class="btn btn-neon-cyan btn-sm" data-join="${r.roomId}">Join</button>
          </div>`;
        })
        .join("");
      box.querySelectorAll("[data-join]").forEach((b) => {
        b.addEventListener("click", () => {
          network.joinRoom(b.dataset.join, storage.getNickname());
          document.getElementById("room-modal").classList.add("hidden");
        });
      });
    });

    network.on("room_joined", (room) => {
      juice.playCoin();
      this._syncRoomBar();
      this._renderVersusSidebar();
      this.toast(`Joined Room ${room.roomId}! Share the code with friends!`);
    });

    network.on("room_updated", (msg) => {
      this._syncRoomBar();
      this._renderVersusSidebar();
      if (msg.joinedPlayerName) {
        juice.playPop(6);
        this.toast(`🎉 ${msg.joinedPlayerName} joined the room!`);
      } else if (msg.leftPlayerName) {
        this.toast(`${msg.leftPlayerName} left the room`);
      }
    });

    network.on("left_room", () => {
      this._syncRoomBar();
      this._renderVersusSidebar();
    });

    network.on("game_start", ({ room, seed, config }) => {
      document.getElementById("result-modal").classList.add("hidden");
      if (config?.speed) {
        storage.setGameSpeed(config.speed);
        document.getElementById("global-speed-select").value = String(config.speed);
        document.getElementById("arena-speed-select").value = String(config.speed);
      }
      this._syncRoomBar();
      this._mountGame(room.gameId, { mode: "online", seed, config });
    });

    network.on("peer_score", () => {
      this._renderVersusSidebar();
      if (this.matchFinished && !document.getElementById("result-modal").classList.contains("hidden")) {
        this._renderResultRankings();
      }
    });

    network.on("emote", (msg) => {
      this._pushEmoteFeed(msg);
      juice.floatText(
        window.innerWidth - 180 + (Math.random() - 0.5) * 80,
        220 + (Math.random() - 0.5) * 60,
        `${msg.emoji} ${msg.fromName}`,
        { color: msg.color || "#00f5d4", size: 20 }
      );
    });

    network.on("error", (errMsg) => {
      juice.playWarning();
      this.toast(`⚠️ ${errMsg}`);
    });
  }

  // ==================== Catalog & Room Rendering ====================

  _populateModalSelect() {
    const sel = document.getElementById("modal-game-select");
    sel.innerHTML = GAMES.map((g) => `<option value="${g.id}">${g.number}. ${g.icon} ${g.title}</option>`).join("");
  }

  openRoomModal(defaultGameId = "g01_2048") {
    document.getElementById("modal-nickname").value = storage.getNickname();
    document.getElementById("modal-game-select").value = defaultGameId;
    document.getElementById("room-modal").classList.remove("hidden");
    network.listRooms();
  }

  _syncRoomBar() {
    const bar = document.getElementById("room-bar");
    const room = network.room;
    if (!room) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    document.getElementById("room-code-display").textContent = room.roomId;
    const game = getGameById(room.gameId);
    document.getElementById("room-game-title").textContent = `${game.icon} ${game.title}`;

    const strip = document.getElementById("room-players-strip");
    strip.innerHTML = room.players
      .map(
        (p) => `<div class="player-pill">
          <span class="player-dot" style="background:${p.color};box-shadow:0 0 8px ${p.color}"></span>
          <span>${this._esc(p.name)}${p.isHost ? " 👑" : ""}${p.id === network.playerId ? " (YOU)" : ""}</span>
        </div>`
      )
      .join("");

    const startBtn = document.getElementById("btn-room-start");
    if (network.isHost()) {
      startBtn.textContent = `🚀 Start ${game.title}!`;
      startBtn.disabled = false;
    } else {
      startBtn.textContent = "⏳ Waiting for Host...";
      startBtn.disabled = false;
    }
  }

  _renderCategories() {
    const wrap = document.getElementById("category-tabs");
    wrap.innerHTML = CATEGORIES.map(
      (c) =>
        `<button class="cat-tab ${c.id === this.activeCategory ? "active" : ""}" data-cat="${c.id}">
          ${c.icon} ${c.label}
        </button>`
    ).join("");
    wrap.querySelectorAll(".cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        juice.playClick();
        this.activeCategory = btn.dataset.cat;
        this._renderCategories();
        this._renderCatalog();
      });
    });
  }

  _renderCatalog() {
    const grid = document.getElementById("games-grid");
    const filtered = GAMES.filter((g) => {
      if (this.activeCategory === "featured" && !g.featured) return false;
      if (this.activeCategory === "favorites" && !storage.isFavorite(g.id)) return false;
      if (
        !["all", "featured", "favorites"].includes(this.activeCategory) &&
        g.category !== this.activeCategory
      ) {
        return false;
      }
      if (this.searchQuery) {
        const hay = `${g.title} ${g.subtitle} ${g.desc} ${g.battleType}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-dim);">
        No matching games found. Try another category or keyword!
      </div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((g) => {
        const best = storage.getHighScore(g.id);
        const fav = storage.isFavorite(g.id);
        const inHostRoom = network.inRoom() && network.isHost();
        return `
        <article class="game-card" style="--card-accent:${g.accent}">
          <div>
            <div class="card-top">
              <div class="card-icon-wrap">
                <div class="card-icon">${g.icon}</div>
                <div>
                  <div class="card-num">GAME #${String(g.number).padStart(2, "0")}</div>
                  <div class="card-title">${g.title}</div>
                </div>
              </div>
              <button class="fav-btn ${fav ? "active" : ""}" data-fav="${g.id}" title="Favorite">⭐</button>
            </div>
            <div class="card-tags">
              <span class="tag-pill accent">⚔️ ${g.battleType}</span>
              <span class="tag-pill">👥 ${g.players}</span>
            </div>
            <p class="card-desc">${g.desc}</p>
          </div>
          <div class="card-footer">
            <div class="card-best">BEST: <strong>${best ? best.toLocaleString() : "---"}</strong></div>
            <div class="card-actions">
              <button class="btn btn-outline btn-sm" data-solo="${g.id}">Solo / CPU</button>
              <button class="btn btn-primary-glow btn-sm" data-versus="${g.id}">
                ${inHostRoom ? "Start With Room" : "Online Versus"}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    grid.querySelectorAll("[data-fav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        storage.toggleFavorite(btn.dataset.fav);
        juice.playPop(3);
        this._renderCatalog();
      });
    });

    grid.querySelectorAll("[data-solo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        juice.playClick();
        this.launchSolo(btn.dataset.solo);
      });
    });

    grid.querySelectorAll("[data-versus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const gid = btn.dataset.versus;
        juice.playCoin();
        if (network.inRoom()) {
          if (network.isHost()) {
            network.changeGame(gid);
            network.startGame(gid, { speed: storage.getGameSpeed(), cpuLevel: storage.getCpuLevel() });
          } else {
            this.toast("Only the room host can switch and start games");
          }
        } else {
          this.openRoomModal(gid);
        }
      });
    });
  }

  _updateStatsUI() {
    document.getElementById("stat-plays").textContent = (storage.data.totalPlays || 0).toLocaleString();
    document.getElementById("stat-wins").textContent = (storage.data.onlineWins || 0).toLocaleString();
  }

  // ==================== Game Arena Lifecycle ====================

  showCatalog() {
    this._unmountCurrentGame();
    document.getElementById("arena-view").classList.add("hidden");
    document.getElementById("portal-view").classList.remove("hidden");
    this._renderCatalog();
    this._updateStatsUI();
  }

  launchSolo(gameId) {
    const seed = Math.floor(Math.random() * 2147483640) + 1;
    this._mountGame(gameId, { mode: "solo", seed, config: {} });
  }

  async _mountGame(gameId, { mode = "solo", seed = Date.now(), config = {} } = {}) {
    this._unmountCurrentGame();
    const game = getGameById(gameId);
    this.currentGame = game;
    this.currentScore = 0;
    this.matchFinished = false;

    storage.incrementPlays();
    this._updateStatsUI();

    document.getElementById("portal-view").classList.add("hidden");
    document.getElementById("arena-view").classList.remove("hidden");

    document.getElementById("arena-game-icon").textContent = game.icon;
    document.getElementById("arena-game-title").textContent = game.title;
    document.getElementById("arena-game-controls").textContent = `Controls: ${game.controls}`;
    document.getElementById("arena-game-desc").textContent = `${game.desc} (${game.battleType})`;
    document.getElementById("hud-score").textContent = "0";
    document.getElementById("hud-best").textContent = storage.getHighScore(game.id).toLocaleString();
    document.getElementById("hud-timer-box").classList.add("hidden");
    document.getElementById("arena-status-bar").textContent = "READY...";

    const isOnline = mode === "online" && network.inRoom();
    document.getElementById("arena-mode-pill").textContent = isOnline
      ? `ROOM: ${network.room.roomId}`
      : "SOLO / CPU";
    document.getElementById("versus-room-tag").textContent = isOnline ? network.room.roomId : "SOLO";

    this._renderVersusSidebar();

    const mountEl = document.getElementById("game-mount");
    mountEl.innerHTML = `<div style="padding:40px;color:var(--cyan);font-weight:800;">LOADING ${game.title.toUpperCase()}...</div>`;

    try {
      const mod = await game.load();
      mountEl.innerHTML = "";
      const rng = createRNG(seed);
      const ctx = this._createGameContext(game, isOnline ? "online" : "solo", seed, rng, config);
      this.currentInstance = mod.default ? mod.default(mountEl, ctx) : mod.mount(mountEl, ctx);
    } catch (err) {
      console.error("Failed to mount game:", err);
      mountEl.innerHTML = `<div style="padding:30px;color:var(--pink);">Failed to load game: ${err.message}</div>`;
    }
  }

  _unmountCurrentGame() {
    juice.setFever(false);
    for (const off of this.currentCleanups) {
      try { off(); } catch {}
    }
    this.currentCleanups = [];
    if (this.currentInstance) {
      try {
        if (typeof this.currentInstance === "function") this.currentInstance();
        else if (typeof this.currentInstance.destroy === "function") this.currentInstance.destroy();
      } catch (e) {
        console.warn("Cleanup warning:", e);
      }
      this.currentInstance = null;
    }
    const mountEl = document.getElementById("game-mount");
    if (mountEl) mountEl.innerHTML = "";
  }

  _createGameContext(game, mode, seed, rng, config) {
    const isOnline = mode === "online" && network.inRoom();
    const self = this;

    return {
      game,
      mode,
      isOnline,
      seed,
      rng,
      config,
      juice,
      network,
      playerId: network.playerId,
      playerName: storage.getNickname(),
      isHost: isOnline ? network.isHost() : true,
      getCpuLevel() {
        return storage.getCpuLevel(); // 'easy' | 'normal' | 'hard' | 'insane'
      },
      getSpeed() {
        return storage.getGameSpeed(); // 0.7 | 1.0 | 1.3
      },
      get players() {
        return isOnline
          ? network.room.players
          : [{ id: network.playerId, name: storage.getNickname(), color: "#00f5d4", isHost: true, score: self.currentScore }];
      },
      get opponents() {
        return isOnline ? network.getOpponents() : [];
      },

      setScore(score, extra = {}) {
        self.currentScore = Math.max(0, Math.floor(score));
        document.getElementById("hud-score").textContent = self.currentScore.toLocaleString();
        if (self.currentScore > storage.getHighScore(game.id)) {
          document.getElementById("hud-best").textContent = self.currentScore.toLocaleString();
        }
        if (isOnline) {
          network.sendScore(self.currentScore, extra, true, self.matchFinished);
        }
        self._renderVersusSidebar();
      },

      addScore(delta, x = null, y = null, label = null) {
        const next = self.currentScore + Math.floor(delta);
        this.setScore(next);
        if (delta > 0) {
          const c = juice.playCombo();
          const txt = label || (c >= 3 ? `+${delta} (${c}x COMBO!)` : `+${delta}`);
          if (x !== null && y !== null) {
            juice.floatText(x, y, txt, { color: c >= 5 ? "#00f5d4" : "#fee440", size: c >= 5 ? 25 : 20 });
          }
        }
        return self.currentScore;
      },

      getScore() {
        return self.currentScore;
      },

      setTimer(seconds) {
        const box = document.getElementById("hud-timer-box");
        if (seconds === null || seconds === undefined) {
          box.classList.add("hidden");
        } else {
          box.classList.remove("hidden");
          const s = Math.max(0, Math.ceil(seconds));
          document.getElementById("hud-timer").textContent = `${s}s`;
        }
      },

      setStatus(text) {
        const el = document.getElementById("arena-status-bar");
        if (el) el.textContent = text;
      },

      sendAttack(power = 1, kind = "Hazard", data = {}) {
        if (!isOnline || network.getOpponents().length === 0) return;
        network.sendAttack(power, kind, data);
        self.toast(`⚡ Sent ${kind} (Lv.${power}) to opponents!`);
      },

      sendEvent(event, payload = {}, echo = false) {
        if (!isOnline) return;
        network.sendEvent(event, payload, echo);
      },

      onAttack(fn) {
        const off = network.on("attack_received", (msg) => {
          const alertEl = document.getElementById("attack-alert");
          if (alertEl) {
            alertEl.textContent = `⚠️ ATTACK FROM ${msg.fromName}!`;
            alertEl.classList.remove("hidden");
            setTimeout(() => alertEl.classList.add("hidden"), 1600);
          }
          juice.playWarning();
          juice.shake("heavy");
          juice.flash("rgba(255, 42, 133, 0.25)");
          fn(msg);
        });
        self.currentCleanups.push(off);
      },

      onEvent(fn) {
        const off = network.on("game_event", fn);
        self.currentCleanups.push(off);
      },

      onPeerScore(fn) {
        const off = network.on("peer_score", fn);
        self.currentCleanups.push(off);
      },

      onInterval(fn, ms) {
        const id = setInterval(fn, ms);
        self.currentCleanups.push(() => clearInterval(id));
        return id;
      },

      onTimeout(fn, ms) {
        const id = setTimeout(fn, ms);
        self.currentCleanups.push(() => clearTimeout(id));
        return id;
      },

      onKeyDown(fn) {
        window.addEventListener("keydown", fn);
        self.currentCleanups.push(() => window.removeEventListener("keydown", fn));
      },

      onKeyUp(fn) {
        window.addEventListener("keyup", fn);
        self.currentCleanups.push(() => window.removeEventListener("keyup", fn));
      },

      finish({ score = self.currentScore, win = null, title = null, message = "", lowerIsBetter = false } = {}) {
        if (self.matchFinished) return;
        self.matchFinished = true;
        self.currentScore = Math.floor(score);
        document.getElementById("hud-score").textContent = self.currentScore.toLocaleString();

        const isNewBest = storage.recordScore(game.id, self.currentScore, lowerIsBetter);
        if (isOnline) {
          network.sendScore(self.currentScore, { finished: true }, false, true);
        }

        let didWin = win;
        if (didWin === null && isOnline && network.getOpponents().length > 0) {
          const oppScores = network.getOpponents().map((o) => o.score || 0);
          const bestOpp = Math.max(...oppScores);
          didWin = lowerIsBetter ? self.currentScore < bestOpp : self.currentScore >= bestOpp;
        }

        if (didWin === true) {
          storage.incrementWins();
          juice.playWin();
          juice.confetti(85);
        } else if (didWin === false) {
          juice.playLose();
        } else {
          juice.playJackpot();
          juice.confetti(55);
        }

        self._showResultModal({
          score: self.currentScore,
          didWin,
          title,
          message,
          isNewBest,
          lowerIsBetter,
        });
      },
    };
  }

  _renderVersusSidebar() {
    const box = document.getElementById("versus-players-list");
    if (!box) return;

    const players = network.inRoom()
      ? [...network.room.players]
      : [
          {
            id: network.playerId,
            name: storage.getNickname(),
            color: "#00f5d4",
            score: this.currentScore,
          },
        ];

    players.sort((a, b) => (b.score || 0) - (a.score || 0));
    const maxScore = Math.max(1, ...players.map((p) => p.score || 0));

    box.innerHTML = players
      .map((p, idx) => {
        const pct = Math.min(100, Math.round(((p.score || 0) / maxScore) * 100));
        const isMe = p.id === network.playerId;
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`;
        return `
        <div class="vs-row ${isMe ? "me" : ""}">
          <div class="vs-row-top">
            <span>${medal} ${this._esc(p.name)}${isMe ? " (YOU)" : ""}</span>
            <span class="vs-score">${(p.score || 0).toLocaleString()}</span>
          </div>
          <div class="vs-bar-bg">
            <div class="vs-bar-fill" style="width:${pct}%;background:${p.color};box-shadow:0 0 8px ${p.color}"></div>
          </div>
        </div>`;
      })
      .join("");
  }

  _showResultModal({ score, didWin, title, message, isNewBest, lowerIsBetter }) {
    document.getElementById("result-modal").classList.remove("hidden");
    const h3 = document.getElementById("result-title");
    if (title) {
      h3.textContent = title;
    } else if (didWin === true) {
      h3.textContent = "🏆 VICTORY!!";
    } else if (didWin === false) {
      h3.textContent = "💥 GAME OVER";
    } else {
      h3.textContent = "✨ STAGE COMPLETE!";
    }
    document.getElementById("result-message").textContent = message || "Great match! Ready for another round?";
    document.getElementById("result-my-score").textContent = score.toLocaleString();
    document.getElementById("result-new-best").classList.toggle("hidden", !isNewBest);
    this._renderResultRankings(lowerIsBetter);
  }

  _renderResultRankings(lowerIsBetter = false) {
    const box = document.getElementById("result-rankings");
    if (!network.inRoom()) {
      box.innerHTML = "";
      return;
    }
    const sorted = [...network.room.players].sort((a, b) =>
      lowerIsBetter ? (a.score || 999999) - (b.score || 999999) : (b.score || 0) - (a.score || 0)
    );
    box.innerHTML = sorted
      .map((p, i) => {
        const medal = i === 0 ? "🥇 1st" : i === 1 ? "🥈 2nd" : i === 2 ? "🥉 3rd" : `#${i + 1}`;
        return `<div class="rank-row">
          <span>${medal} · ${this._esc(p.name)}</span>
          <span style="color:var(--yellow);font-family:var(--font-display)">${(p.score || 0).toLocaleString()}</span>
        </div>`;
      })
      .join("");
  }

  _pushEmoteFeed(msg) {
    const feed = document.getElementById("emote-feed");
    if (!feed) return;
    const item = document.createElement("div");
    item.className = "emote-item";
    item.innerHTML = `<strong style="color:${msg.color || "#00f5d4"}">${this._esc(msg.fromName)}:</strong> ${msg.emoji} ${this._esc(msg.text || "")}`;
    feed.prepend(item);
    while (feed.children.length > 15) feed.lastChild.remove();
  }

  toast(text) {
    const wrap = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  _esc(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new ArcadeApp();
  app.init();
});
