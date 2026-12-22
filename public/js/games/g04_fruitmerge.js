// GAME 04: FRUIT MERGE (Suika-style 2D Physics Evolution Merge Puzzle)

const W = 360;
const H = 480;
const DANGER_Y = 82;

const FRUITS = [
  { r: 15, emoji: "🍒", color: "#ff2a85", pts: 10 },
  { r: 21, emoji: "🍓", color: "#ff5c8a", pts: 25 },
  { r: 28, emoji: "🍇", color: "#9b5de5", pts: 55 },
  { r: 35, emoji: "🍊", color: "#ff6b35", pts: 100 },
  { r: 43, emoji: "🍎", color: "#ff1e56", pts: 180 },
  { r: 52, emoji: "🍐", color: "#72efdd", pts: 300 },
  { r: 61, emoji: "🍑", color: "#f15bb5", pts: 500 },
  { r: 72, emoji: "🍍", color: "#fee440", pts: 850 },
  { r: 84, emoji: "🍈", color: "#38b000", pts: 1400 },
  { r: 98, emoji: "🍉", color: "#00f5d4", pts: 2500 },
];

export default function mount(root, ctx) {
  let balls = [];
  let cursorX = W / 2;
  let curTier = 0;
  let nextTier = 1;
  let cooldown = 0;
  let overTimer = 0;
  let running = true;
  let timeLeft = ctx.isOnline ? 180 : null;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>NEXT: <strong id="fm-next" style="font-size:1.3rem;">🍓</strong></span>
        <span style="font-size:0.8rem;color:var(--text-dim);">🍒→🍓→🍇→🍊→🍎→🍐→🍑→🍍→🍈→🍉</span>
      </div>
      <canvas id="fm-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#fm-canvas");
  const g = canvas.getContext("2d");
  const nextEl = root.querySelector("#fm-next");

  function rollTier() {
    return Math.floor(ctx.rng.next() * 4);
  }
  curTier = rollTier();
  nextTier = rollTier();
  nextEl.textContent = FRUITS[nextTier].emoji;

  function dropBall() {
    if (!running || cooldown > 0) return;
    const f = FRUITS[curTier];
    const x = Math.max(f.r + 4, Math.min(W - f.r - 4, cursorX));
    balls.push({
      id: Math.random(),
      x,
      y: 44,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 1.5,
      tier: curTier,
      r: f.r,
      age: 0,
    });
    curTier = nextTier;
    nextTier = rollTier();
    nextEl.textContent = FRUITS[nextTier].emoji;
    cooldown = Math.round(22 / ctx.getSpeed());
    ctx.juice.playClick();
  }

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    cursorX = ((e.clientX - rect.left) / rect.width) * W;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    cursorX = ((e.clientX - rect.left) / rect.width) * W;
    dropBall();
  });

  ctx.onAttack(() => {
    balls.push({
      id: Math.random(),
      x: 40 + Math.random() * (W - 80),
      y: 35,
      vx: 0,
      vy: 2.5,
      tier: 0,
      r: FRUITS[0].r,
      age: 0,
    });
  });

  function stepPhysics() {
    const spd = ctx.getSpeed();
    if (cooldown > 0) cooldown--;

    for (const b of balls) {
      b.age++;
      b.vy += 0.34 * spd;
      b.x += b.vx * spd;
      b.y += b.vy * spd;
      b.vx *= 0.992;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.45; }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.45; }
      if (b.y + b.r > H) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.22; b.vx *= 0.92; }
    }

    const toRemove = new Set();
    const toAdd = [];

    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (toRemove.has(a)) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (toRemove.has(b)) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = a.r + b.r;
          if (dist < minDist) {
            if (iter === 0 && a.tier === b.tier && a.tier < FRUITS.length - 1) {
              toRemove.add(a);
              toRemove.add(b);
              const nt = a.tier + 1;
              const nf = FRUITS[nt];
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              toAdd.push({
                id: Math.random(),
                x: Math.max(nf.r, Math.min(W - nf.r, mx)),
                y: Math.min(H - nf.r, my),
                vx: (a.vx + b.vx) * 0.3,
                vy: -1.6,
                tier: nt,
                r: nf.r,
                age: 30,
              });

              const rect = canvas.getBoundingClientRect();
              const sx = rect.left + (mx / W) * rect.width;
              const sy = rect.top + (my / H) * rect.height;
              ctx.addScore(nf.pts, sx, sy, `${nf.emoji} +${nf.pts}`);
              ctx.juice.burst(sx, sy, { count: 14 + nt * 3, color: nf.color });
              if (nt >= 6) {
                ctx.juice.shake("light");
                ctx.sendAttack(1, "Cherry Drop");
              }
              break;
            } else {
              const overlap = (minDist - dist) * 0.52;
              const nx = dx / dist;
              const ny = dy / dist;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const imp = -1.25 * velAlongNormal * 0.5;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
              }
            }
          }
        }
      }
    }

    if (toRemove.size > 0) {
      balls = balls.filter((b) => !toRemove.has(b)).concat(toAdd);
    }

    const danger = balls.some((b) => b.age > 75 && b.y - b.r < DANGER_Y);
    if (danger) {
      overTimer++;
      if (overTimer > 95) {
        running = false;
        ctx.finish({
          score: ctx.getScore(),
          message: "Container overflowed! Great merging!",
        });
      }
    } else {
      overTimer = 0;
    }
  }

  function draw() {
    g.fillStyle = "#080b1c";
    g.fillRect(0, 0, W, H);

    g.strokeStyle = overTimer > 0 ? "#ff2a85" : "rgba(255,42,133,0.35)";
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(0, DANGER_Y);
    g.lineTo(W, DANGER_Y);
    g.stroke();
    g.setLineDash([]);

    if (cooldown === 0) {
      const pf = FRUITS[curTier];
      const px = Math.max(pf.r + 4, Math.min(W - pf.r - 4, cursorX));
      g.strokeStyle = "rgba(255,255,255,0.12)";
      g.beginPath();
      g.moveTo(px, 44);
      g.lineTo(px, H);
      g.stroke();
      drawFruit(px, 40, curTier, 0.85);
    }

    for (const b of balls) drawFruit(b.x, b.y, b.tier, 1);
  }

  function drawFruit(x, y, tier, alpha) {
    const f = FRUITS[tier];
    g.save();
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(x, y, f.r, 0, Math.PI * 2);
    g.fillStyle = f.color + "33";
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = f.color;
    g.shadowColor = f.color;
    g.shadowBlur = 10;
    g.stroke();
    g.shadowBlur = 0;
    g.font = `${Math.max(14, Math.round(f.r * 1.1))}px serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(f.emoji, x, y + 2);
    g.restore();
  }

  if (timeLeft !== null) {
    ctx.setTimer(timeLeft);
    ctx.onInterval(() => {
      timeLeft--;
      ctx.setTimer(timeLeft);
      if (timeLeft <= 0 && running) {
        running = false;
        ctx.finish({ score: ctx.getScore(), message: "3-minute Fruit Merge battle complete!" });
      }
    }, 1000);
  }

  let raf;
  function loop() {
    if (!running) return;
    stepPhysics();
    draw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Aim & click to drop fruits! Collide matching fruits to evolve into a Watermelon 🍉!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
