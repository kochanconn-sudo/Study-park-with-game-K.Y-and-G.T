// GAME 07: HYPER BREAKOUT (Smooth Slower Ball Physics + Multi-Split & Plasma Pierce!)

const W = 480;
const H = 500;
const COLORS = ["#ff2a85", "#ff6b35", "#fee440", "#00f5d4", "#00bbf9", "#9b5de5"];

export default function mount(root, ctx) {
  let paddle = { x: W / 2 - 58, w: 116, y: H - 28, h: 12 };
  let balls = [];
  let bricks = [];
  let capsules = [];
  let wave = 1;
  let plasmaTimer = 0;
  let lives = 3;
  let running = true;
  let keys = { left: false, right: false };

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span>WAVE: <strong id="hb-wave" style="color:var(--cyan)">1</strong></span>
        <span>· BALLS: <strong id="hb-balls" style="color:var(--yellow)">1</strong></span>
        <span>· ❤️ <strong id="hb-lives" style="color:var(--pink)">3</strong></span>
      </div>
      <canvas id="hb-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#hb-canvas");
  const g = canvas.getContext("2d");
  const waveEl = root.querySelector("#hb-wave");
  const ballsEl = root.querySelector("#hb-balls");
  const livesEl = root.querySelector("#hb-lives");

  function spawnBall(x, y, vx, vy) {
    if (balls.length >= 85) return;
    balls.push({ x, y, vx, vy, r: 5.8 });
  }

  function buildWave() {
    bricks = [];
    const rows = Math.min(8, 5 + wave);
    const cols = 10;
    const bw = (W - 36) / cols;
    const bh = 18;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: 18 + c * bw + 2,
          y: 44 + r * (bh + 4),
          w: bw - 4,
          h: bh,
          color: COLORS[r % COLORS.length],
          hp: r === 0 && wave > 1 ? 2 : 1,
        });
      }
    }
    if (balls.length === 0) {
      // Much gentler, controllable launch speed!
      spawnBall(paddle.x + paddle.w / 2, paddle.y - 14, 1.8, -2.85);
    }
    waveEl.textContent = wave;
  }

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    paddle.x = Math.max(4, Math.min(W - paddle.w - 4, mx - paddle.w / 2));
  });

  ctx.onKeyDown((e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
  });
  ctx.onKeyUp((e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });

  ctx.onAttack(() => {
    const cols = 8;
    const bw = (W - 36) / cols;
    for (let c = 0; c < cols; c++) {
      bricks.push({ x: 18 + c * bw + 2, y: 205, w: bw - 4, h: 16, color: "#72efdd", hp: 1 });
    }
  });

  function update() {
    const spdMult = ctx.getSpeed();
    if (keys.left) paddle.x = Math.max(4, paddle.x - 6.5);
    if (keys.right) paddle.x = Math.min(W - paddle.w - 4, paddle.x + 6.5);
    if (plasmaTimer > 0) plasmaTimer--;

    const rect = canvas.getBoundingClientRect();

    for (let i = capsules.length - 1; i >= 0; i--) {
      const cap = capsules[i];
      cap.y += 2.3 * spdMult;
      if (
        cap.y + 10 >= paddle.y &&
        cap.y - 10 <= paddle.y + paddle.h &&
        cap.x >= paddle.x &&
        cap.x <= paddle.x + paddle.w
      ) {
        capsules.splice(i, 1);
        ctx.juice.playCoin();
        if (cap.kind === "multi") {
          const snapshot = [...balls];
          for (const b of snapshot) {
            spawnBall(b.x, b.y, -b.vx * 0.95 + (Math.random() - 0.5) * 0.6, b.vy);
            spawnBall(b.x, b.y, b.vx * 0.8 + (Math.random() - 0.5) * 1.2, -Math.abs(b.vy));
          }
          ctx.juice.floatText(rect.left + (cap.x / W) * rect.width, rect.top + paddle.y, "☄️ MULTI-BALL x3!!", {
            color: "#fee440",
            size: 23,
          });
        } else if (cap.kind === "plasma") {
          plasmaTimer = 380;
          ctx.juice.setFever(true);
          setTimeout(() => ctx.juice.setFever(false), 6000);
          ctx.juice.floatText(rect.left + (cap.x / W) * rect.width, rect.top + paddle.y, "⚡ PLASMA PIERCE!!", {
            color: "#00f5d4",
            size: 23,
          });
        } else if (cap.kind === "wide") {
          paddle.w = Math.min(185, paddle.w + 28);
        }
      } else if (cap.y > H + 20) {
        capsules.splice(i, 1);
      }
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.x += b.vx * spdMult;
      b.y += b.vy * spdMult;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }

      if (
        b.vy > 0 &&
        b.y + b.r >= paddle.y &&
        b.y - b.r <= paddle.y + paddle.h + 5 &&
        b.x >= paddle.x - 4 &&
        b.x <= paddle.x + paddle.w + 4
      ) {
        const hit = (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        // Capped smooth speed (max 4.6 instead of 8.2!)
        const speed = Math.min(4.6, Math.max(3.1, Math.hypot(b.vx, b.vy) * 1.008));
        const angle = hit * 1.05;
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.cos(angle) * speed;
        ctx.juice.playClick();
      }

      for (let j = bricks.length - 1; j >= 0; j--) {
        const br = bricks[j];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          if (plasmaTimer <= 0) {
            b.vy = -b.vy;
          }
          br.hp--;
          if (br.hp <= 0) {
            bricks.splice(j, 1);
            const sx = rect.left + ((br.x + br.w / 2) / W) * rect.width;
            const sy = rect.top + ((br.y + br.h / 2) / H) * rect.height;
            ctx.setScore(ctx.getScore() + 50 * wave);
            ctx.juice.playPop(Math.min(12, Math.floor(balls.length / 2)));
            if (balls.length <= 12 || Math.random() < 0.25) {
              ctx.juice.burst(sx, sy, { count: 7, color: br.color, ring: false });
            }
            if (Math.random() < 0.24) {
              const kinds = ["multi", "multi", "plasma", "wide"];
              capsules.push({
                x: br.x + br.w / 2,
                y: br.y + br.h / 2,
                kind: kinds[Math.floor(Math.random() * kinds.length)],
              });
            }
          }
          break;
        }
      }

      if (b.y - b.r > H) {
        balls.splice(i, 1);
      }
    }

    ballsEl.textContent = balls.length;

    if (bricks.length === 0) {
      const waveBonus = 1200 * wave;
      ctx.addScore(waveBonus, rect.left + rect.width / 2, rect.top + rect.height / 2, `🌈 WAVE ${wave} CLEAR! +${waveBonus}`);
      ctx.sendAttack(1, "Shield Bricks");
      wave++;
      buildWave();
    }

    if (balls.length === 0) {
      lives--;
      livesEl.textContent = lives;
      paddle.w = 116;
      ctx.juice.playWarning();
      if (lives <= 0) {
        running = false;
        ctx.finish({
          score: ctx.getScore(),
          message: `Reached WAVE ${wave}!`,
        });
      } else {
        spawnBall(paddle.x + paddle.w / 2, paddle.y - 14, 1.8, -2.85);
      }
    }
  }

  function draw() {
    g.fillStyle = "#070a19";
    g.fillRect(0, 0, W, H);

    for (const br of bricks) {
      g.fillStyle = br.color;
      g.shadowColor = br.color;
      g.shadowBlur = 8;
      g.fillRect(br.x, br.y, br.w, br.h);
    }
    g.shadowBlur = 0;

    for (const cap of capsules) {
      g.fillStyle = cap.kind === "multi" ? "#fee440" : cap.kind === "plasma" ? "#00f5d4" : "#ff2a85";
      g.beginPath();
      g.roundRect(cap.x - 16, cap.y - 8, 32, 16, 8);
      g.fill();
      g.fillStyle = "#050816";
      g.font = "bold 10px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(cap.kind === "multi" ? "x3" : cap.kind === "plasma" ? "⚡" : "WIDE", cap.x, cap.y + 1);
    }

    g.fillStyle = "#00f5d4";
    g.shadowColor = "#00f5d4";
    g.shadowBlur = 14;
    g.beginPath();
    g.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
    g.fill();

    const bColor = plasmaTimer > 0 ? "#fee440" : "#ffffff";
    g.fillStyle = bColor;
    g.shadowColor = bColor;
    g.shadowBlur = plasmaTimer > 0 ? 14 : 8;
    for (const b of balls) {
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

  ctx.setStatus("Catch capsules for Multi-Ball x3 & Piercing Plasma! Adjust speed anytime at the top!");
  buildWave();
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
