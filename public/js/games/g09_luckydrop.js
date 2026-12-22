// GAME 09: LUCKY DROP (Rapid-Recharge Plinko + Instant Free Reload + x2/x3 Clone Gates!)

const W = 440;
const H = 500;
const MAX_AMMO = 60;
const POCKETS = [
  { mult: 10, color: "#ff2a85", label: "x10" },
  { mult: 2, color: "#00bbf9", label: "x2" },
  { mult: 1, color: "#3b426b", label: "x1" },
  { mult: 50, color: "#fee440", label: "★x50" },
  { mult: 1, color: "#3b426b", label: "x1" },
  { mult: 2, color: "#00bbf9", label: "x2" },
  { mult: 10, color: "#ff2a85", label: "x10" },
];

export default function mount(root, ctx) {
  let balls = [];
  let pegs = [];
  let gates = [
    { x: 110, y: 205, w: 72, vx: 1.7, mult: 2, color: "#00f5d4" },
    { x: 250, y: 345, w: 68, vx: -2.0, mult: 3, color: "#ff2a85" },
  ];
  let ammo = 35;
  let timeLeft = 75;
  let running = true;
  let pointerHeld = false;
  let dropX = W / 2;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>BALLS: <strong id="ld-ammo" style="color:var(--yellow);font-family:var(--font-display)">35</strong>/${MAX_AMMO}</span>
        <button class="btn btn-neon-cyan btn-sm" id="ld-reload">⚡ +25 FREE RELOAD</button>
        <button class="btn btn-neon-pink btn-sm" id="ld-burst">💎 10-BALL SHOWER!</button>
      </div>
      <canvas id="ld-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#ld-canvas");
  const g = canvas.getContext("2d");
  const ammoEl = root.querySelector("#ld-ammo");

  for (let row = 0; row < 8; row++) {
    if (row === 3 || row === 6) continue;
    const cols = row % 2 === 0 ? 8 : 7;
    const spacing = 48;
    const startX = (W - (cols - 1) * spacing) / 2;
    for (let c = 0; c < cols; c++) {
      pegs.push({ x: startX + c * spacing, y: 88 + row * 44, r: 5.5, glow: 0 });
    }
  }

  function addAmmo(n) {
    ammo = Math.min(MAX_AMMO, ammo + n);
    ammoEl.textContent = ammo;
  }

  function spawnAt(x) {
    if (!running) return;
    if (ammo <= 0) {
      // Auto emergency refill so you NEVER feel stuck!
      addAmmo(10);
    }
    ammo--;
    ammoEl.textContent = ammo;
    balls.push({
      x: Math.max(26, Math.min(W - 26, x + (Math.random() - 0.5) * 14)),
      y: 26,
      vx: (Math.random() - 0.5) * 1.6,
      vy: 1.2,
      r: 6.8,
      passedGates: new Set(),
      color: "#00f5d4",
    });
    ctx.juice.playClick();
  }

  canvas.addEventListener("pointerdown", (e) => {
    pointerHeld = true;
    const rect = canvas.getBoundingClientRect();
    dropX = ((e.clientX - rect.left) / rect.width) * W;
    spawnAt(dropX);
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    dropX = ((e.clientX - rect.left) / rect.width) * W;
  });

  window.addEventListener("pointerup", () => { pointerHeld = false; });

  root.querySelector("#ld-reload").addEventListener("click", (ev) => {
    addAmmo(25);
    ctx.juice.playCoin();
    ctx.juice.floatText(ev.clientX, ev.clientY, "+25 BALLS!", { color: "#00f5d4", size: 20 });
  });

  root.querySelector("#ld-burst").addEventListener("click", () => {
    addAmmo(10);
    for (let i = 0; i < 10; i++) {
      setTimeout(() => spawnAt(55 + i * 36), i * 35);
    }
  });

  ctx.onKeyDown((e) => {
    if (e.code === "Space") {
      e.preventDefault();
      spawnAt(W / 2 + (Math.random() - 0.5) * 160);
    }
  });

  // Super fast automatic ball replenishment + hold-to-rapid-fire!
  ctx.onInterval(() => {
    addAmmo(3);
    if (pointerHeld) spawnAt(dropX);
  }, 220);

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0 && running) {
      running = false;
      ctx.finish({ score: ctx.getScore(), message: "75-second Jackpot Drop complete!" });
    }
  }, 1000);

  function update() {
    const spd = ctx.getSpeed();
    for (const gt of gates) {
      gt.x += gt.vx * spd;
      if (gt.x < 20 || gt.x + gt.w > W - 20) gt.vx = -gt.vx;
    }

    const rect = canvas.getBoundingClientRect();
    const clones = [];

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += 0.23 * spd;
      b.x += b.vx * spd;
      b.y += b.vy * spd;

      if (b.x - b.r < 8) { b.x = 8 + b.r; b.vx = Math.abs(b.vx) * 0.7; }
      if (b.x + b.r > W - 8) { b.x = W - 8 - b.r; b.vx = -Math.abs(b.vx) * 0.7; }

      for (const p of pegs) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.r + p.r) {
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          b.x = p.x + nx * (b.r + p.r + 0.5);
          b.y = p.y + ny * (b.r + p.r + 0.5);
          const dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 0.68 + (Math.random() - 0.5) * 0.9;
          b.vy = Math.max(-3.5, (b.vy - 2 * dot * ny) * 0.65);
          p.glow = 1;
          ctx.juice.playPop(Math.floor((p.y / H) * 8));
        }
      }

      gates.forEach((gt, gi) => {
        if (
          !b.passedGates.has(gi) &&
          b.y >= gt.y - 9 &&
          b.y <= gt.y + 11 &&
          b.x >= gt.x &&
          b.x <= gt.x + gt.w &&
          balls.length + clones.length < 130
        ) {
          b.passedGates.add(gi);
          for (let k = 1; k < gt.mult; k++) {
            clones.push({
              x: b.x + (k % 2 === 0 ? 8 : -8),
              y: b.y + 4,
              vx: b.vx + (Math.random() - 0.5) * 3,
              vy: b.vy,
              r: 6.8,
              passedGates: new Set(b.passedGates),
              color: gt.color,
            });
          }
          ctx.juice.playCoin();
        }
      });

      if (b.y >= H - 36) {
        const idx = Math.min(POCKETS.length - 1, Math.max(0, Math.floor((b.x / W) * POCKETS.length)));
        const pk = POCKETS[idx];
        const pts = pk.mult * 100;
        const sx = rect.left + (b.x / W) * rect.width;
        const sy = rect.top + rect.height - 25;
        // Refund balls on every pocket hit!
        addAmmo(pk.mult >= 10 ? 5 : 1);
        ctx.addScore(pts, sx, sy, pk.mult >= 10 ? `💎 JACKPOT ${pk.label}! +${pts}` : `+${pts}`);
        if (pk.mult >= 10) {
          ctx.juice.burst(sx, sy, { count: pk.mult === 50 ? 45 : 22, color: pk.color });
          if (pk.mult === 50) {
            ctx.juice.playJackpot();
            ctx.juice.shake("heavy");
            ctx.sendAttack(2, "Jackpot Shockwave");
          }
        }
        balls.splice(i, 1);
      }
    }

    if (clones.length) balls.push(...clones);
    for (const p of pegs) if (p.glow > 0) p.glow = Math.max(0, p.glow - 0.08);
  }

  function draw() {
    g.fillStyle = "#070a19";
    g.fillRect(0, 0, W, H);

    g.fillStyle = "rgba(0,245,212,0.09)";
    g.fillRect(0, 0, W, 44);
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.font = "bold 12px sans-serif";
    g.textAlign = "center";
    g.fillText("▼ CLICK / HOLD HERE OR PRESS SPACE TO RAPID-DROP BALLS ▼", W / 2, 26);

    for (const gt of gates) {
      g.fillStyle = gt.color + "33";
      g.strokeStyle = gt.color;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(gt.x, gt.y - 9, gt.w, 18, 9);
      g.fill();
      g.stroke();
      g.fillStyle = "#fff";
      g.font = "bold 12px Orbitron, sans-serif";
      g.fillText(`CLONE x${gt.mult}`, gt.x + gt.w / 2, gt.y + 4);
    }

    for (const p of pegs) {
      g.beginPath();
      g.arc(p.x, p.y, p.r + p.glow * 2, 0, Math.PI * 2);
      g.fillStyle = p.glow > 0 ? "#fee440" : "#8d99ae";
      g.fill();
    }

    const pw = W / POCKETS.length;
    POCKETS.forEach((pk, i) => {
      g.fillStyle = pk.color + "44";
      g.strokeStyle = pk.color;
      g.fillRect(i * pw + 2, H - 36, pw - 4, 34);
      g.strokeRect(i * pw + 2, H - 36, pw - 4, 34);
      g.fillStyle = "#fff";
      g.font = "bold 13px Orbitron, sans-serif";
      g.fillText(pk.label, i * pw + pw / 2, H - 15);
    });

    for (const b of balls) {
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      g.fillStyle = b.color;
      g.shadowColor = b.color;
      g.shadowBlur = 10;
      g.fill();
    }
    g.shadowBlur = 0;
  }

  let raf;
  function loop() {
    if (!running) return;
    update();
    draw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Hold click or mash Spacebar for non-stop ball rain! Aim for CLONE gates & ★x50!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
