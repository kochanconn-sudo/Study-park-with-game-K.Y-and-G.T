// DOPAMINE "JUICE" ENGINE
// Zero-dependency Web Audio synthesizer + fullscreen 60fps particle overlay + floating popups + screen shake

import { storage } from "./storage.js";

const SCALE_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]; // Pentatonic euphoria scale!
const NEON_PALETTE = ["#00f5d4", "#ff2a85", "#fee440", "#9b5de5", "#00bbf9", "#ff6b35", "#72efdd"];

class JuiceEngine {
  constructor() {
    this.audioCtx = null;
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rings = [];
    this.combo = 0;
    this.comboTimer = null;
    this.feverActive = false;
    this._raf = null;
  }

  init() {
    this.canvas = document.getElementById("juice-canvas");
    if (this.canvas) {
      this.ctx = this.canvas.getContext("2d");
      const resize = () => {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener("resize", resize);
      this._loop();
    }

    // Unlock Web Audio on first user interaction
    const unlock = () => {
      this._ensureAudio();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  _ensureAudio() {
    if (!storage.data.soundEnabled) return null;
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  // ==================== Synthesizer Sound Effects ====================

  tone({ freq = 440, endFreq = null, type = "sine", duration = 0.12, gain = 0.16, delay = 0 } = {}) {
    const ac = this._ensureAudio();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.15, gain = 0.15 } = {}) {
    const ac = this._ensureAudio();
    if (!ac) return;
    const bufferSize = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  playClick() {
    this.tone({ freq: 580, endFreq: 860, type: "triangle", duration: 0.055, gain: 0.11 });
  }

  playPop(step = 0) {
    const semi = SCALE_SEMITONES[Math.min(step, SCALE_SEMITONES.length - 1)];
    const base = 330 * Math.pow(2, semi / 12);
    this.tone({ freq: base, endFreq: base * 1.35, type: "sine", duration: 0.11, gain: 0.16 });
    this.tone({ freq: base * 2, endFreq: base * 2.5, type: "triangle", duration: 0.07, gain: 0.07, delay: 0.015 });
  }

  playCombo(comboCount = null) {
    if (comboCount !== null) {
      this.combo = comboCount;
    } else {
      this.combo++;
    }
    clearTimeout(this.comboTimer);
    this.comboTimer = setTimeout(() => {
      this.combo = 0;
    }, 2400);

    const idx = Math.min(this.combo - 1, SCALE_SEMITONES.length - 1);
    const semi = SCALE_SEMITONES[Math.max(0, idx)];
    const freq = 293.66 * Math.pow(2, semi / 12);
    this.tone({ freq, endFreq: freq * 1.25, type: "triangle", duration: 0.13, gain: 0.18 });
    if (this.combo >= 4) {
      this.tone({ freq: freq * 1.5, endFreq: freq * 2, type: "sine", duration: 0.15, gain: 0.1, delay: 0.03 });
    }
    if (this.combo >= 8) {
      this.tone({ freq: freq * 2, endFreq: freq * 3, type: "square", duration: 0.12, gain: 0.05, delay: 0.05 });
    }
    return this.combo;
  }

  playCoin() {
    this.tone({ freq: 987.77, type: "sine", duration: 0.08, gain: 0.14 });
    this.tone({ freq: 1318.51, type: "sine", duration: 0.22, gain: 0.14, delay: 0.065 });
  }

  playJackpot() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((f, i) => {
      this.tone({ freq: f, endFreq: f * 1.06, type: "triangle", duration: 0.18, gain: 0.15, delay: i * 0.055 });
    });
  }

  playExplosion() {
    this.noise({ duration: 0.24, gain: 0.22 });
    this.tone({ freq: 160, endFreq: 38, type: "sawtooth", duration: 0.25, gain: 0.18 });
  }

  playWarning() {
    this.tone({ freq: 440, endFreq: 280, type: "sawtooth", duration: 0.14, gain: 0.14 });
    this.tone({ freq: 440, endFreq: 260, type: "sawtooth", duration: 0.16, gain: 0.14, delay: 0.16 });
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone({ freq: f, type: "triangle", duration: i === 3 ? 0.45 : 0.14, gain: 0.18, delay: i * 0.1 });
    });
  }

  playLose() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      this.tone({ freq: f, type: "sawtooth", duration: i === 3 ? 0.4 : 0.15, gain: 0.11, delay: i * 0.12 });
    });
  }

  // ==================== Visual Dopamine Effects ====================

  burst(x, y, { count = 22, color = null, speed = 7, size = 5, gravity = 0.18, ring = true } = {}) {
    if (!this.canvas) return;
    const cx = x ?? window.innerWidth / 2;
    const cy = y ?? window.innerHeight / 2;

    if (ring) {
      this.rings.push({
        x: cx,
        y: cy,
        r: 6,
        maxR: 55 + count * 1.4,
        color: color || NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)],
        alpha: 0.9,
      });
    }

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.35 + Math.random() * 0.95);
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - Math.random() * 2,
        gravity,
        size: size * (0.6 + Math.random() * 0.9),
        color: color || NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)],
        alpha: 1,
        decay: 0.016 + Math.random() * 0.02,
        shape: Math.random() > 0.4 ? "circle" : "rect",
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.3,
      });
    }
  }

  confetti(count = 70) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * window.innerWidth,
        y: -10 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 5,
        vy: 2.5 + Math.random() * 4.5,
        gravity: 0.06,
        size: 6 + Math.random() * 6,
        color: NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)],
        alpha: 1,
        decay: 0.006 + Math.random() * 0.006,
        shape: "rect",
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
      });
    }
  }

  floatText(x, y, text, { color = "#fee440", size = 22 } = {}) {
    const layer = document.getElementById("float-layer");
    if (!layer) return;
    const el = document.createElement("div");
    el.className = "juice-float-text";
    el.textContent = text;
    const cx = Math.min(window.innerWidth - 80, Math.max(40, x ?? window.innerWidth / 2));
    const cy = Math.min(window.innerHeight - 40, Math.max(40, y ?? window.innerHeight / 2));
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.color = color;
    el.style.fontSize = `${size}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  shake(intensity = "medium") {
    if (!storage.data.shakeEnabled) return;
    const target = document.getElementById("game-stage-wrap") || document.body;
    const cls = intensity === "heavy" ? "shake-heavy" : "shake-light";
    target.classList.remove("shake-light", "shake-heavy");
    void target.offsetWidth;
    target.classList.add(cls);
    setTimeout(() => target.classList.remove(cls), 360);
  }

  flash(color = "rgba(0, 245, 212, 0.22)") {
    const el = document.getElementById("screen-flash");
    if (!el) return;
    el.style.background = color;
    el.style.opacity = "1";
    requestAnimationFrame(() => {
      el.style.opacity = "0";
    });
  }

  setFever(active) {
    this.feverActive = active;
    document.body.classList.toggle("fever-mode", Boolean(active));
    if (active) {
      this.playJackpot();
      this.flash("rgba(254, 228, 64, 0.25)");
    }
  }

  _loop() {
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.r += (rg.maxR - rg.r) * 0.18;
        rg.alpha -= 0.045;
        if (rg.alpha <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        this.ctx.save();
        this.ctx.strokeStyle = rg.color;
        this.ctx.globalAlpha = rg.alpha;
        this.ctx.lineWidth = 3;
        this.ctx.shadowColor = rg.color;
        this.ctx.shadowBlur = 12;
        this.ctx.beginPath();
        this.ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.restore();
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.rot += p.vrot;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        this.ctx.fillStyle = p.color;
        this.ctx.shadowColor = p.color;
        this.ctx.shadowBlur = 10;
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rot);
        if (p.shape === "rect") {
          this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        } else {
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.restore();
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }
}

export const juice = new JuiceEngine();
