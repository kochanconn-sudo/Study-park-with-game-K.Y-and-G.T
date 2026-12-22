// GAME 18: MEMORY BATTLE (Combo Extra-Turn Concentration - Live Online Flip Sync + 4-Tier Memory CPU!)

const ICONS = ["🚀", "💎", "⚡", "🍉", "🎸", "🐉", "👑", "🌈", "🔥", "👾"];

export default function mount(root, ctx) {
  const hasHuman = ctx.isOnline && ctx.opponents.length > 0;
  const turnOrder = hasHuman
    ? [...ctx.players].map((p) => p.id).sort()
    : [ctx.playerId, "CPU"];
  let turnIdx = 0;

  const deck = ctx.rng.shuffle([...ICONS, ...ICONS]).map((icon, idx) => ({
    idx,
    icon,
    open: false,
    matchedBy: null,
  }));

  let picked = [];
  let locked = false;
  let streak = 0;
  let myPairs = 0;
  let cpuPairs = 0;
  const cpuMemory = new Map();

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;max-width:480px;">
      <div class="g-toolbar">
        <span>YOUR PAIRS: <strong id="mm-me" style="color:var(--cyan);font-family:var(--font-display)">0</strong></span>
        ${!hasHuman ? `<span> vs CPU: <strong id="mm-cpu" style="color:var(--pink)">0</strong></span>` : ""}
        <span>· Match a pair to keep your turn!</span>
      </div>
      <div id="mm-grid" style="
        width:100%;display:grid;grid-template-columns:repeat(5,1fr);gap:9px;
        padding:12px;border-radius:18px;background:#090d22;border:2px solid rgba(155,93,229,0.4);
      "></div>
    </div>
  `;

  const gridEl = root.querySelector("#mm-grid");
  const meEl = root.querySelector("#mm-me");
  const cpuEl = root.querySelector("#mm-cpu");

  function currentActor() {
    return turnOrder[turnIdx % turnOrder.length];
  }

  function isMyTurn() {
    return currentActor() === ctx.playerId;
  }

  function rememberCard(idx) {
    const ic = deck[idx].icon;
    if (!cpuMemory.has(ic)) cpuMemory.set(ic, new Set());
    cpuMemory.get(ic).add(idx);
  }

  function flipCard(idx, isRemote = false) {
    const card = deck[idx];
    if (locked || card.open || card.matchedBy || picked.includes(idx)) return;

    card.open = true;
    picked.push(idx);
    rememberCard(idx);
    ctx.juice.playClick();
    render();

    if (!isRemote && hasHuman) {
      ctx.sendEvent("mm_flip", { idx });
    }

    if (picked.length === 2) {
      locked = true;
      const [a, b] = picked;
      if (deck[a].icon === deck[b].icon) {
        const actor = currentActor();
        deck[a].matchedBy = actor;
        deck[b].matchedBy = actor;
        picked = [];
        locked = false;

        if (actor === ctx.playerId) {
          myPairs++;
          streak++;
          meEl.textContent = myPairs;
          const pts = 300 * streak;
          const rect = gridEl.getBoundingClientRect();
          ctx.addScore(pts, rect.left + rect.width / 2, rect.top + rect.height / 2, `🃏 PAIR x${streak}! +${pts}`);
          ctx.juice.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { count: 24, color: "#00f5d4" });
        } else if (actor === "CPU") {
          cpuPairs++;
          if (cpuEl) cpuEl.textContent = cpuPairs;
          ctx.juice.playPop(2);
        }

        render();
        if (deck.every((c) => c.matchedBy !== null)) {
          finishMatch();
          return;
        }
        updateStatus();
        if (currentActor() === "CPU") ctx.onTimeout(cpuTurn, 620 / ctx.getSpeed());
      } else {
        if (isMyTurn()) streak = 0;
        ctx.onTimeout(() => {
          deck[a].open = false;
          deck[b].open = false;
          picked = [];
          turnIdx++;
          locked = false;
          updateStatus();
          render();
          if (currentActor() === "CPU") ctx.onTimeout(cpuTurn, 520 / ctx.getSpeed());
        }, 850 / ctx.getSpeed());
      }
    }
  }

  function cpuTurn() {
    if (deck.every((c) => c.matchedBy !== null)) return;
    const available = deck.filter((c) => !c.matchedBy && !c.open);
    if (available.length < 2) return;

    const lvl = ctx.getCpuLevel();
    const recallProb = lvl === "easy" ? 0.2 : lvl === "normal" ? 0.55 : lvl === "hard" ? 0.85 : 1.0;

    let pairToPick = null;
    if (Math.random() < recallProb) {
      for (const [, set] of cpuMemory.entries()) {
        const valid = [...set].filter((i) => !deck[i].matchedBy);
        if (valid.length >= 2) {
          pairToPick = valid.slice(0, 2);
          break;
        }
      }
    }

    const first = pairToPick ? pairToPick[0] : available[Math.floor(Math.random() * available.length)].idx;
    flipCard(first, true);

    ctx.onTimeout(() => {
      let second = pairToPick ? pairToPick[1] : null;
      if (second === null) {
        const known = [...(cpuMemory.get(deck[first].icon) || [])].find((i) => i !== first && !deck[i].matchedBy);
        if (known !== undefined && Math.random() < recallProb) {
          second = known;
        } else {
          const rem = deck.filter((c) => !c.matchedBy && !c.open && c.idx !== first);
          second = rem[Math.floor(Math.random() * rem.length)].idx;
        }
      }
      flipCard(second, true);
    }, 580 / ctx.getSpeed());
  }

  ctx.onEvent(({ event, payload }) => {
    if (event === "mm_flip" && !isMyTurn()) {
      flipCard(payload.idx, true);
    }
  });

  function updateStatus() {
    if (isMyTurn()) {
      ctx.setStatus("Your Turn! Match a pair for an extra turn & combo bonus!");
    } else if (currentActor() === "CPU") {
      ctx.setStatus(`CPU (${ctx.getCpuLevel().toUpperCase()}) is flipping cards — memorize them!`);
    } else {
      const p = ctx.players.find((x) => x.id === currentActor());
      ctx.setStatus(`${p?.name || "Opponent"}'s Turn — watch what they flip!`);
    }
  }

  function finishMatch() {
    const won = hasHuman ? null : myPairs >= cpuPairs;
    ctx.finish({
      score: ctx.getScore() + myPairs * 100,
      win: won,
      message: hasHuman ? `Collected ${myPairs} Pairs!` : `You: ${myPairs} Pairs vs CPU: ${cpuPairs} Pairs!`,
    });
  }

  function render() {
    gridEl.innerHTML = "";
    for (const c of deck) {
      const shown = c.open || c.matchedBy !== null;
      const isMine = c.matchedBy === ctx.playerId;
      const btn = document.createElement("button");
      btn.style.cssText = `
        aspect-ratio:3/4;border-radius:12px;font-size:1.75rem;
        cursor:${!shown && isMyTurn() && !locked ? "pointer" : "default"};
        border:2px solid ${
          c.matchedBy ? (isMine ? "#00f5d4" : "#ff2a85") : shown ? "#fee440" : "rgba(0,245,212,0.28)"
        };
        background:${
          shown ? "rgba(22,29,64,0.95)" : "linear-gradient(135deg,#19224d,#101533)"
        };
        opacity:${c.matchedBy ? "0.68" : "1"};
        box-shadow:${shown ? "0 0 14px rgba(0,245,212,0.3)" : "none"};
        transition:transform 0.15s;
      `;
      btn.textContent = shown ? c.icon : "❔";
      btn.addEventListener("click", () => {
        if (isMyTurn() && !locked) flipCard(c.idx, false);
      });
      gridEl.appendChild(btn);
    }
  }

  updateStatus();
  render();
}
