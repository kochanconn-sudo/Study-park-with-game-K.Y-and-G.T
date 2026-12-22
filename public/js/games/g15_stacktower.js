// GAME 15: STACK TOWER (Perfect Timing Skyscraper - Combo Width Expansion + Speed Scaling!)

const W = 380;
const H = 500;
const BLOCK_H = 26;

export default function mount(root, ctx) {
  let stack = [{ x: 90, w: 200, color: "#00f5d4" }];
  let debris = [];
  let level = 1;
  let perfectStreak = 0;
  let mover = { x: 0, w: 200, vx: 3.3, dir: 1 };
  let running = true;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>FLOOR: <strong id="st-floor" style="color:var(--cyan);font-family:var(--font-display)">1F</strong></span>
        <span>· PERFECT STREAK: <strong id="st-perf" style="color:var(--yellow);font-family:var(--font-display)">0</strong></span>
      </div>
      <canvas id="st-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#st-canvas");
  const g = canvas.getContext("2d");
  const floorEl = root.querySelector("#st-floor");
  const perfEl = root.querySelector("#st-perf");

  function colorFor(lvl) {
    const hue = (170 + lvl * 16) % 360;
    return `hsl(${hue}, 92%, 58%)`;
  }

  function placeBlock() {
    if (!running) return;
    const top = stack[stack.length - 1];
    const diff = mover.x - top.x;
    const absDiff = Math.abs(diff);

    const rect = canvas.getBoundingClientRect();
    const sx = rect.left + ((mover.x + mover.w / 2) / W) * rect.width;
    const sy = rect.top + rect.height * 0.45;

    if (absDiff >= mover.w) {
      ctx.juice.playExplosion();
      ctx.juice.shake("heavy");
      running = false;
      ctx.finish({
        score: ctx.getScore(),
        message: `Built a ${level}-Floor Neon Skyscraper!`,
      });
      return;
    }

    let nx = top.x;
    let nw = mover.w;

    if (absDiff <= 6.5) {
      perfectStreak++;
      perfEl.textContent = perfectStreak;
      if (perfectStreak % 3 === 0) {
        nw = Math.min(220, nw + 16);
        nx = Math.max(10, Math.min(W - nw - 10, nx - 8));
      }
      const pts = 250 + perfectStreak * 80;
      ctx.addScore(pts, sx, sy, perfectStreak >= 3 ? `🌈 PERFECT x${perfectStreak}! +${pts}` : `✨ PERFECT! +${pts}`);
      ctx.juice.burst(sx, sy, { count: 24, color: "#fee440" });
      if (perfectStreak === 5) ctx.juice.setFever(true);
      if (perfectStreak % 4 === 0) ctx.sendAttack(1, "Speed Boost");
    } else {
      perfectStreak = 0;
      perfEl.textContent = "0";
      ctx.juice.setFever(false);
      const overlapStart = Math.max(top.x, mover.x);
      const overlapEnd = Math.min(top.x + top.w, mover.x + mover.w);
      nw = overlapEnd - overlapStart;
      nx = overlapStart;

      const cutX = diff > 0 ? overlapEnd : mover.x;
      const cutW = mover.w - nw;
      debris.push({ x: cutX, y: getScreenY(stack.length), w: cutW, vy: 1, color: colorFor(level) });

      ctx.addScore(100, sx, sy, "+100");
      ctx.juice.playPop(Math.min(12, level % 12));
    }

    stack.push({ x: nx, w: nw, color: colorFor(level) });
    level++;
    floorEl.textContent = `${level}F`;

    mover = {
      x: level % 2 === 0 ? 0 : W - nw,
      w: nw,
      vx: Math.min(8.5, 3.3 + level * 0.16),
      dir: level % 2 === 0 ? 1 : -1,
    };
  }

  ctx.onAttack(() => {
    mover.vx = Math.min(10, mover.vx + 1.4);
  });

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    placeBlock();
  });

  ctx.onKeyDown((e) => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      placeBlock();
    }
  });

  function getScreenY(idx) {
    const camOffset = Math.max(0, (stack.length - 10) * BLOCK_H);
    return H - 40 - idx * BLOCK_H + camOffset;
  }

  function updateAndDraw() {
    const spd = ctx.getSpeed();
    mover.x += mover.vx * mover.dir * spd;
    if (mover.x <= 0) { mover.x = 0; mover.dir = 1; }
    if (mover.x + mover.w >= W) { mover.x = W - mover.w; mover.dir = -1; }

    g.fillStyle = "#070a19";
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < stack.length; i++) {
      const y = getScreenY(i);
      if (y > H + 30) continue;
      const b = stack[i];
      g.fillStyle = b.color;
      g.shadowColor = b.color;
      g.shadowBlur = 10;
      g.fillRect(b.x, y, b.w, BLOCK_H - 2);
    }

    const my = getScreenY(stack.length);
    const mc = colorFor(level);
    g.fillStyle = mc;
    g.shadowColor = mc;
    g.shadowBlur = 14;
    g.fillRect(mover.x, my, mover.w, BLOCK_H - 2);
    g.shadowBlur = 0;

    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.vy += 0.45 * spd;
      d.y += d.vy * spd;
      if (d.y > H + 40) {
        debris.splice(i, 1);
        continue;
      }
      g.fillStyle = d.color;
      g.globalAlpha = 0.65;
      g.fillRect(d.x, d.y, d.w, BLOCK_H - 2);
      g.globalAlpha = 1;
    }
  }

  let raf;
  function loop() {
    if (!running) return;
    updateAndDraw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Click or press Spacebar to align blocks! Chain 3 PERFECT drops to widen your tower!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
