// GAME 02: MINESWEEPER SPRINT (Safe First Click + Chain Cascade + Chord Open + Same-Seed Race)

const NUM_COLORS = ["", "#00bbf9", "#00f5d4", "#ff2a85", "#9b5de5", "#ff6b35", "#fee440", "#ffffff", "#f15bb5"];

const PRESETS = {
  easy: { cols: 9, rows: 9, mines: 10, bonus: 1500 },
  medium: { cols: 12, rows: 12, mines: 22, bonus: 3500 },
  hard: { cols: 15, rows: 13, mines: 35, bonus: 6500 },
};

export default function mount(root, ctx) {
  let diffKey = "medium";
  let cfg = PRESETS[diffKey];
  let board = [];
  let firstClick = true;
  let flagMode = false;
  let lives = 3;
  let elapsed = 0;
  let revealedSafe = 0;
  let flagsPlaced = 0;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;">
      <div class="g-toolbar">
        <button class="btn btn-neon-cyan btn-sm" id="ms-flag-toggle">⛏️ Dig Mode</button>
        <span style="font-size:0.88rem;font-weight:800;padding:0 8px;">
          💣 Mines: <strong id="ms-mines" style="color:var(--yellow)">22</strong>
          · ❤️ Shields: <strong id="ms-lives" style="color:var(--pink)">3</strong>
          · ⏱ <strong id="ms-time" style="color:var(--cyan)">0.0s</strong>
        </span>
        <select id="ms-diff" class="field-input" style="width:auto;padding:5px 10px;font-size:0.82rem;" ${ctx.isOnline ? "disabled" : ""}>
          <option value="easy">Easy 9×9 (10 Mines)</option>
          <option value="medium" selected>Normal 12×12 (22 Mines)</option>
          <option value="hard">Hard 15×13 (35 Mines)</option>
        </select>
      </div>

      <div id="ms-grid" style="
        display:grid;gap:4px;padding:10px;border-radius:16px;
        background:#090d22;border:2px solid rgba(255,42,133,0.35);
        box-shadow:0 0 28px rgba(0,0,0,0.6);max-width:100%;overflow:auto;
      "></div>
    </div>
  `;

  const gridEl = root.querySelector("#ms-grid");
  const flagBtn = root.querySelector("#ms-flag-toggle");
  const minesEl = root.querySelector("#ms-mines");
  const livesEl = root.querySelector("#ms-lives");
  const timeEl = root.querySelector("#ms-time");
  const diffSel = root.querySelector("#ms-diff");

  flagBtn.addEventListener("click", () => {
    flagMode = !flagMode;
    ctx.juice.playClick();
    flagBtn.textContent = flagMode ? "🚩 Flag Mode" : "⛏️ Dig Mode";
    flagBtn.className = flagMode ? "btn btn-neon-pink btn-sm" : "btn btn-neon-cyan btn-sm";
  });

  diffSel.addEventListener("change", () => {
    diffKey = diffSel.value;
    initBoard();
  });

  function initBoard() {
    cfg = PRESETS[diffKey];
    firstClick = true;
    revealedSafe = 0;
    flagsPlaced = 0;
    lives = 3;
    board = [];
    for (let r = 0; r < cfg.rows; r++) {
      const row = [];
      for (let c = 0; c < cfg.cols; c++) {
        row.push({ r, c, mine: false, open: false, flag: false, count: 0, exploded: false });
      }
      board.push(row);
    }
    gridEl.style.gridTemplateColumns = `repeat(${cfg.cols}, minmax(26px, 34px))`;
    ctx.setStatus("First click is 100% safe! Right-click to flag, click numbers to chord-open!");
    render();
  }

  function placeMines(safeR, safeC) {
    const candidates = [];
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        candidates.push(board[r][c]);
      }
    }
    const shuffled = ctx.rng.shuffle(candidates);
    for (let i = 0; i < cfg.mines && i < shuffled.length; i++) {
      shuffled[i].mine = true;
    }
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        if (board[r][c].mine) continue;
        let cnt = 0;
        forNeighbors(r, c, (nb) => { if (nb.mine) cnt++; });
        board[r][c].count = cnt;
      }
    }
  }

  function forNeighbors(r, c, fn) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) fn(board[nr][nc]);
      }
    }
  }

  function openCell(r, c, ev) {
    const cell = board[r][c];
    if (cell.flag) return;

    if (cell.open) {
      if (cell.count > 0) {
        let adjFlags = 0;
        forNeighbors(r, c, (nb) => { if (nb.flag || nb.exploded) adjFlags++; });
        if (adjFlags === cell.count) {
          forNeighbors(r, c, (nb) => {
            if (!nb.open && !nb.flag) revealSingle(nb, ev);
          });
          render();
          checkWin(ev);
        }
      }
      return;
    }

    if (firstClick) {
      firstClick = false;
      placeMines(r, c);
    }

    revealSingle(cell, ev);
    render();
    checkWin(ev);
  }

  function revealSingle(startCell, ev) {
    if (startCell.open || startCell.flag) return;

    const px = ev?.clientX ?? window.innerWidth / 2;
    const py = ev?.clientY ?? window.innerHeight / 2;

    if (startCell.mine) {
      startCell.open = true;
      startCell.exploded = true;
      flagsPlaced++;
      lives--;
      ctx.juice.playExplosion();
      ctx.juice.shake("heavy");
      ctx.juice.burst(px, py, { count: 32, color: "#ff2a85", speed: 9 });
      ctx.juice.floatText(px, py, "💥 BOOM! (-1❤️)", { color: "#ff2a85", size: 22 });

      if (lives <= 0) {
        board.flat().forEach((c) => { if (c.mine) c.open = true; });
        render();
        ctx.finish({
          score: ctx.getScore(),
          win: ctx.isOnline ? false : null,
          message: "All shields depleted!",
        });
      } else {
        ctx.setStatus(`⚠️ Hit a mine! ${lives} shield(s) remaining!`);
      }
      return;
    }

    const queue = [startCell];
    let openedNow = 0;
    while (queue.length) {
      const cur = queue.shift();
      if (cur.open || cur.flag || cur.mine) continue;
      cur.open = true;
      revealedSafe++;
      openedNow++;
      if (cur.count === 0) {
        forNeighbors(cur.r, cur.c, (nb) => {
          if (!nb.open && !nb.flag && !nb.mine) queue.push(nb);
        });
      }
    }

    if (openedNow > 0) {
      const pts = openedNow === 1 ? 25 : openedNow * 30;
      ctx.addScore(pts, px, py, openedNow >= 6 ? `⚡ CASCADE +${pts}!` : `+${pts}`);
      if (openedNow >= 6) {
        ctx.juice.burst(px, py, { count: Math.min(45, openedNow * 2), color: "#00f5d4" });
      }
      if (openedNow >= 18) {
        ctx.sendAttack(1, "Radar Jam");
      }
    }
  }

  function toggleFlag(r, c) {
    const cell = board[r][c];
    if (cell.open) return;
    cell.flag = !cell.flag;
    flagsPlaced += cell.flag ? 1 : -1;
    ctx.juice.playPop(cell.flag ? 5 : 1);
    render();
  }

  function checkWin(ev) {
    const totalSafe = cfg.rows * cfg.cols - cfg.mines;
    if (revealedSafe >= totalSafe) {
      const speedBonus = Math.max(300, Math.round(cfg.bonus - elapsed * 25));
      const lifeBonus = lives * 400;
      const totalAdd = speedBonus + lifeBonus;
      const px = ev?.clientX ?? window.innerWidth / 2;
      const py = ev?.clientY ?? window.innerHeight / 2;
      ctx.addScore(totalAdd, px, py, `🏆 CLEAR BONUS +${totalAdd}!`);
      ctx.juice.confetti(65);
      ctx.finish({
        score: ctx.getScore(),
        win: true,
        title: "💣 MINEFIELD CLEARED!",
        message: `Cleared in ${elapsed.toFixed(1)}s! (Speed Bonus +${speedBonus} / Shield Bonus +${lifeBonus})`,
      });
    }
  }

  ctx.onAttack(() => {
    ctx.setStatus("🌫️ Radar Jam from opponent! Stay sharp!");
  });

  function render() {
    minesEl.textContent = Math.max(0, cfg.mines - flagsPlaced);
    livesEl.textContent = lives;
    gridEl.innerHTML = "";
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const cell = board[r][c];
        const btn = document.createElement("button");
        btn.style.cssText = `
          aspect-ratio:1/1;border-radius:7px;font-family:var(--font-display);font-weight:900;
          font-size:0.95rem;cursor:pointer;display:flex;align-items:center;justify-content:center;
          border:1px solid ${cell.open ? "rgba(255,255,255,0.06)" : "rgba(0,245,212,0.28)"};
          background:${
            cell.exploded
              ? "rgba(255,42,133,0.45)"
              : cell.open
              ? "rgba(10,14,32,0.65)"
              : "linear-gradient(145deg,#19224a,#121838)"
          };
          color:${cell.open && cell.count > 0 ? NUM_COLORS[cell.count] : "#fff"};
        `;
        if (cell.open) {
          if (cell.mine) btn.textContent = "💣";
          else if (cell.count > 0) btn.textContent = cell.count;
        } else if (cell.flag) {
          btn.textContent = "🚩";
        }

        btn.addEventListener("click", (ev) => {
          if (flagMode) toggleFlag(r, c);
          else openCell(r, c, ev);
        });
        btn.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          toggleFlag(r, c);
        });
        gridEl.appendChild(btn);
      }
    }
  }

  ctx.onInterval(() => {
    if (!firstClick) {
      elapsed += 0.1;
      timeEl.textContent = `${elapsed.toFixed(1)}s`;
    }
  }, 100);

  initBoard();
}
