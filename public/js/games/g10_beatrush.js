// GAME 10: BEAT RUSH (4-Lane Procedural Synth Rhythm Game - Identical Seed Chart + Speed Scaling!)

const W = 380;
const H = 500;
const LANES = [
  { key: "KeyD", label: "D", color: "#00f5d4", freq: 261.63 },
  { key: "KeyF", label: "F", color: "#00bbf9", freq: 329.63 },
  { key: "KeyJ", label: "J", color: "#ff2a85", freq: 392.0 },
  { key: "KeyK", label: "K", color: "#fee440", freq: 523.25 },
];
const HIT_Y = 425;

export default function mount(root, ctx) {
  let notes = [];
  let flashes = [0, 0, 0, 0];
  let combo = 0;
  let maxCombo = 0;
  let startTime = performance.now() + 900;
  const SONG_DURATION_MS = 55000;
  let running = true;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>COMBO: <strong id="br-combo" style="color:var(--yellow);font-family:var(--font-display)">0</strong></span>
        <span>· MAX COMBO: <strong id="br-max" style="color:var(--cyan)">0</strong></span>
      </div>
      <canvas id="br-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#br-canvas");
  const g = canvas.getContext("2d");
  const comboEl = root.querySelector("#br-combo");
  const maxEl = root.querySelector("#br-max");

  let t = 800;
  while (t < SONG_DURATION_MS - 1200) {
    const lane = ctx.rng.int(0, 3);
    notes.push({ time: t, lane, hit: false, missed: false });
    if (ctx.rng.next() < 0.2) {
      notes.push({ time: t, lane: (lane + 2) % 4, hit: false, missed: false });
    }
    t += ctx.rng.next() < 0.42 ? 240 : 460;
  }

  function triggerLane(laneIdx) {
    if (!running) return;
    flashes[laneIdx] = 1;
    const now = performance.now() - startTime;
    const laneInfo = LANES[laneIdx];

    let best = null;
    let bestDiff = 9999;
    for (const n of notes) {
      if (n.lane !== laneIdx || n.hit || n.missed) continue;
      const diff = Math.abs(n.time - now);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = n;
      }
    }

    const rect = canvas.getBoundingClientRect();
    const lw = W / 4;
    const sx = rect.left + ((laneIdx * lw + lw / 2) / W) * rect.width;
    const sy = rect.top + (HIT_Y / H) * rect.height;

    if (best && bestDiff <= 165) {
      best.hit = true;
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      comboEl.textContent = combo;
      maxEl.textContent = maxCombo;

      const isPerfect = bestDiff <= 75;
      const mult = 1 + Math.floor(combo / 10) * 0.5;
      const pts = Math.round((isPerfect ? 300 : 150) * mult);
      ctx.setScore(ctx.getScore() + pts);
      ctx.juice.tone({
        freq: laneInfo.freq * (isPerfect ? 2 : 1.5),
        endFreq: laneInfo.freq * 2.1,
        type: "triangle",
        duration: 0.14,
        gain: 0.17,
      });
      ctx.juice.burst(sx, sy, { count: isPerfect ? 18 : 9, color: laneInfo.color });
      ctx.juice.floatText(sx, sy - 20, isPerfect ? `PERFECT! +${pts}` : `GREAT +${pts}`, {
        color: isPerfect ? "#fee440" : "#00f5d4",
        size: isPerfect ? 21 : 17,
      });

      if (combo === 25) ctx.juice.setFever(true);
      if (combo > 0 && combo % 20 === 0) ctx.sendAttack(1, "Overdrive Beat");
    } else {
      ctx.juice.tone({ freq: laneInfo.freq * 0.5, type: "sine", duration: 0.06, gain: 0.08 });
    }
  }

  ctx.onKeyDown((e) => {
    if (e.repeat) return;
    const idx = LANES.findIndex((l) => l.key === e.code);
    if (idx >= 0) {
      e.preventDefault();
      triggerLane(idx);
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.min(3, Math.max(0, Math.floor(x / (W / 4))));
    triggerLane(idx);
  });

  function updateAndDraw() {
    const elapsed = performance.now() - startTime;
    const remainSec = Math.max(0, (SONG_DURATION_MS - elapsed) / 1000);
    ctx.setTimer(remainSec);

    g.fillStyle = "#070a19";
    g.fillRect(0, 0, W, H);

    const lw = W / 4;
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = "rgba(255,255,255,0.08)";
      g.strokeRect(i * lw, 0, lw, H);

      if (flashes[i] > 0) {
        const grad = g.createLinearGradient(0, HIT_Y, 0, 120);
        grad.addColorStop(0, LANES[i].color + "66");
        grad.addColorStop(1, "transparent");
        g.fillStyle = grad;
        g.fillRect(i * lw, 120, lw, HIT_Y - 120);
        flashes[i] = Math.max(0, flashes[i] - 0.08);
      }

      g.strokeStyle = LANES[i].color;
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(i * lw + 10, HIT_Y - 12, lw - 20, 24, 8);
      g.stroke();

      g.fillStyle = "rgba(255,255,255,0.5)";
      g.font = "bold 16px Orbitron, sans-serif";
      g.textAlign = "center";
      g.fillText(LANES[i].label, i * lw + lw / 2, H - 22);
    }

    const scrollSpeed = 0.30 * ctx.getSpeed();
    for (const n of notes) {
      if (n.hit || n.missed) continue;
      const dt = n.time - elapsed;
      if (dt < -170) {
        n.missed = true;
        combo = 0;
        comboEl.textContent = "0";
        ctx.juice.setFever(false);
        continue;
      }
      if (dt > 1700) continue;
      const y = HIT_Y - dt * scrollSpeed;
      if (y < -20) continue;
      const c = LANES[n.lane].color;
      g.fillStyle = c;
      g.shadowColor = c;
      g.shadowBlur = 12;
      g.beginPath();
      g.roundRect(n.lane * lw + 12, y - 10, lw - 24, 20, 7);
      g.fill();
    }
    g.shadowBlur = 0;

    if (elapsed >= SONG_DURATION_MS && running) {
      running = false;
      ctx.finish({
        score: ctx.getScore(),
        message: `Track Complete! Max Combo: ${maxCombo}!`,
      });
    }
  }

  let raf;
  function loop() {
    if (!running) return;
    updateAndDraw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Press D / F / J / K (or tap lanes) in rhythm as notes reach the target line!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
