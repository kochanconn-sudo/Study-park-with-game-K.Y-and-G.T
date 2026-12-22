// GAME 01: 2048 BATTLE (Neon Slide Merge + Combo Multiplier + Ice-Lock Attack)

const TILE_STYLES = {
  2: { bg: "#1b2347", fg: "#d8e2ff", glow: "none" },
  4: { bg: "#233266", fg: "#00f5d4", glow: "0 0 10px rgba(0,245,212,0.25)" },
  8: { bg: "#0d5c63", fg: "#ffffff", glow: "0 0 14px rgba(0,245,212,0.45)" },
  16: { bg: "#0081a7", fg: "#ffffff", glow: "0 0 16px rgba(0,187,249,0.55)" },
  32: { bg: "#6a2c91", fg: "#ffffff", glow: "0 0 18px rgba(155,93,229,0.6)" },
  64: { bg: "#b5179e", fg: "#ffffff", glow: "0 0 20px rgba(241,91,181,0.7)" },
  128: { bg: "#ff2a85", fg: "#ffffff", glow: "0 0 24px rgba(255,42,133,0.8)" },
  256: { bg: "#ff6b35", fg: "#ffffff", glow: "0 0 26px rgba(255,107,53,0.85)" },
  512: { bg: "#f7b801", fg: "#090c1c", glow: "0 0 28px rgba(254,228,64,0.9)" },
  1024: { bg: "#00f5d4", fg: "#060918", glow: "0 0 32px #00f5d4" },
  2048: { bg: "linear-gradient(135deg,#00f5d4,#fee440,#ff2a85)", fg: "#050816", glow: "0 0 38px #fee440" },
};

export default function mount(root, ctx) {
  const SIZE = 4;
  let grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  let frozen = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  let popped = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  let comboStreak = 0;
  let maxTile = 2;
  let timeLeft = ctx.isOnline ? 180 : null;
  let endless = !ctx.isOnline;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:430px;">
      <div class="g-toolbar" style="justify-content:space-between;width:100%;">
        <div style="font-weight:800;font-size:0.9rem;">
          MAX TILE: <strong id="g2048-max" style="color:var(--yellow);font-family:var(--font-display)">2</strong>
          · COMBO: <strong id="g2048-combo" style="color:var(--cyan);font-family:var(--font-display)">x1</strong>
        </div>
        <button class="btn btn-outline btn-sm" id="g2048-mode-btn">
          ${endless ? "⏱ Switch to 3m Time Attack" : "⚔️ 3m Versus Active"}
        </button>
      </div>

      <div id="g2048-board" style="
        width:100%;aspect-ratio:1/1;max-width:390px;
        display:grid;grid-template-columns:repeat(4,1fr);gap:10px;
        padding:12px;border-radius:18px;background:#090d22;
        border:2px solid rgba(0,245,212,0.32);box-shadow:0 0 30px rgba(0,0,0,0.65);
        touch-action:none;position:relative;
      "></div>

      <div style="display:grid;grid-template-columns:repeat(3,58px);gap:6px;margin-top:4px;">
        <div></div>
        <button class="btn btn-outline" data-dir="up">▲</button>
        <div></div>
        <button class="btn btn-outline" data-dir="left">◀</button>
        <button class="btn btn-outline" data-dir="down">▼</button>
        <button class="btn btn-outline" data-dir="right">▶</button>
      </div>
    </div>
  `;

  const boardEl = root.querySelector("#g2048-board");
  const maxEl = root.querySelector("#g2048-max");
  const comboEl = root.querySelector("#g2048-combo");
  const modeBtn = root.querySelector("#g2048-mode-btn");

  if (!ctx.isOnline) {
    modeBtn.addEventListener("click", () => {
      endless = !endless;
      timeLeft = endless ? null : 180;
      ctx.setTimer(timeLeft);
      modeBtn.textContent = endless ? "⏱ Switch to 3m Time Attack" : "♾ Switch to Endless";
    });
  } else {
    modeBtn.disabled = true;
  }

  function spawnTile(forceValue = null) {
    const empties = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) empties.push([r, c]);
      }
    }
    if (!empties.length) return false;
    const [r, c] = empties[Math.floor(ctx.rng.next() * empties.length)];
    grid[r][c] = forceValue || (ctx.rng.next() < 0.88 ? 2 : 4);
    popped[r][c] = true;
    return true;
  }

  function render() {
    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const val = grid[r][c];
        const ice = frozen[r][c];
        const cell = document.createElement("div");
        const st = TILE_STYLES[val] || (val > 2048 ? TILE_STYLES[2048] : null);
        cell.style.cssText = `
          border-radius:12px;display:flex;align-items:center;justify-content:center;
          font-family:var(--font-display);font-weight:900;position:relative;
          font-size:${val >= 1024 ? "1.25rem" : val >= 128 ? "1.5rem" : "1.75rem"};
          background:${st ? st.bg : "rgba(255,255,255,0.035)"};
          color:${st ? st.fg : "transparent"};
          box-shadow:${st ? st.glow : "none"};
          border:${ice > 0 ? "2px solid #72efdd" : "1px solid rgba(255,255,255,0.06)"};
          transform:${popped[r][c] ? "scale(1.09)" : "scale(1)"};
          transition:transform 0.13s ease, background 0.15s;
        `;
        cell.textContent = val > 0 ? val : "";
        if (ice > 0) {
          const badge = document.createElement("span");
          badge.textContent = `❄️${ice}`;
          badge.style.cssText = "position:absolute;top:3px;right:5px;font-size:0.65rem;color:#72efdd;";
          cell.appendChild(badge);
        }
        boardEl.appendChild(cell);
      }
    }
    maxEl.textContent = maxTile;
    comboEl.textContent = `x${1 + Math.floor(comboStreak * 0.5)}`;
  }

  function slideLine(line, iceLine) {
    const res = Array(SIZE).fill(0);
    let gained = 0;
    let biggestMerge = 0;

    let segStart = 0;
    while (segStart < SIZE) {
      if (iceLine[segStart] > 0) {
        res[segStart] = line[segStart];
        segStart++;
        continue;
      }
      let segEnd = segStart;
      while (segEnd < SIZE && iceLine[segEnd] === 0) segEnd++;

      const nums = [];
      for (let i = segStart; i < segEnd; i++) {
        if (line[i] !== 0) nums.push(line[i]);
      }
      const merged = [];
      for (let i = 0; i < nums.length; i++) {
        if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
          const nv = nums[i] * 2;
          merged.push(nv);
          gained += nv;
          if (nv > biggestMerge) biggestMerge = nv;
          i++;
        } else {
          merged.push(nums[i]);
        }
      }
      for (let i = 0; i < merged.length; i++) {
        res[segStart + i] = merged[i];
      }
      segStart = segEnd;
    }

    return { res, gained, biggestMerge };
  }

  function move(dir) {
    popped = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
    let moved = false;
    let totalGain = 0;
    let topMerge = 0;

    const readLine = (idx) => {
      const vals = [], ices = [];
      for (let k = 0; k < SIZE; k++) {
        const r = dir === "left" || dir === "right" ? idx : dir === "up" ? k : SIZE - 1 - k;
        const c = dir === "up" || dir === "down" ? idx : dir === "left" ? k : SIZE - 1 - k;
        vals.push(grid[r][c]);
        ices.push(frozen[r][c]);
      }
      return { vals, ices };
    };

    const writeLine = (idx, vals) => {
      for (let k = 0; k < SIZE; k++) {
        const r = dir === "left" || dir === "right" ? idx : dir === "up" ? k : SIZE - 1 - k;
        const c = dir === "up" || dir === "down" ? idx : dir === "left" ? k : SIZE - 1 - k;
        if (grid[r][c] !== vals[k]) moved = true;
        grid[r][c] = vals[k];
        if (vals[k] > maxTile) maxTile = vals[k];
      }
    };

    for (let i = 0; i < SIZE; i++) {
      const { vals, ices } = readLine(i);
      const { res, gained, biggestMerge } = slideLine(vals, ices);
      totalGain += gained;
      if (biggestMerge > topMerge) topMerge = biggestMerge;
      writeLine(i, res);
    }

    if (!moved) return;

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (frozen[r][c] > 0) frozen[r][c]--;
      }
    }

    spawnTile();

    const rect = boardEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (totalGain > 0) {
      comboStreak++;
      const mult = 1 + Math.floor(comboStreak * 0.5);
      const pts = Math.round(totalGain * mult);
      ctx.addScore(pts, cx, cy, comboStreak >= 2 ? `+${pts} (${comboStreak} CHAIN!)` : `+${pts}`);
      ctx.juice.burst(cx, cy, { count: Math.min(45, 12 + comboStreak * 4), color: topMerge >= 128 ? "#ff2a85" : "#00f5d4" });

      if (topMerge >= 128) {
        ctx.juice.shake(topMerge >= 512 ? "heavy" : "light");
        ctx.sendAttack(topMerge >= 512 ? 2 : 1, "Ice Tile Lock");
      }
      if (topMerge >= 2048) {
        ctx.juice.setFever(true);
        ctx.setStatus("🌈 2048 REACHED!! Keep pushing beyond!");
      } else {
        ctx.setStatus(`🔥 ${comboStreak}x Merge Streak! Build 128+ tiles to freeze rivals!`);
      }
    } else {
      comboStreak = 0;
      ctx.juice.playClick();
      ctx.setStatus("Slide tiles to merge matching numbers!");
    }

    render();

    if (!canMove()) {
      ctx.finish({
        score: ctx.getScore(),
        message: `Reached Max Tile ${maxTile}! No moves remaining.`,
      });
    }
  }

  function canMove() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) return true;
        if (frozen[r][c] > 0) return true;
        if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c] && frozen[r + 1][c] === 0) return true;
        if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1] && frozen[r][c + 1] === 0) return true;
      }
    }
    return false;
  }

  ctx.onAttack((msg) => {
    const candidates = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] > 0 && frozen[r][c] === 0) candidates.push([r, c]);
      }
    }
    const count = Math.min(candidates.length, msg.power || 1);
    for (let i = 0; i < count; i++) {
      const pickIdx = Math.floor(Math.random() * candidates.length);
      const [r, c] = candidates.splice(pickIdx, 1)[0];
      frozen[r][c] = 3;
    }
    render();
  });

  ctx.onKeyDown((e) => {
    const map = {
      ArrowUp: "up", KeyW: "up",
      ArrowDown: "down", KeyS: "down",
      ArrowLeft: "left", KeyA: "left",
      ArrowRight: "right", KeyD: "right",
    };
    if (map[e.code]) {
      e.preventDefault();
      move(map[e.code]);
    }
  });

  root.querySelectorAll("[data-dir]").forEach((btn) => {
    btn.addEventListener("click", () => move(btn.dataset.dir));
  });

  let sx = 0, sy = 0;
  boardEl.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; });
  boardEl.addEventListener("pointerup", (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  });

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    if (timeLeft === null) return;
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0) {
      ctx.finish({
        score: ctx.getScore(),
        message: `Time's up! Reached Max Tile ${maxTile}!`,
      });
    }
  }, 1000);

  spawnTile(2);
  spawnTile(2);
  ctx.setStatus("Merge matching numbers to reach 2048 and beyond!");
  render();
}
