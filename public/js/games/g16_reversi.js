// GAME 16: NEON REVERSI (No Flip-Count Spoilers! Pure Tactical Markers + 4-Tier Adjustable CPU!)

const SIZE = 8;
const DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const WEIGHTS = [
  [120, -25,  20,   5,   5,  20, -25, 120],
  [-25, -50,  -5,  -5,  -5,  -5, -50, -25],
  [ 20,  -5,  15,   3,   3,  15,  -5,  20],
  [  5,  -5,   3,   3,   3,   3,  -5,   5],
  [  5,  -5,   3,   3,   3,   3,  -5,   5],
  [ 20,  -5,  15,   3,   3,  15,  -5,  20],
  [-25, -50,  -5,  -5,  -5,  -5, -50, -25],
  [120, -25,  20,   5,   5,  20, -25, 120],
];

export default function mount(root, ctx) {
  const hasHuman = ctx.isOnline && ctx.opponents.length > 0;
  const myColor = !hasHuman || ctx.isHost ? 1 : 2;
  let turn = 1;
  let board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  board[3][3] = 2; board[3][4] = 1;
  board[4][3] = 1; board[4][4] = 2;
  let busy = false;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:440px;">
      <div class="g-toolbar" style="font-size:0.95rem;font-weight:800;">
        <span style="color:var(--cyan)">🔵 CYAN: <strong id="rv-c1">2</strong></span>
        <span> vs </span>
        <span style="color:var(--pink)">🩷 PINK: <strong id="rv-c2">2</strong></span>
      </div>
      <div id="rv-board" style="
        width:100%;max-width:390px;aspect-ratio:1/1;display:grid;
        grid-template-columns:repeat(8,1fr);gap:4px;padding:10px;
        border-radius:16px;background:#080c1f;border:2px solid rgba(0,245,212,0.35);
      "></div>
    </div>
  `;

  const boardEl = root.querySelector("#rv-board");
  const c1El = root.querySelector("#rv-c1");
  const c2El = root.querySelector("#rv-c2");

  function getFlips(b, r, c, color) {
    if (b[r][c] !== 0) return [];
    const opp = color === 1 ? 2 : 1;
    const flips = [];
    for (const [dr, dc] of DIRS) {
      let nr = r + dr, nc = c + dc;
      const line = [];
      while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && b[nr][nc] === opp) {
        line.push([nr, nc]);
        nr += dr;
        nc += dc;
      }
      if (line.length > 0 && nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && b[nr][nc] === color) {
        flips.push(...line);
      }
    }
    return flips;
  }

  function getValidMoves(b, color) {
    const moves = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const flips = getFlips(b, r, c, color);
        if (flips.length > 0) moves.push({ r, c, flips });
      }
    }
    return moves;
  }

  function cloneAndPlay(b, m, color) {
    const nb = b.map((row) => [...row]);
    nb[m.r][m.c] = color;
    for (const [fr, fc] of m.flips) nb[fr][fc] = color;
    return nb;
  }

  function evalBoard(b, color) {
    const opp = color === 1 ? 2 : 1;
    let score = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (b[r][c] === color) score += WEIGHTS[r][c];
        else if (b[r][c] === opp) score -= WEIGHTS[r][c];
      }
    }
    score += (getValidMoves(b, color).length - getValidMoves(b, opp).length) * 6;
    return score;
  }

  function minimax(b, depth, alpha, beta, maximizing, cpuCol) {
    const oppCol = cpuCol === 1 ? 2 : 1;
    const col = maximizing ? cpuCol : oppCol;
    const moves = getValidMoves(b, col);
    if (depth === 0 || moves.length === 0) {
      return evalBoard(b, cpuCol);
    }
    if (maximizing) {
      let best = -1e9;
      for (const m of moves) {
        const val = minimax(cloneAndPlay(b, m, col), depth - 1, alpha, beta, false, cpuCol);
        best = Math.max(best, val);
        alpha = Math.max(alpha, val);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = 1e9;
      for (const m of moves) {
        const val = minimax(cloneAndPlay(b, m, col), depth - 1, alpha, beta, true, cpuCol);
        best = Math.min(best, val);
        beta = Math.min(beta, val);
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function pickCpuMove(moves, cpuCol) {
    const level = ctx.getCpuLevel(); // 'easy' | 'normal' | 'hard' | 'insane'
    if (level === "easy") {
      return moves[Math.floor(Math.random() * moves.length)];
    }
    if (level === "normal") {
      moves.sort((a, b) => WEIGHTS[b.r][b.c] - WEIGHTS[a.r][a.c] + (Math.random() - 0.5) * 35);
      return moves[0];
    }
    if (level === "hard") {
      moves.sort((a, b) => WEIGHTS[b.r][b.c] + b.flips.length * 2 - (WEIGHTS[a.r][a.c] + a.flips.length * 2));
      return moves[0];
    }
    // Insane: 3-ply Alpha-Beta Minimax!
    let bestMove = moves[0];
    let bestVal = -1e9;
    for (const m of moves) {
      const val = minimax(cloneAndPlay(board, m, cpuCol), 2, -1e9, 1e9, false, cpuCol);
      if (val > bestVal) {
        bestVal = val;
        bestMove = m;
      }
    }
    return bestMove;
  }

  function countDiscs() {
    let c1 = 0, c2 = 0;
    for (const row of board) {
      for (const v of row) {
        if (v === 1) c1++;
        else if (v === 2) c2++;
      }
    }
    return { c1, c2 };
  }

  function applyMove(r, c, color, isRemote = false) {
    const flips = getFlips(board, r, c, color);
    if (!flips.length) return;
    busy = true;
    board[r][c] = color;
    ctx.juice.playClick();
    render();

    flips.forEach(([fr, fc], idx) => {
      ctx.onTimeout(() => {
        board[fr][fc] = color;
        ctx.juice.playPop(idx);
        render();
      }, (idx + 1) * 55);
    });

    ctx.onTimeout(() => {
      const { c1, c2 } = countDiscs();
      const myCount = myColor === 1 ? c1 : c2;
      ctx.setScore(myCount * 100);

      if (!isRemote && hasHuman) {
        ctx.sendEvent("rv_move", { r, c, color });
      }

      const nextColor = color === 1 ? 2 : 1;
      const nextMoves = getValidMoves(board, nextColor);
      const sameMoves = getValidMoves(board, color);

      if (nextMoves.length > 0) {
        turn = nextColor;
        busy = false;
        updateTurnStatus();
        render();
        maybeTriggerCPU();
      } else if (sameMoves.length > 0) {
        ctx.setStatus("No legal moves for opponent — PASS! Extra turn!");
        busy = false;
        render();
        maybeTriggerCPU();
      } else {
        const oppCount = myColor === 1 ? c2 : c1;
        const won = myCount > oppCount;
        ctx.finish({
          score: myCount * 100 + (won ? 1500 : 0),
          win: myCount === oppCount ? null : won,
          title: myCount === oppCount ? "🤝 DRAW!" : won ? "🏆 VICTORY!!" : "💥 DEFEAT...",
          message: `Final Count: Cyan ${c1} - Pink ${c2}`,
        });
      }
    }, flips.length * 55 + 110);
  }

  function maybeTriggerCPU() {
    if (!hasHuman && turn !== myColor) {
      busy = true;
      ctx.onTimeout(() => {
        const moves = getValidMoves(board, turn);
        if (!moves.length) { busy = false; return; }
        const pick = pickCpuMove(moves, turn);
        applyMove(pick.r, pick.c, turn, true);
      }, 420 / ctx.getSpeed());
    }
  }

  function updateTurnStatus() {
    if (turn === myColor) {
      ctx.setStatus(`Your Turn (${myColor === 1 ? "🔵 Cyan" : "🩷 Pink"}) — Click a highlighted square!`);
    } else {
      ctx.setStatus(hasHuman ? "Opponent is thinking..." : `CPU (${ctx.getCpuLevel().toUpperCase()}) is thinking...`);
    }
  }

  ctx.onEvent(({ event, payload }) => {
    if (event === "rv_move" && payload.color !== myColor) {
      applyMove(payload.r, payload.c, payload.color, true);
    }
  });

  function render() {
    const { c1, c2 } = countDiscs();
    c1El.textContent = c1;
    c2El.textContent = c2;

    const validSet = new Set();
    if (!busy && turn === myColor) {
      for (const m of getValidMoves(board, myColor)) {
        validSet.add(`${m.r},${m.c}`);
      }
    }

    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = board[r][c];
        const can = validSet.has(`${r},${c}`);
        const cell = document.createElement("button");
        cell.style.cssText = `
          aspect-ratio:1/1;border-radius:8px;background:#101738;
          border:1px solid ${can ? "rgba(0,245,212,0.5)" : "rgba(255,255,255,0.07)"};
          display:flex;align-items:center;justify-content:center;
          cursor:${can ? "pointer" : "default"};position:relative;
        `;
        if (v !== 0) {
          const disc = document.createElement("div");
          const col = v === 1 ? "#00f5d4" : "#ff2a85";
          disc.style.cssText = `
            width:78%;height:78%;border-radius:50%;
            background:radial-gradient(circle at 32% 30%, #fff, ${col} 62%);
            box-shadow:0 0 12px ${col};
          `;
          cell.appendChild(disc);
        } else if (can) {
          // Subtle dot only — NO numbers spoiling flip counts!
          const dot = document.createElement("div");
          dot.style.cssText = `
            width:24%;height:24%;border-radius:50%;
            background:rgba(0,245,212,0.55);box-shadow:0 0 8px rgba(0,245,212,0.6);
          `;
          cell.appendChild(dot);
          cell.addEventListener("click", () => {
            if (!busy && turn === myColor) applyMove(r, c, myColor, false);
          });
        }
        boardEl.appendChild(cell);
      }
    }
  }

  updateTurnStatus();
  render();
}
