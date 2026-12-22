// Persistent user profile, high scores, and global CPU/Speed preferences

const KEY = "neon_arcade_20_profile_en_v2";

const DEFAULT_DATA = {
  nickname: "PLAYER" + Math.floor(100 + Math.random() * 900),
  soundEnabled: true,
  shakeEnabled: true,
  cpuLevel: "normal", // 'easy' | 'normal' | 'hard' | 'insane'
  gameSpeed: 1.0,     // 0.7 | 1.0 | 1.3
  totalPlays: 0,
  onlineWins: 0,
  highScores: {},
  favorites: [],
};

class StorageManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { ...DEFAULT_DATA };
      return { ...DEFAULT_DATA, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_DATA };
    }
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {}
  }

  getNickname() {
    return this.data.nickname;
  }

  setNickname(name) {
    const clean = (name || "").trim().slice(0, 16) || DEFAULT_DATA.nickname;
    this.data.nickname = clean;
    this.save();
    return clean;
  }

  getCpuLevel() {
    return this.data.cpuLevel || "normal";
  }

  setCpuLevel(level) {
    if (["easy", "normal", "hard", "insane"].includes(level)) {
      this.data.cpuLevel = level;
      this.save();
    }
    return this.data.cpuLevel;
  }

  getGameSpeed() {
    return Number(this.data.gameSpeed) || 1.0;
  }

  setGameSpeed(spd) {
    const num = Number(spd);
    if (!Number.isNaN(num) && num >= 0.5 && num <= 2.0) {
      this.data.gameSpeed = num;
      this.save();
    }
    return this.data.gameSpeed;
  }

  getHighScore(gameId) {
    return this.data.highScores[gameId] || 0;
  }

  recordScore(gameId, score, lowerIsBetter = false) {
    if (typeof score !== "number" || Number.isNaN(score) || score <= 0) return false;
    const prev = this.data.highScores[gameId];
    const isNew = prev === undefined || (lowerIsBetter ? score < prev : score > prev);
    if (isNew) {
      this.data.highScores[gameId] = score;
      this.save();
    }
    return isNew;
  }

  incrementPlays() {
    this.data.totalPlays = (this.data.totalPlays || 0) + 1;
    this.save();
  }

  incrementWins() {
    this.data.onlineWins = (this.data.onlineWins || 0) + 1;
    this.save();
  }

  toggleFavorite(gameId) {
    const idx = this.data.favorites.indexOf(gameId);
    if (idx >= 0) this.data.favorites.splice(idx, 1);
    else this.data.favorites.push(gameId);
    this.save();
    return this.isFavorite(gameId);
  }

  isFavorite(gameId) {
    return this.data.favorites.includes(gameId);
  }
}

export const storage = new StorageManager();
