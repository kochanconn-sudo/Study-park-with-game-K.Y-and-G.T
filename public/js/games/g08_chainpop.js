// GAME 08: CHAIN POP (Mega SameGame Orb Blast - Quadratic Score Inflation!)

const COLS = 10;
const ROWS = 10;
const ORBS = [
  { bg: "#00bbf9" },
  { bg: "#9b5de5" },
  { bg: "#ff2a85" },
  { bg: "#fee440" },
  { bg: "#00f5d4" },
];

export default function mount(root, ctx) {
  let grid = [];
  let boardCount = 1;
  let timeLeft = 90;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:440px;">
      <div class="g-toolbar">
        <span>BOARD: <strong id="cp-board" style="color:var(--cyan)">#1</strong></span>
        <span style="font-size:0.82rem;color:var(--text-dim);">Bigger connected chains multiply points quadratically!</span>
      </div>
      <div id="cp-grid" style="
        width:100%;max-width:390px;aspect-ratio:1/1;display:grid;
        grid-template-columns:repeat(${COLS},1fr);gap:4px;padding:10px;
        border-radius:16px;background:#080c1e;border:2px solid rgba(241,91,181,0.4);
      "></div>
    </div>
  `;

  const gridEl = root.querySelector("#cp-grid");
  const boardEl = root.querySelector("#cp-board");

  function fillBoard() {
    const colorCount = Math.min(5, 4 + Math.floor(boardCount / 3));
    grid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => ctx.rng.int(0, colorCount - 1))
    );
    boardEl.textContent = `#${boardCount}`;
    render();
  }

  function getGroup(sr, sc) {
    const target = grid[sr][sc];
    if (target === null || target === -1) return [];
    const visited = new Set();
    const stack = [[sr, sc]];
    const group = [];
    while (stack.length) {
      const [r, c] = stack.pop();
      const k = `${r},${c}`;
      if (visited.has(k)) continue;
      visited.add(k);
      if (grid[r][c] !== target) continue;
      group.push([r, c]);
      if (r > 0) stack.push([r - 1, c]);
      if (r + 1 < ROWS) stack.push([r + 1, c]);
      if (c > 0) stack.push([r, c - 1]);
      if (c + 1 < COLS) stack.push([r, c + 1]);
    }
    return group;
  }

  function applyGravity() {
    for (let c = 0; c < COLS; c++) {
      const colVals = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        if (grid[r][c] !== null) colVals.push(grid[r][c]);
      }
      for (let r = ROWS - 1; r >= 0; r--) {
        grid[r][c] = colVals[ROWS - 1 - r] ?? null;
      }
    }
    const activeCols = [];
    for (let c = 0; c < COLS; c++) {
      if (grid[ROWS - 1][c] !== null) {
        activeCols.push(grid.map((row) => row[c]));
      }
    }
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        grid[r][c] = activeCols[c] ? activeCols[c][r] : null;
      }
    }
  }

  function hasAnyMoves() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== null && grid[r][c] >= 0) {
          if (getGroup(r, c).length >= 2) return true;
        }
      }
    }
    return false;
  }

  function popAt(r, c, ev) {
    const grp = getGroup(r, c);
    if (grp.length < 2) {
      ctx.juice.playWarning();
      return;
    }
    const colorHex = ORBS[grid[r][c]].bg;
    for (const [gr, gc] of grp) grid[gr][gc] = null;
    applyGravity();

    const pts = grp.length * grp.length * 15;
    ctx.addScore(
      pts,
      ev.clientX,
      ev.clientY,
      grp.length >= 8 ? `💥 MEGA ${grp.length} CHAIN! +${pts}` : `+${pts} (${grp.length} orbs)`
    );
    ctx.juice.burst(ev.clientX, ev.clientY, {
      count: Math.min(50, grp.length * 3),
      color: colorHex,
      speed: grp.length >= 8 ? 10 : 6,
    });

    if (grp.length >= 8) {
      ctx.juice.shake("heavy");
      ctx.sendAttack(grp.length >= 14 ? 2 : 1, "Stone Orbs");
    }

    const remaining = grid.flat().filter((x) => x !== null).length;
    if (remaining === 0) {
      ctx.addScore(2500, ev.clientX, ev.clientY, "🌈 PERFECT BOARD CLEAR +2500!!");
      ctx.juice.confetti(50);
      boardCount++;
      fillBoard();
      return;
    }
    if (!hasAnyMoves()) {
      ctx.setStatus("No more pairs — spawning fresh board!");
      boardCount++;
      fillBoard();
      return;
    }
    render();
  }

  ctx.onAttack((msg) => {
    let placed = 0;
    for (let tries = 0; tries < 30 && placed < (msg.power || 1) * 2; tries++) {
      const r = Math.floor(Math.random() * ROWS);
      const c = Math.floor(Math.random() * COLS);
      if (grid[r][c] !== null && grid[r][c] >= 0) {
        grid[r][c] = -1;
        placed++;
      }
    }
    render();
  });

  function render() {
    gridEl.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = grid[r][c];
        const btn = document.createElement("button");
        if (val === null) {
          btn.style.cssText = "background:transparent;border:none;pointer-events:none;";
        } else if (val === -1) {
          btn.style.cssText = `
            border-radius:50%;background:#39405e;border:1px solid #6c759e;
            display:flex;align-items:center;justify-content:center;font-size:0.9rem;
          `;
          btn.textContent = "🪨";
        } else {
          const orb = ORBS[val];
          btn.style.cssText = `
            border-radius:50%;cursor:pointer;border:none;
            background:radial-gradient(circle at 32% 30%, #fff, ${orb.bg} 65%);
            box-shadow:0 0 10px ${orb.bg}88;transition:transform 0.1s;
          `;
          btn.addEventListener("click", (ev) => popAt(r, c, ev));
        }
        gridEl.appendChild(btn);
      }
    }
  }

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0) {
      ctx.finish({ score: ctx.getScore(), message: `90-second Chain Pop complete!` });
    }
  }, 1000);

  ctx.setStatus("Tap any group of 2+ connected same-color orbs to blast them!");
  fillBoard();
}
