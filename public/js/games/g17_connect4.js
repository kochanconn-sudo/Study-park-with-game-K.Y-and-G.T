// GAME 17: CONNECT 4 (Online 1v1 Gravity Board + 4-Tier Adjustable Minimax CPU!)

const COLS = 7;
const ROWS = 6;

export default function mount(root, ctx) {
  const hasHuman = ctx.isOnline && ctx.opponents.length > 0;
  const myColor = !hasHuman || ctx.isHost ? 1 : 2;
  let turn = 1;
  let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  let winCells = [];
  let finished = false;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:460px;">
      <div class="g-toolbar">
        <span>YOU: <strong style="color:${myColor === 1 ? "var(--cyan)" : "var(--pink)"}">${myColor === 1 ? "🔵 CYAN" : "🩷 PINK"}</strong></span>
        <span>· Connect 4 discs in any direction to win!</span>
      </div>
      <div id="c4-board" style="
        width:100%;max-width:420px;aspect-ratio:7/6;display:grid;
        grid-template-columns:repeat(7,1fr);gap:7px;padding:12px;
        border-radius:18px;background:#0a1029;border:2px solid rgba(0,187,249,0.4);
      "></div>
    </div>
  `;

  const boardEl = root.querySelector("#c4-board");

  function findDropRow(b, col) {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (b[r][col] === 0) return r;
    }
    return -1;
  }

  function checkWinner(b, color) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (b[r][c] !== color) continue;
        for (const [dr, dc] of dirs) {
          const line = [[r, c]];
          for (let k = 1; k < 4; k++) {
            const nr = r + dr * k, nc = c + dc * k;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && b[nr][nc] === color) {
              line.push([nr, nc]);
            } else break;
          }
          if (line.length === 4) return line;
        }
      }
    }
    return null;
  }

  function scoreWindow(win, cpuCol, oppCol) {
    let cpuCnt = 0, oppCnt = 0, empCnt = 0;
    for (const v of win) {
      if (v === cpuCol) cpuCnt++;
      else if (v === oppCol) oppCnt++;
      else empCnt++;
    }
    if (cpuCnt === 4) return 10000;
    if (oppCnt === 4) return -10000;
    if (cpuCnt === 3 && empCnt === 1) return 25;
    if (cpuCnt === 2 && empCnt === 2) return 6;
    if (oppCnt === 3 && empCnt === 1) return -40;
    return 0;
  }

  function evalBoard(b, cpuCol) {
    const oppCol = cpuCol === 1 ? 2 : 1;
    let score = 0;
    // Center control bonus
    for (let r = 0; r < ROWS; r++) {
      if (b[r][3] === cpuCol) score += 6;
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS - 3; c++) {
        score += scoreWindow([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]], cpuCol, oppCol);
      }
    }
    for (let r = 0; r < ROWS - 3; r++) {
      for (let c = 0; c < COLS; c++) {
        score += scoreWindow([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]], cpuCol, oppCol);
      }
    }
    for (let r = 0; r < ROWS - 3; r++) {
      for (let c = 0; c < COLS - 3; c++) {
        score += scoreWindow([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]], cpuCol, oppCol);
        score += scoreWindow([b[r + 3][c], b[r + 2][c + 1], b[r + 1][c + 2], b[r][c + 3]], cpuCol, oppCol);
      }
    }
    return score;
  }

  function minimax(b, depth, alpha, beta, maximizing, cpuCol) {
    const oppCol = cpuCol === 1 ? 2 : 1;
    if (checkWinner(b, cpuCol)) return 100000 + depth;
    if (checkWinner(b, oppCol)) return -100000 - depth;
    const valid = [3, 2, 4, 1, 5, 0, 6].filter((c) => findDropRow(b, c) >= 0);
    if (depth === 0 || !valid.length) return evalBoard(b, cpuCol);

    if (maximizing) {
      let best = -1e9;
      for (const c of valid) {
        const r = findDropRow(b, c);
        b[r][c] = cpuCol;
        const val = minimax(b, depth - 1, alpha, beta, false, cpuCol);
        b[r][c] = 0;
        best = Math.max(best, val);
        alpha = Math.max(alpha, val);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = 1e9;
      for (const c of valid) {
        const r = findDropRow(b, c);
        b[r][c] = oppCol;
        const val = minimax(b, depth - 1, alpha, beta, true, cpuCol);
        b[r][c] = 0;
        best = Math.min(best, val);
        beta = Math.min(beta, val);
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function dropInColumn(col, color, isRemote = false) {
    if (finished) return;
    const row = findDropRow(board, col);
    if (row < 0) return;

    board[row][col] = color;
    ctx.juice.playPop(ROWS - row + 2);
    if (!isRemote && hasHuman) {
      ctx.sendEvent("c4_move", { col, color });
    }

    const hit = checkWinner(board, color);
    if (hit) {
      winCells = hit;
      finished = true;
      render();
      const won = color === myColor;
      ctx.setScore(won ? 2500 : 500);
      ctx.finish({
        score: won ? 2500 : 500,
        win: won,
        message: won ? "Connected 4 in a row — Victory!!" : "Opponent connected 4!",
      });
      return;
    }

    if (board[0].every((v) => v !== 0)) {
      finished = true;
      render();
      ctx.finish({ score: 1200, win: null, title: "🤝 DRAW!", message: "Board is completely full!" });
      return;
    }

    turn = color === 1 ? 2 : 1;
    updateStatus();
    render();

    if (!hasHuman && turn !== myColor) {
      ctx.onTimeout(cpuMove, 420 / ctx.getSpeed());
    }
  }

  function cpuMove() {
    if (finished) return;
    const cpuCol = turn;
    const playerCol = myColor;
    const validCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => findDropRow(board, c) >= 0);
    if (!validCols.length) return;

    const lvl = ctx.getCpuLevel();
    if (lvl === "easy") {
      dropInColumn(validCols[Math.floor(Math.random() * validCols.length)], cpuCol, true);
      return;
    }

    // Immediate win or block check for Normal+
    for (const c of validCols) {
      const r = findDropRow(board, c);
      board[r][c] = cpuCol;
      const w = checkWinner(board, cpuCol);
      board[r][c] = 0;
      if (w) { dropInColumn(c, cpuCol, true); return; }
    }
    for (const c of validCols) {
      const r = findDropRow(board, c);
      board[r][c] = playerCol;
      const w = checkWinner(board, playerCol);
      board[r][c] = 0;
      if (w) { dropInColumn(c, cpuCol, true); return; }
    }

    if (lvl === "normal") {
      const pool = validCols.slice(0, Math.min(3, validCols.length));
      dropInColumn(pool[Math.floor(Math.random() * pool.length)], cpuCol, true);
      return;
    }

    // Hard (depth 2) / Insane (depth 4) Alpha-Beta Minimax
    const depth = lvl === "insane" ? 4 : 2;
    let bestCol = validCols[0];
    let bestVal = -1e9;
    for (const c of validCols) {
      const r = findDropRow(board, c);
      board[r][c] = cpuCol;
      const val = minimax(board, depth, -1e9, 1e9, false, cpuCol);
      board[r][c] = 0;
      if (val > bestVal) {
        bestVal = val;
        bestCol = c;
      }
    }
    dropInColumn(bestCol, cpuCol, true);
  }

  ctx.onEvent(({ event, payload }) => {
    if (event === "c4_move" && payload.color !== myColor) {
      dropInColumn(payload.col, payload.color, true);
    }
  });

  function updateStatus() {
    ctx.setStatus(
      turn === myColor
        ? "Your Turn! Click any column to drop a disc!"
        : hasHuman
        ? "Opponent's Turn..."
        : `CPU (${ctx.getCpuLevel().toUpperCase()}) is calculating...`
    );
  }

  function render() {
    boardEl.innerHTML = "";
    const winSet = new Set(winCells.map(([r, c]) => `${r},${c}`));

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = board[r][c];
        const isWin = winSet.has(`${r},${c}`);
        const cell = document.createElement("button");
        const colHex = v === 1 ? "#00f5d4" : "#ff2a85";
        cell.style.cssText = `
          aspect-ratio:1/1;border-radius:50%;cursor:${!finished && turn === myColor ? "pointer" : "default"};
          border:2px solid ${isWin ? "#fee440" : "rgba(255,255,255,0.1)"};
          background:${v === 0 ? "#060918" : `radial-gradient(circle at 30% 30%, #fff, ${colHex} 65%)`};
          box-shadow:${isWin ? "0 0 22px #fee440" : v !== 0 ? `0 0 12px ${colHex}` : "inset 0 3px 8px rgba(0,0,0,0.8)"};
        `;
        cell.addEventListener("click", () => {
          if (!finished && turn === myColor) dropInColumn(c, myColor, false);
        });
        boardEl.appendChild(cell);
      }
    }
  }

  updateStatus();
  render();
}
