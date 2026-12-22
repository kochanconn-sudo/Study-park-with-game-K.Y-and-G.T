// GAME 12: SNAKE ARENA (Neon Snake Royale with Boost, Adjustable CPU Bots & Speed Scaling!)

const COLS = 32;
const ROWS = 26;
const CELL = 16;

export default function mount(root, ctx) {
  let snakes = [];
  let foods = [];
  let timeLeft = 90;
  let boost = false;
  let accum = 0;
  let lastFrame = performance.now();
  let running = true;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>LENGTH: <strong id="sn-len" style="color:var(--cyan);font-family:var(--font-display)">5</strong></span>
        <span>· TAKEDOWNS: <strong id="sn-kills" style="color:var(--yellow)">0</strong></span>
        <button class="btn btn-neon-pink btn-sm" id="sn-boost-btn">🚀 Hold Boost</button>
      </div>
      <canvas id="sn-canvas" class="g-canvas" width="${COLS * CELL}" height="${ROWS * CELL}"></canvas>
      <div class="dpad-mobile">
        <div></div><button class="btn btn-outline" data-d="0,-1">▲</button><div></div>
        <button class="btn btn-outline" data-d="-1,0">◀</button>
        <button class="btn btn-outline" data-d="0,1">▼</button>
        <button class="btn btn-outline" data-d="1,0">▶</button>
      </div>
    </div>
  `;

  const canvas = root.querySelector("#sn-canvas");
  const g = canvas.getContext("2d");
  const lenEl = root.querySelector("#sn-len");
  const killsEl = root.querySelector("#sn-kills");
  let kills = 0;

  function makeSnake(isMe, name, color, sx, sy, dx, dy) {
    const body = [];
    for (let i = 0; i < 5; i++) body.push({ x: sx - dx * i, y: sy - dy * i });
    return { isMe, name, color, body, dx, dy, nextDx: dx, nextDy: dy, grow: 0, alive: true };
  }

  function spawnPlayer() {
    return makeSnake(true, ctx.playerName, "#00f5d4", 8, 13, 1, 0);
  }

  function spawnBot(idx) {
    const colors = ["#ff2a85", "#9b5de5", "#ff6b35", "#00bbf9"];
    const x = 5 + ((idx * 7) % (COLS - 10));
    const y = 4 + ((idx * 6) % (ROWS - 8));
    return makeSnake(false, `BOT-${idx + 1}`, colors[idx % colors.length], x, y, 0, 1);
  }

  function addFood(count = 1, big = false, fx = null, fy = null) {
    for (let i = 0; i < count; i++) {
      foods.push({
        x: fx ?? Math.floor(Math.random() * COLS),
        y: fy ?? Math.floor(Math.random() * ROWS),
        val: big ? 3 : 1,
        color: big ? "#fee440" : "#72efdd",
      });
    }
  }

  let me = spawnPlayer();
  snakes = [me, spawnBot(0), spawnBot(1), spawnBot(2), spawnBot(3)];
  addFood(22);

  function setDir(nx, ny) {
    if (nx === -me.dx && ny === -me.dy) return;
    me.nextDx = nx;
    me.nextDy = ny;
  }

  ctx.onKeyDown((e) => {
    if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); setDir(0, -1); }
    else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); setDir(0, 1); }
    else if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); setDir(-1, 0); }
    else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); setDir(1, 0); }
    else if (e.code === "Space") { e.preventDefault(); boost = true; }
  });
  ctx.onKeyUp((e) => {
    if (e.code === "Space") boost = false;
  });

  const boostBtn = root.querySelector("#sn-boost-btn");
  boostBtn.addEventListener("pointerdown", () => (boost = true));
  boostBtn.addEventListener("pointerup", () => (boost = false));

  root.querySelectorAll("[data-d]").forEach((b) => {
    b.addEventListener("click", () => {
      const [dx, dy] = b.dataset.d.split(",").map(Number);
      setDir(dx, dy);
    });
  });

  let sx = 0, sy = 0;
  canvas.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; });
  canvas.addEventListener("pointerup", (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
  });

  ctx.onAttack(() => {
    snakes.push(spawnBot(Math.floor(Math.random() * 4)));
  });

  function updateBotAI(s) {
    const lvl = ctx.getCpuLevel();
    const smartRate = lvl === "easy" ? 0.35 : lvl === "normal" ? 0.72 : lvl === "hard" ? 0.92 : 1.0;

    const head = s.body[0];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(
      ([dx, dy]) => !(dx === -s.dx && dy === -s.dy)
    );
    const safeDirs = dirs.filter(([dx, dy]) => {
      const nx = (head.x + dx + COLS) % COLS;
      const ny = (head.y + dy + ROWS) % ROWS;
      return !snakes.some((other) =>
        other.alive && other.body.some((seg) => seg.x === nx && seg.y === ny)
      );
    });
    const pool = safeDirs.length && Math.random() < smartRate ? safeDirs : dirs;
    if (!pool.length) return;

    let best = pool[0];
    if (foods.length && Math.random() < smartRate) {
      // Find closest food
      let bestDist = 9999;
      for (const f of foods.slice(0, 6)) {
        for (const [dx, dy] of pool) {
          const d = Math.abs(head.x + dx - f.x) + Math.abs(head.y + dy - f.y);
          if (d < bestDist) {
            bestDist = d;
            best = [dx, dy];
          }
        }
      }
    } else {
      best = pool[Math.floor(Math.random() * pool.length)];
    }
    s.nextDx = best[0];
    s.nextDy = best[1];
  }

  function stepSnake(s) {
    if (!s.alive) return;
    if (!s.isMe) updateBotAI(s);
    s.dx = s.nextDx;
    s.dy = s.nextDy;

    const nx = (s.body[0].x + s.dx + COLS) % COLS;
    const ny = (s.body[0].y + s.dy + ROWS) % ROWS;

    let hitOwner = null;
    for (const other of snakes) {
      if (!other.alive) continue;
      const startIdx = other === s ? 1 : 0;
      for (let i = startIdx; i < other.body.length; i++) {
        if (other.body[i].x === nx && other.body[i].y === ny) {
          hitOwner = other;
          break;
        }
      }
      if (hitOwner) break;
    }

    const rect = canvas.getBoundingClientRect();

    if (hitOwner) {
      s.alive = false;
      s.body.forEach((seg, idx) => {
        if (idx % 2 === 0) addFood(1, true, seg.x, seg.y);
      });
      if (hitOwner === me && s !== me) {
        kills++;
        killsEl.textContent = kills;
        const px = rect.left + (nx / COLS) * rect.width;
        const py = rect.top + (ny / ROWS) * rect.height;
        ctx.addScore(600, px, py, "💥 SNAKE TAKEDOWN! +600");
        ctx.juice.burst(px, py, { count: 28, color: "#fee440" });
        ctx.sendAttack(1, "Hunter Snake");
      }
      if (s === me) {
        ctx.juice.playExplosion();
        ctx.juice.shake("heavy");
        ctx.setStatus("💥 Crashed! Respawning in 1.4s...");
        setTimeout(() => {
          if (!running) return;
          me = spawnPlayer();
          snakes[0] = me;
          lenEl.textContent = me.body.length;
        }, 1400);
      } else {
        setTimeout(() => {
          if (!running) return;
          const idx = snakes.indexOf(s);
          if (idx > 0) snakes[idx] = spawnBot(idx);
        }, 2000);
      }
      return;
    }

    s.body.unshift({ x: nx, y: ny });

    for (let i = foods.length - 1; i >= 0; i--) {
      if (foods[i].x === nx && foods[i].y === ny) {
        const fd = foods.splice(i, 1)[0];
        s.grow += fd.val;
        if (s.isMe) {
          const pts = fd.val * 50;
          ctx.setScore(ctx.getScore() + pts);
          ctx.juice.playPop(Math.min(12, Math.floor(s.body.length / 3)));
          lenEl.textContent = s.body.length + s.grow;
        }
        if (foods.length < 18) addFood(2);
      }
    }

    if (s.grow > 0) s.grow--;
    else s.body.pop();
  }

  function draw() {
    g.fillStyle = "#070a19";
    g.fillRect(0, 0, canvas.width, canvas.height);

    g.strokeStyle = "rgba(255,255,255,0.03)";
    for (let c = 0; c < COLS; c++) g.strokeRect(c * CELL, 0, 1, canvas.height);
    for (let r = 0; r < ROWS; r++) g.strokeRect(0, r * CELL, canvas.width, 1);

    for (const f of foods) {
      g.beginPath();
      g.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, f.val > 1 ? 6 : 4, 0, Math.PI * 2);
      g.fillStyle = f.color;
      g.shadowColor = f.color;
      g.shadowBlur = 10;
      g.fill();
    }

    for (const s of snakes) {
      if (!s.alive) continue;
      g.fillStyle = s.color;
      g.shadowColor = s.color;
      g.shadowBlur = s.isMe ? 12 : 6;
      s.body.forEach((seg, idx) => {
        const pad = idx === 0 ? 1 : 2;
        g.fillRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
      });
    }
    g.shadowBlur = 0;
  }

  let stepParity = 0;
  let raf;
  function loop(now) {
    if (!running) return;
    const dt = now - lastFrame;
    lastFrame = now;
    accum += dt * ctx.getSpeed();
    const tickMs = 58;
    while (accum >= tickMs) {
      accum -= tickMs;
      stepParity++;
      if (stepParity % 2 === 0) {
        for (const s of snakes) stepSnake(s);
      } else if (boost && me.alive) {
        stepSnake(me);
      }
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0 && running) {
      running = false;
      ctx.finish({
        score: ctx.getScore(),
        message: `90s Royale Complete! Takedowns: ${kills} · Final Length: ${me.body.length}`,
      });
    }
  }, 1000);

  ctx.setStatus("Cut off rival snakes to burst them into golden orbs! Hold Spacebar to Boost!");
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
