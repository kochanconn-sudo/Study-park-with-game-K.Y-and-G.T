// GAME 11: NEON AIR HOCKEY (Realtime 1v1 Direct Sync + 4-Tier Adjustable CPU + Speed Scaling!)

const W = 380;
const H = 520;
const GOAL_W = 136;
const WIN_GOALS = 7;

export default function mount(root, ctx) {
  const hasHumanOpponent = ctx.isOnline && ctx.opponents.length > 0;
  const isAuthority = !hasHumanOpponent || ctx.isHost;
  const mirror = hasHumanOpponent && !ctx.isHost;

  let myMallet = { x: W / 2, y: H - 65, vx: 0, vy: 0, r: 24 };
  let oppMallet = { x: W / 2, y: 65, vx: 0, vy: 0, r: 24 };
  let puck = { x: W / 2, y: H / 2, vx: 0, vy: 4.0, r: 14 };
  let myGoals = 0;
  let oppGoals = 0;
  let running = true;
  let lastSync = 0;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
      <div class="g-toolbar">
        <span style="font-family:var(--font-display);font-size:1.15rem;">
          YOU <strong id="ah-me" style="color:var(--cyan)">0</strong>
          -
          <strong id="ah-opp" style="color:var(--pink)">0</strong> ${hasHumanOpponent ? "RIVAL" : "CPU"}
        </span>
        <span style="font-size:0.8rem;color:var(--text-dim);">(First to ${WIN_GOALS} Goals!)</span>
      </div>
      <canvas id="ah-canvas" class="g-canvas" width="${W}" height="${H}"></canvas>
    </div>
  `;

  const canvas = root.querySelector("#ah-canvas");
  const g = canvas.getContext("2d");
  const meEl = root.querySelector("#ah-me");
  const oppEl = root.querySelector("#ah-opp");

  function resetPuck(towardBottom = true) {
    puck.x = W / 2;
    puck.y = H / 2;
    puck.vx = (Math.random() - 0.5) * 3.6;
    puck.vy = towardBottom ? 4.2 : -4.2;
  }

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    let mx = ((e.clientX - rect.left) / rect.width) * W;
    let my = ((e.clientY - rect.top) / rect.height) * H;
    mx = Math.max(myMallet.r, Math.min(W - myMallet.r, mx));
    my = Math.max(H / 2 + myMallet.r, Math.min(H - myMallet.r, my));

    const wx = mirror ? W - mx : mx;
    const wy = mirror ? H - my : my;
    const target = isAuthority ? myMallet : oppMallet;
    target.vx = wx - target.x;
    target.vy = wy - target.y;
    target.x = wx;
    target.y = wy;

    if (hasHumanOpponent && !isAuthority) {
      const now = performance.now();
      if (now - lastSync > 25) {
        lastSync = now;
        ctx.sendEvent("ah_pad", { x: wx, y: wy, vx: target.vx, vy: target.vy });
      }
    }
  });

  ctx.onEvent(({ event, payload }) => {
    if (event === "ah_pad" && isAuthority) {
      oppMallet.x = payload.x;
      oppMallet.y = payload.y;
      oppMallet.vx = payload.vx || 0;
      oppMallet.vy = payload.vy || 0;
    } else if (event === "ah_state" && !isAuthority) {
      puck.x = payload.px;
      puck.y = payload.py;
      puck.vx = payload.pvx;
      puck.vy = payload.pvy;
      myMallet.x = payload.hx;
      myMallet.y = payload.hy;
      oppGoals = payload.hg;
      myGoals = payload.gg;
      meEl.textContent = myGoals;
      oppEl.textContent = oppGoals;
      ctx.setScore(myGoals * 1000);
    } else if (event === "ah_goal") {
      ctx.juice.playExplosion();
      ctx.juice.shake("heavy");
    } else if (event === "ah_end" && !isAuthority) {
      running = false;
      const won = payload.winner === "guest";
      ctx.finish({
        score: myGoals * 1000 + (won ? 3000 : 0),
        win: won,
        message: `Final Score: ${myGoals} - ${oppGoals}`,
      });
    }
  });

  function hitMallet(m) {
    const dx = puck.x - m.x;
    const dy = puck.y - m.y;
    const dist = Math.hypot(dx, dy);
    const minDist = puck.r + m.r;
    if (dist < minDist) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      puck.x = m.x + nx * (minDist + 1);
      puck.y = m.y + ny * (minDist + 1);
      const boostX = (m.vx || 0) * 0.42;
      const boostY = (m.vy || 0) * 0.42;
      const spd = Math.min(11.5, Math.max(5.5, Math.hypot(puck.vx, puck.vy) * 1.03));
      puck.vx = nx * spd + boostX;
      puck.vy = ny * spd + boostY;
      const clamp = Math.hypot(puck.vx, puck.vy);
      if (clamp > 12.5) {
        puck.vx = (puck.vx / clamp) * 12.5;
        puck.vy = (puck.vy / clamp) * 12.5;
      }
      ctx.juice.playPop(6);
    }
  }

  function stepAuthority() {
    const spdMult = ctx.getSpeed();

    if (!hasHumanOpponent) {
      // 4-Tier Adjustable CPU AI
      const lvl = ctx.getCpuLevel();
      const agilityMap = { easy: 0.052, normal: 0.105, hard: 0.175, insane: 0.27 };
      const agi = (agilityMap[lvl] || 0.105) * spdMult;

      let targetX = W / 2;
      if (puck.vy < 0 || lvl === "insane" || lvl === "hard") {
        // Predict bounce on insane
        targetX = lvl === "insane" ? puck.x + puck.vx * 5 : puck.x;
        if (targetX < 0) targetX = -targetX;
        if (targetX > W) targetX = 2 * W - targetX;
      }
      const attackDepth = lvl === "easy" ? 75 : lvl === "normal" ? H / 2 - 45 : H / 2 - 26;
      const targetY = puck.y < H / 2 - 15 ? Math.min(attackDepth, puck.y + 4) : 58;

      const nx = oppMallet.x + (targetX - oppMallet.x) * agi;
      const ny = oppMallet.y + (targetY - oppMallet.y) * agi;
      oppMallet.vx = nx - oppMallet.x;
      oppMallet.vy = ny - oppMallet.y;
      oppMallet.x = Math.max(oppMallet.r, Math.min(W - oppMallet.r, nx));
      oppMallet.y = Math.max(oppMallet.r, Math.min(H / 2 - oppMallet.r, ny));
    }

    puck.x += puck.vx * spdMult;
    puck.y += puck.vy * spdMult;
    puck.vx *= 0.996;
    puck.vy *= 0.996;

    if (puck.x - puck.r < 0) { puck.x = puck.r; puck.vx = Math.abs(puck.vx); ctx.juice.playClick(); }
    if (puck.x + puck.r > W) { puck.x = W - puck.r; puck.vx = -Math.abs(puck.vx); ctx.juice.playClick(); }

    const inGoalX = puck.x > (W - GOAL_W) / 2 && puck.x < (W + GOAL_W) / 2;
    const rect = canvas.getBoundingClientRect();

    if (puck.y - puck.r < 0) {
      if (inGoalX) {
        myGoals++;
        meEl.textContent = myGoals;
        ctx.addScore(1000, rect.left + rect.width / 2, rect.top + 40, "🥅 GOAL!! +1000");
        ctx.juice.burst(rect.left + rect.width / 2, rect.top + 30, { count: 35, color: "#00f5d4" });
        ctx.juice.shake("heavy");
        if (hasHumanOpponent) ctx.sendEvent("ah_goal", {});
        checkFinish();
        resetPuck(false);
      } else {
        puck.y = puck.r;
        puck.vy = Math.abs(puck.vy);
        ctx.juice.playClick();
      }
    }

    if (puck.y + puck.r > H) {
      if (inGoalX) {
        oppGoals++;
        oppEl.textContent = oppGoals;
        ctx.juice.playExplosion();
        ctx.juice.shake("heavy");
        if (hasHumanOpponent) ctx.sendEvent("ah_goal", {});
        checkFinish();
        resetPuck(true);
      } else {
        puck.y = H - puck.r;
        puck.vy = -Math.abs(puck.vy);
        ctx.juice.playClick();
      }
    }

    hitMallet(myMallet);
    hitMallet(oppMallet);

    myMallet.vx *= 0.5;
    myMallet.vy *= 0.5;

    if (hasHumanOpponent) {
      const now = performance.now();
      if (now - lastSync > 25) {
        lastSync = now;
        ctx.sendEvent("ah_state", {
          px: puck.x,
          py: puck.y,
          pvx: puck.vx,
          pvy: puck.vy,
          hx: myMallet.x,
          hy: myMallet.y,
          hg: myGoals,
          gg: oppGoals,
        });
      }
    }
  }

  function checkFinish() {
    if (myGoals >= WIN_GOALS || oppGoals >= WIN_GOALS) {
      running = false;
      const won = myGoals >= WIN_GOALS;
      if (hasHumanOpponent) {
        ctx.sendEvent("ah_end", { winner: won ? "host" : "guest" });
      }
      ctx.finish({
        score: myGoals * 1000 + (won ? 3000 : 0),
        win: won,
        message: `Final Score: ${myGoals} - ${oppGoals}`,
      });
    }
  }

  function toScreen(x, y) {
    return mirror ? [W - x, H - y] : [x, y];
  }

  function draw() {
    g.fillStyle = "#060918";
    g.fillRect(0, 0, W, H);

    g.strokeStyle = "rgba(0,245,212,0.22)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, H / 2);
    g.lineTo(W, H / 2);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, H / 2, 54, 0, Math.PI * 2);
    g.stroke();

    const gx = (W - GOAL_W) / 2;
    g.fillStyle = "#ff2a85";
    g.fillRect(gx, 0, GOAL_W, 6);
    g.fillStyle = "#00f5d4";
    g.fillRect(gx, H - 6, GOAL_W, 6);

    const [hX, hY] = toScreen(myMallet.x, myMallet.y);
    const [oX, oY] = toScreen(oppMallet.x, oppMallet.y);
    const bottomPos = mirror ? [oX, oY] : [hX, hY];
    const topPos = mirror ? [hX, hY] : [oX, oY];

    drawCircle(topPos[0], topPos[1], 24, "#ff2a85");
    drawCircle(bottomPos[0], bottomPos[1], 24, "#00f5d4");

    const [pX, pY] = toScreen(puck.x, puck.y);
    drawCircle(pX, pY, puck.r, "#fee440");
  }

  function drawCircle(x, y, r, color) {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = color + "44";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 14;
    g.stroke();
    g.restore();
  }

  let raf;
  function loop() {
    if (!running) return;
    if (isAuthority) stepAuthority();
    draw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Control your paddle in the bottom half! First to 7 goals wins!");
  resetPuck(true);
  raf = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
