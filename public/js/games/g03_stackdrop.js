// GAME 03: STACK DROP (Tetris-style Battle with HOLD Piece, Ghost, 7-Bag Seed & Garbage Lines)

const COLS = 10;
const ROWS = 20;
const CELL = 24;

const SHAPES = [
  { id: 0, color: "#00f5d4", m: [[1, 1, 1, 1]] }, // I
  { id: 1, color: "#fee440", m: [[1, 1], [1, 1]] }, // O
  { id: 2, color: "#9b5de5", m: [[0, 1, 0], [1, 1, 1]] }, // T
  { id: 3, color: "#38b000", m: [[0, 1, 1], [1, 1, 0]] }, // S
  { id: 4, color: "#ff2a85", m: [[1, 1, 0], [0, 1, 1]] }, // Z
  { id: 5, color: "#00bbf9", m: [[1, 0, 0], [1, 1, 1]] }, // J
  { id: 6, color: "#ff6b35", m: [[0, 0, 1], [1, 1, 1]] }, // L
];

export default function mount(root, ctx) {
  let board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  let bag = [];
  let cur = null;
  let nextPiece = null;
  let holdId = null;
  let canHold = true;
  let linesCleared = 0;
  let baseDropMs = 680;
  let lastDrop = performance.now();
  let running = true;
  let pendingGarbage = 0;

  root.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;justify-content:center;">
      <!-- Left: HOLD Box -->
      <div style="display:flex;flex-direction:column;gap:8px;min-width:110px;">
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid var(--border-glass);text-align:center;">
          <div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:6px;">HOLD (C / Shift)</div>
          <canvas id="sd-hold" width="96" height="68"></canvas>
        </div>
        <button class="btn btn-neon-pink btn-sm" id="sd-hold-btn">⇄ HOLD</button>
      </div>

      <!-- Center: Main Board -->
      <canvas id="sd-canvas" class="g-canvas" width="${COLS * CELL}" height="${ROWS * CELL}"></canvas>

      <!-- Right: NEXT & Touch Controls -->
      <div style="display:flex;flex-direction:column;gap:10px;min-width:130px;">
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid var(--border-glass);text-align:center;">
          <div style="font-size:0.72rem;color:var(--text-dim);margin-bottom:6px;">NEXT</div>
          <canvas id="sd-next" width="96" height="68"></canvas>
        </div>
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.04);font-size:0.85rem;">
          <div>LINES: <strong id="sd-lines" style="color:var(--cyan)">0</strong></div>
          <div>GARBAGE: <strong id="sd-garb" style="color:var(--pink)">0</strong></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,44px);gap:6px;justify-content:center;">
          <button class="btn btn-outline btn-sm" data-act="left">◀</button>
          <button class="btn btn-outline btn-sm" data-act="rot">⟳</button>
          <button class="btn btn-outline btn-sm" data-act="right">▶</button>
          <button class="btn btn-outline btn-sm" data-act="down">▼</button>
          <button class="btn btn-neon-cyan btn-sm" style="grid-column:span 2" data-act="drop">⚡DROP</button>
        </div>
      </div>
    </div>
  `;

  const canvas = root.querySelector("#sd-canvas");
  const g = canvas.getContext("2d");
  const nextCanvas = root.querySelector("#sd-next");
  const ng = nextCanvas.getContext("2d");
  const holdCanvas = root.querySelector("#sd-hold");
  const hg = holdCanvas.getContext("2d");
  const linesEl = root.querySelector("#sd-lines");
  const garbEl = root.querySelector("#sd-garb");

  function makePieceFromId(id) {
    const tpl = SHAPES[id];
    return {
      id: tpl.id,
      color: tpl.color,
      m: tpl.m.map((r) => [...r]),
      x: Math.floor((COLS - tpl.m[0].length) / 2),
      y: 0,
    };
  }

  function pullBag() {
    if (!bag.length) {
      bag = ctx.rng.shuffle([0, 1, 2, 3, 4, 5, 6]);
    }
    return makePieceFromId(bag.pop());
  }

  function collide(px, py, mat) {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const nx = px + c, ny = py + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function rotate(mat) {
    const rows = mat.length, cols = mat[0].length;
    const out = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        out[c][rows - 1 - r] = mat[r][c];
      }
    }
    return out;
  }

  function drawMini(ctx2d, cv, piece, dimmed = false) {
    ctx2d.clearRect(0, 0, cv.width, cv.height);
    if (!piece) return;
    const s = 17;
    const ox = (cv.width - piece.m[0].length * s) / 2;
    const oy = (cv.height - piece.m.length * s) / 2;
    ctx2d.fillStyle = dimmed ? "#5c6784" : piece.color;
    for (let r = 0; r < piece.m.length; r++) {
      for (let c = 0; c < piece.m[r].length; c++) {
        if (piece.m[r][c]) {
          ctx2d.fillRect(ox + c * s + 1, oy + r * s + 1, s - 2, s - 2);
        }
      }
    }
  }

  function holdCurrent() {
    if (!running || !cur || !canHold) {
      if (!canHold) ctx.juice.playWarning();
      return;
    }
    canHold = false;
    ctx.juice.playPop(5);
    const currentId = cur.id;
    if (holdId === null) {
      holdId = currentId;
      cur = nextPiece || pullBag();
      nextPiece = pullBag();
      drawMini(ng, nextCanvas, nextPiece);
    } else {
      const prevHold = holdId;
      holdId = currentId;
      cur = makePieceFromId(prevHold);
    }
    drawMini(hg, holdCanvas, makePieceFromId(holdId), true);
    lastDrop = performance.now();
  }

  function spawn() {
    canHold = true;
    if (holdId !== null) {
      drawMini(hg, holdCanvas, makePieceFromId(holdId), false);
    }
    if (pendingGarbage > 0) {
      const hole = Math.floor(Math.random() * COLS);
      for (let i = 0; i < pendingGarbage; i++) {
        board.shift();
        const row = Array(COLS).fill("#4a527a");
        row[hole] = null;
        board.push(row);
      }
      pendingGarbage = 0;
      garbEl.textContent = "0";
    }
    cur = nextPiece || pullBag();
    nextPiece = pullBag();
    drawMini(ng, nextCanvas, nextPiece);
    if (collide(cur.x, cur.y, cur.m)) {
      running = false;
      ctx.finish({
        score: ctx.getScore(),
        win: ctx.isOnline ? false : null,
        message: `Cleared ${linesCleared} lines!`,
      });
    }
  }

  function lockPiece() {
    for (let r = 0; r < cur.m.length; r++) {
      for (let c = 0; c < cur.m[r].length; c++) {
        if (cur.m[r][c] && cur.y + r >= 0) {
          board[cur.y + r][cur.x + c] = cur.color;
        }
      }
    }

    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((cell) => cell !== null)) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }

    const rect = canvas.getBoundingClientRect();
    if (cleared > 0) {
      linesCleared += cleared;
      linesEl.textContent = linesCleared;
      baseDropMs = Math.max(150, 680 - Math.floor(linesCleared / 5) * 42);
      const table = [0, 150, 400, 900, 1800];
      const pts = table[cleared] || cleared * 500;
      const label = cleared === 4 ? `⚡ QUAD CLEAR! +${pts}` : `${cleared} LINES! +${pts}`;
      ctx.addScore(pts, rect.left + rect.width / 2, rect.top + rect.height / 2, label);
      ctx.juice.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
        count: cleared * 14,
        color: cleared === 4 ? "#fee440" : "#00f5d4",
      });
      if (cleared >= 2) {
        ctx.juice.shake(cleared >= 4 ? "heavy" : "light");
        ctx.sendAttack(cleared === 4 ? 4 : cleared - 1, "Garbage Lines");
      }
    } else {
      ctx.juice.playClick();
    }
    spawn();
  }

  function tryMove(dx, dy) {
    if (!running || !cur) return false;
    if (!collide(cur.x + dx, cur.y + dy, cur.m)) {
      cur.x += dx;
      cur.y += dy;
      return true;
    }
    return false;
  }

  function tryRotate() {
    if (!running || !cur) return;
    const rot = rotate(cur.m);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collide(cur.x + kick, cur.y, rot)) {
        cur.x += kick;
        cur.m = rot;
        ctx.juice.playPop(3);
        return;
      }
    }
  }

  function hardDrop() {
    if (!running || !cur) return;
    let dist = 0;
    while (!collide(cur.x, cur.y + 1, cur.m)) {
      cur.y++;
      dist++;
    }
    ctx.setScore(ctx.getScore() + dist * 2);
    lockPiece();
  }

  function draw() {
    g.fillStyle = "#070a19";
    g.fillRect(0, 0, canvas.width, canvas.height);

    g.strokeStyle = "rgba(255,255,255,0.04)";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        g.strokeRect(c * CELL, r * CELL, CELL, CELL);
        if (board[r][c]) {
          g.fillStyle = board[r][c];
          g.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        }
      }
    }

    if (cur) {
      let gy = cur.y;
      while (!collide(cur.x, gy + 1, cur.m)) gy++;
      g.strokeStyle = cur.color;
      g.globalAlpha = 0.35;
      for (let r = 0; r < cur.m.length; r++) {
        for (let c = 0; c < cur.m[r].length; c++) {
          if (cur.m[r][c]) {
            g.strokeRect((cur.x + c) * CELL + 2, (gy + r) * CELL + 2, CELL - 4, CELL - 4);
          }
        }
      }
      g.globalAlpha = 1;

      g.fillStyle = cur.color;
      g.shadowColor = cur.color;
      g.shadowBlur = 10;
      for (let r = 0; r < cur.m.length; r++) {
        for (let c = 0; c < cur.m[r].length; c++) {
          if (cur.m[r][c]) {
            g.fillRect((cur.x + c) * CELL + 1, (cur.y + r) * CELL + 1, CELL - 2, CELL - 2);
          }
        }
      }
      g.shadowBlur = 0;
    }
  }

  ctx.onAttack((msg) => {
    pendingGarbage = Math.min(10, pendingGarbage + (msg.power || 1));
    garbEl.textContent = pendingGarbage;
  });

  ctx.onKeyDown((e) => {
    if (!running) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); tryMove(-1, 0); }
    else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); tryMove(1, 0); }
    else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      if (tryMove(0, 1)) ctx.setScore(ctx.getScore() + 1);
    } else if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "KeyZ") {
      e.preventDefault();
      tryRotate();
    } else if (e.code === "KeyC" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      e.preventDefault();
      holdCurrent();
    } else if (e.code === "Space") {
      e.preventDefault();
      hardDrop();
    }
  });

  root.querySelector("#sd-hold-btn").addEventListener("click", holdCurrent);

  root.querySelectorAll("[data-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = btn.dataset.act;
      if (a === "left") tryMove(-1, 0);
      else if (a === "right") tryMove(1, 0);
      else if (a === "rot") tryRotate();
      else if (a === "down") tryMove(0, 1);
      else if (a === "drop") hardDrop();
    });
  });

  let raf;
  function loop(now) {
    if (!running) return;
    const effectiveInterval = baseDropMs / ctx.getSpeed();
    if (now - lastDrop > effectiveInterval) {
      lastDrop = now;
      if (!tryMove(0, 1)) lockPiece();
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  ctx.setStatus("Press C or Shift to HOLD pieces! Clear 2+ lines to send Garbage Rows!");
  spawn();
  raf = requestAnimationFrame(loop);

  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
