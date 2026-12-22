// GAME 14: DODGE ARENA (Smooth Slower Bullet-Hell Survival + Graze Bonus Dopamine!)

const W = 440;
const H = 480;

export default function mount(root, ctx) {
  let player = { x: W / 2, y: H / 2, r: 7, invuln: 60 };
  let targetPos = { x: W / 2, y: H / 2 };
  let bullets = [];
  let lives = 3;
  let grazes = 0;
  let ticks = 0;
  let running = true;
  let keys = {};

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>❤️ SHIELDS: <strong id="dg-lives" style="color:var(--pink)">3</strong></span>
        <span>· ⚡ GRAZE: <strong id="dg-graze" style="color:var(--yellow);font-family:var(--font-display)">0</strong></span>
      </div>
      <canvas id="dg-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#dg-canvas");
  const g = canvas.getContext("2d");
  const livesEl = root.querySelector("#dg-lives");
  const grazeEl = root.querySelector("#dg-graze");

  let usePointer = false;
  canvas.addEventListener("pointermove", (e) => {
    usePointer = true;
    const rect = canvas.getBoundingClientRect();
    targetPos.x = ((e.clientX - rect.left) / rect.width) * W;
    targetPos.y = ((e.clientY - rect.top) / rect.height) * H;
  });

  ctx.onKeyDown((e) => { keys[e.code] = true; usePointer = false; });
  ctx.onKeyUp((e) => { keys[e.code] = false; });

  function spawnPattern() {
    // Much gentler progression and slower bullet speeds!
    const difficulty = 1 + Math.min(1.4, ticks / 2400);
    const kind = ctx.rng.int(0, 2);
    if (kind === 0) {
      const side = ctx.rng.int(0, 3);
      const sx = side === 0 ? 0 : side === 1 ? W : ctx.rng.next() * W;
      const sy = side === 2 ? 0 : side === 3 ? H : ctx.rng.next() * H;
      const count = 6 + Math.floor(difficulty * 2);
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + ticks * 0.04;
        const spd = 1.15 * Math.sqrt(difficulty);
        bullets.push({ x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 5, color: "#ff2a85", grazed: false });
      }
    } else if (kind === 1) {
      const sx = ctx.rng.next() * W;
      const sy = ctx.rng.next() < 0.5 ? 0 : H;
      const base = Math.atan2(player.y - sy, player.x - sx);
      for (let k = -1; k <= 1; k++) {
        const a = base + k * 0.24;
        const spd = 1.55 * Math.sqrt(difficulty);
        bullets.push({ x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 5.5, color: "#fee440", grazed: false });
      }
    } else {
      for (let c = 0; c < 5; c++) {
        bullets.push({
          x: 42 + c * 88 + (ctx.rng.next() - 0.5) * 30,
          y: 0,
          vx: 0,
          vy: 1.4 * Math.sqrt(difficulty),
          r: 6,
          color: "#9b5de5",
          grazed: false,
        });
      }
    }
  }

  ctx.onAttack(() => {
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 8;
      bullets.push({ x: W / 2, y: 10, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8, r: 6, color: "#ff6b35", grazed: false });
    }
  });

  function update() {
    const spdMult = ctx.getSpeed();
    ticks++;
    if (player.invuln > 0) player.invuln--;

    if (usePointer) {
      player.x += (targetPos.x - player.x) * 0.26;
      player.y += (targetPos.y - player.y) * 0.26;
    } else {
      const spd = 3.8;
      if (keys.ArrowLeft || keys.KeyA) player.x -= spd;
      if (keys.ArrowRight || keys.KeyD) player.x += spd;
      if (keys.ArrowUp || keys.KeyW) player.y -= spd;
      if (keys.ArrowDown || keys.KeyS) player.y += spd;
    }
    player.x = Math.max(12, Math.min(W - 12, player.x));
    player.y = Math.max(12, Math.min(H - 12, player.y));

    if (ticks % 68 === 0) spawnPattern();
    if (ticks % 6 === 0) ctx.setScore(ctx.getScore() + 10);

    const rect = canvas.getBoundingClientRect();

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * spdMult;
      b.y += b.vy * spdMult;
      if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
        bullets.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(b.x - player.x, b.y - player.y);

      if (dist < player.r + b.r - 2.5 && player.invuln <= 0) {
        bullets.splice(i, 1);
        lives--;
        livesEl.textContent = lives;
        player.invuln = 95;
        ctx.juice.playExplosion();
        ctx.juice.shake("heavy");
        if (lives <= 0) {
          running = false;
          ctx.finish({
            score: ctx.getScore(),
            win: ctx.isOnline ? false : null,
            message: `Survived ${(ticks / 60).toFixed(1)}s with ${grazes} Grazes!`,
          });
          return;
        }
        continue;
      }

      if (!b.grazed && dist < player.r + b.r + 20) {
        b.grazed = true;
        grazes++;
        grazeEl.textContent = grazes;
        const sx = rect.left + (player.x / W) * rect.width;
        const sy = rect.top + (player.y / H) * rect.height;
        ctx.addScore(120, sx, sy, "⚡GRAZE +120");
        ctx.juice.burst(sx, sy, { count: 6, color: "#00f5d4", ring: false });
        if (grazes % 12 === 0) ctx.sendAttack(1, "Bullet Wave");
      }
    }
  }

  function draw() {
    g.fillStyle = "rgba(7,10,25,0.45)";
    g.fillRect(0, 0, W, H);

    g.strokeStyle = "rgba(0,245,212,0.28)";
    g.beginPath();
    g.arc(player.x, player.y, player.r + 20, 0, Math.PI * 2);
    g.stroke();

    if (player.invuln % 6 < 4) {
      g.fillStyle = "#00f5d4";
      g.shadowColor = "#00f5d4";
      g.shadowBlur = 14;
      g.beginPath();
      g.arc(player.x, player.y, player.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(player.x, player.y, 3, 0, Math.PI * 2);
      g.fill();
    }

    for (const b of bullets) {
      g.fillStyle = b.color;
      g.shadowColor = b.color;
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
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

  ctx.setStatus("Weave through bullets! Skim them with your cyan ring for GRAZE bonuses!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
