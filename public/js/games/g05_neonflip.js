// GAME 05: NEON FLIP (Lights Out Speed Puzzle Rush - Guaranteed Solvable Same-Seed Stages)

export default function mount(root, ctx) {
  let stage = 1;
  let size = 3;
  let grid = [];
  let moves = 0;
  let timeLeft = 90;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;max-width:420px;">
      <div class="g-toolbar">
        <span>STAGE: <strong id="nf-stage" style="color:var(--cyan);font-family:var(--font-display)">1</strong></span>
        <span>· MOVES: <strong id="nf-moves" style="color:var(--yellow)">0</strong></span>
      </div>
      <div id="nf-board" style="
        width:100%;max-width:360px;aspect-ratio:1/1;display:grid;gap:10px;
        padding:14px;border-radius:18px;background:#090d22;
        border:2px solid rgba(155,93,229,0.45);box-shadow:0 0 28px rgba(0,0,0,0.6);
      "></div>
    </div>
  `;

  const boardEl = root.querySelector("#nf-board");
  const stageEl = root.querySelector("#nf-stage");
  const movesEl = root.querySelector("#nf-moves");

  function toggleAt(g, sz, r, c) {
    const coords = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
    for (const [nr, nc] of coords) {
      if (nr >= 0 && nr < sz && nc >= 0 && nc < sz) {
        g[nr][nc] = !g[nr][nc];
      }
    }
  }

  function buildStage() {
    size = stage <= 2 ? 3 : stage <= 6 ? 4 : 5;
    grid = Array.from({ length: size }, () => Array(size).fill(true));
    const scrambleSteps = Math.min(size * size, 2 + stage);
    const used = new Set();
    for (let i = 0; i < scrambleSteps; i++) {
      const r = ctx.rng.int(0, size - 1);
      const c = ctx.rng.int(0, size - 1);
      const key = `${r},${c}`;
      if (used.has(key)) continue;
      used.add(key);
      toggleAt(grid, size, r, c);
    }
    if (grid.every((row) => row.every(Boolean))) {
      toggleAt(grid, size, Math.floor(size / 2), Math.floor(size / 2));
    }
    moves = 0;
    stageEl.textContent = stage;
    boardEl.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    render();
  }

  function render() {
    movesEl.textContent = moves;
    boardEl.innerHTML = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const lit = grid[r][c];
        const btn = document.createElement("button");
        btn.style.cssText = `
          border-radius:14px;cursor:pointer;border:2px solid ${lit ? "#00f5d4" : "rgba(255,255,255,0.1)"};
          background:${lit ? "radial-gradient(circle,#72efdd,#00bbf9)" : "#121735"};
          box-shadow:${lit ? "0 0 22px rgba(0,245,212,0.75)" : "inset 0 0 12px rgba(0,0,0,0.6)"};
          font-size:1.5rem;transition:all 0.14s ease;
        `;
        btn.textContent = lit ? "💡" : "";
        btn.addEventListener("click", (ev) => {
          moves++;
          toggleAt(grid, size, r, c);
          ctx.juice.playPop(lit ? 2 : 6);
          render();
          if (grid.every((row) => row.every(Boolean))) {
            const bonus = Math.max(200, 700 + stage * 180 - moves * 20);
            ctx.addScore(bonus, ev.clientX, ev.clientY, `✨ STAGE ${stage} CLEAR! +${bonus}`);
            ctx.juice.burst(ev.clientX, ev.clientY, { count: 32, color: "#00f5d4" });
            if (stage % 2 === 0) ctx.sendAttack(1, "Panel Flip");
            stage++;
            setTimeout(buildStage, 260);
          }
        });
        boardEl.appendChild(btn);
      }
    }
  }

  ctx.onAttack(() => {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    toggleAt(grid, size, r, c);
    render();
  });

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0) {
      ctx.finish({
        score: ctx.getScore(),
        message: `Cleared ${stage - 1} stages in 90 seconds!`,
      });
    }
  }, 1000);

  ctx.setStatus("Light up every panel 💡 on the grid to clear the stage!");
  buildStage();
}
