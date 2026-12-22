// GAME 20: DRAW & GUESS (32 Illustrated Prompts + Sudden-Death "Guess Before Sketch Finishes!" Rule!)

const W = 440;
const H = 310;

// 32 Rich Vector Sketch Prompts (all recognizable English words!)
const PROMPTS = [
  { word: "APPLE", color: "#ff2a85", paths: [[[220,120],[170,100],[135,145],[145,215],[190,255],[220,245],[250,255],[295,215],[305,145],[270,100],[220,120]], [[220,120],[225,75]], [[225,88],[265,75],[248,105],[225,88]]] },
  { word: "ROCKET", color: "#00f5d4", paths: [[[220,55],[185,120],[185,215],[255,215],[255,120],[220,55]], [[185,185],[150,235],[185,215]], [[255,185],[290,235],[255,215]], [[205,140],[235,140],[235,170],[205,170],[205,140]], [[200,215],[220,275],[240,215]]] },
  { word: "CAT", color: "#fee440", paths: [[[155,140],[145,78],[190,115],[250,115],[295,78],[285,140],[295,205],[255,245],[185,245],[145,205],[155,140]], [[182,165],[196,165]], [[244,165],[258,165]], [[214,190],[226,190],[220,202],[214,190]], [[115,180],[165,188]], [[115,202],[165,198]], [[275,188],[325,180]], [[275,198],[325,202]]] },
  { word: "MOUNTAIN", color: "#00bbf9", paths: [[[60,255],[170,100],[225,165],[275,115],[380,255],[60,255]], [[143,138],[170,155],[192,132]], [[320,70],[340,60],[352,80],[338,98],[318,90],[320,70]]] },
  { word: "DIAMOND", color: "#72efdd", paths: [[[160,95],[280,95],[330,150],[220,265],[110,150],[160,95]], [[110,150],[330,150]], [[160,95],[185,150],[220,265],[255,150],[280,95]]] },
  { word: "HOUSE", color: "#ff6b35", paths: [[[120,155],[220,70],[320,155]], [[145,155],[145,255],[295,255],[295,155],[145,155]], [[205,255],[205,195],[235,195],[235,255]], [[162,175],[188,175],[188,200],[162,200],[162,175]], [[265,105],[265,75],[285,75],[285,125]]] },
  { word: "GUITAR", color: "#9b5de5", paths: [[[175,215],[150,195],[155,165],[175,155],[165,130],[185,115],[205,130],[200,155],[220,175],[215,215],[175,215]], [[195,122],[285,65],[298,78],[205,135]], [[178,185],[195,185]]] },
  { word: "CROWN", color: "#fee440", paths: [[[110,230],[95,115],[170,175],[220,95],[270,175],[345,115],[330,230],[110,230]], [[110,248],[330,248]], [[220,78],[225,85],[215,85],[220,78]]] },
  { word: "PIZZA", color: "#ff6b35", paths: [[[125,95],[315,95],[220,268],[125,95]], [[132,112],[308,112]], [[195,145],[210,145],[210,160],[195,160],[195,145]], [[235,170],[250,170],[250,185],[235,185],[235,170]], [[210,205],[225,205],[225,220],[210,220],[210,205]]] },
  { word: "FISH", color: "#00bbf9", paths: [[[115,165],[175,110],[260,115],[305,165],[260,215],[175,220],[115,165]], [[305,165],[355,120],[345,165],[355,210],[305,165]], [[155,152],[163,152]], [[195,135],[210,165],[195,195]]] },
  { word: "TREE", color: "#38b000", paths: [[[202,265],[202,185],[238,185],[238,265]], [[220,65],[145,140],[178,140],[130,190],[310,190],[262,140],[295,140],[220,65]]] },
  { word: "SUN", color: "#fee440", paths: [[[220,110],[258,125],[275,165],[258,202],[220,218],[182,202],[165,165],[182,125],[220,110]], [[220,55],[220,90]], [[220,240],[220,275]], [[110,165],[145,165]], [[295,165],[330,165]], [[145,90],[170,115]], [[270,215],[295,240]], [[295,90],[270,115]], [[170,215],[145,240]]] },
  { word: "MOON", color: "#fee440", paths: [[[245,70],[185,95],[155,155],[180,225],[245,255],[295,235],[245,220],[215,165],[225,110],[275,85],[245,70]]] },
  { word: "STAR", color: "#fee440", paths: [[[220,60],[248,132],[325,135],[265,182],[285,258],[220,212],[155,258],[175,182],[115,135],[192,132],[220,60]]] },
  { word: "HEART", color: "#ff2a85", paths: [[[220,115],[190,78],[140,85],[120,130],[145,188],[220,258],[295,188],[320,130],[300,85],[250,78],[220,115]]] },
  { word: "UMBRELLA", color: "#f15bb5", paths: [[[110,165],[145,100],[220,80],[295,100],[330,165],[275,155],[220,165],[165,155],[110,165]], [[220,80],[220,62]], [[220,165],[220,245],[202,262],[188,248]]] },
  { word: "GLASSES", color: "#00f5d4", paths: [[[110,145],[190,145],[190,200],[110,200],[110,145]], [[250,145],[330,145],[330,200],[250,200],[250,145]], [[190,168],[250,168]], [[110,155],[80,135]], [[330,155],[360,135]]] },
  { word: "ICE CREAM", color: "#ff7ab5", paths: [[[175,155],[265,155],[220,268],[175,155]], [[170,155],[165,115],[195,90],[245,90],[275,115],[270,155]], [[215,90],[225,68],[238,80],[222,90]]] },
  { word: "MUSHROOM", color: "#ff2a85", paths: [[[115,165],[135,95],[220,72],[305,95],[325,165],[115,165]], [[185,165],[180,250],[260,250],[255,165]], [[170,120],[188,120],[188,138],[170,138],[170,120]], [[245,110],[265,110],[265,130],[245,130],[245,110]]] },
  { word: "GHOST", color: "#ffffff", paths: [[[150,245],[150,130],[180,85],[220,75],[260,85],[290,130],[290,245],[265,222],[242,245],[220,222],[198,245],[175,222],[150,245]], [[190,135],[202,135],[202,150],[190,150]], [[238,135],[250,135],[250,150],[238,150]]] },
  { word: "LIGHTNING", color: "#fee440", paths: [[[245,55],[155,168],[218,168],[182,272],[288,145],[222,145],[245,55]]] },
  { word: "BUTTERFLY", color: "#f15bb5", paths: [[[220,95],[220,235]], [[220,130],[140,75],[115,135],[165,168],[220,165]], [[220,165],[145,185],[155,240],[220,205]], [[220,130],[300,75],[325,135],[275,168],[220,165]], [[220,165],[295,185],[285,240],[220,205]], [[220,95],[198,68]], [[220,95],[242,68]]] },
  { word: "ANCHOR", color: "#00bbf9", paths: [[[220,95],[220,245]], [[182,130],[258,130]], [[205,72],[235,72],[235,95],[205,95],[205,72]], [[135,190],[165,240],[220,255],[275,240],[305,190]], [[125,205],[135,185],[152,198]], [[288,198],[305,185],[315,205]]] },
  { word: "KEY", color: "#fee440", paths: [[[145,125],[185,125],[202,155],[185,188],[145,188],[128,155],[145,125]], [[202,155],[325,155],[325,192]], [[292,155],[292,185]]] },
  { word: "CLOCK", color: "#00f5d4", paths: [[[220,75],[285,100],[310,165],[285,230],[220,255],[155,230],[130,165],[155,100],[220,75]], [[220,165],[220,108]], [[220,165],[265,185]]] },
  { word: "CAMERA", color: "#00bbf9", paths: [[[115,115],[165,115],[180,92],[260,92],[275,115],[325,115],[325,235],[115,235],[115,115]], [[220,132],[252,148],[258,180],[242,208],[198,208],[182,180],[188,148],[220,132]], [[285,135],[305,135]]] },
  { word: "SAILBOAT", color: "#00f5d4", paths: [[[120,215],[320,215],[285,255],[155,255],[120,215]], [[220,215],[220,68]], [[220,72],[142,195],[220,195]], [[220,88],[292,195],[220,195]]] },
  { word: "AIRPLANE", color: "#72efdd", paths: [[[95,170],[205,152],[325,135],[342,148],[325,165],[215,182],[95,170]], [[205,155],[165,80],[195,80],[245,150]], [[215,180],[180,255],[210,255],[252,176]], [[105,168],[85,130],[115,135]]] },
  { word: "CACTUS", color: "#38b000", paths: [[[198,260],[198,95],[220,80],[242,95],[242,260]], [[198,175],[150,175],[150,125],[170,125],[170,155],[198,155]], [[242,195],[292,195],[292,135],[272,135],[272,175],[242,175]]] },
  { word: "SWORD", color: "#00f5d4", paths: [[[295,68],[312,68],[312,85],[188,210],[170,192],[295,68]], [[152,172],[208,228]], [[170,210],[135,245],[148,258],[182,222]]] },
  { word: "SNOWMAN", color: "#ffffff", paths: [[[220,75],[248,90],[248,122],[220,138],[192,122],[192,90],[220,75]], [[220,138],[270,162],[275,220],[220,258],[165,220],[170,162],[220,138]], [[220,108],[252,114],[220,116]], [[170,170],[120,145]], [[270,170],[320,145]]] },
  { word: "CUPCAKE", color: "#f15bb5", paths: [[[160,165],[280,165],[260,250],[180,250],[160,165]], [[150,165],[145,130],[178,112],[220,98],[262,112],[295,130],[290,165]], [[220,72],[232,85],[220,98],[208,85],[220,72]]] },
];

export default function mount(root, ctx) {
  const hasHuman = ctx.isOnline && ctx.opponents.length > 0;
  const allWords = PROMPTS.map((p) => p.word);

  let stage = 0;
  let brushColor = "#00f5d4";
  let brushSize = 4;
  let drawing = false;
  let lastPt = null;
  let currentPrompt = null;
  let isDrawer = false;
  let answeredThisStage = false;
  let progressPct = 0;
  let aiDrawTimer = null;
  let onlineTickTimer = null;
  let running = true;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:520px;">
      <div class="g-toolbar" style="justify-content:space-between;width:100%;">
        <span>STREAK: <strong id="dg-round" style="color:var(--cyan);font-family:var(--font-display)">#1</strong></span>
        <span id="dg-prompt-badge" style="font-weight:800;color:var(--yellow);">Get Ready...</span>
      </div>

      <!-- Sudden-Death Sketch Completion Gauge -->
      <div style="width:100%;">
        <div style="display:flex;justify-content:space-between;font-size:0.75rem;font-weight:800;margin-bottom:3px;">
          <span style="color:var(--pink);">⚠️ ANSWER BEFORE SKETCH HITS 100% OR GAME OVER!</span>
          <span id="dg-pct" style="font-family:var(--font-display);color:var(--yellow);">0%</span>
        </div>
        <div style="height:10px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;border:1px solid rgba(255,42,133,0.4);">
          <div id="dg-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#00f5d4,#fee440,#ff2a85);transition:width 0.08s;"></div>
        </div>
      </div>

      <canvas id="dg-pad" class="g-canvas" width="${W}" height="${H}" style="cursor:crosshair;"></canvas>

      <div id="dg-palette" class="g-toolbar hidden">
        ${["#00f5d4", "#ff2a85", "#fee440", "#ffffff", "#ff6b35", "#38b000"]
          .map((c) => `<button data-col="${c}" style="width:28px;height:28px;border-radius:50%;background:${c};border:2px solid #fff;cursor:pointer;"></button>`)
          .join("")}
        <button class="btn btn-outline btn-sm" id="dg-clear">🗑 Clear</button>
      </div>

      <div id="dg-choices" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;width:100%;"></div>
    </div>
  `;

  const canvas = root.querySelector("#dg-pad");
  const g = canvas.getContext("2d");
  const roundEl = root.querySelector("#dg-round");
  const badgeEl = root.querySelector("#dg-prompt-badge");
  const paletteEl = root.querySelector("#dg-palette");
  const choicesEl = root.querySelector("#dg-choices");
  const barEl = root.querySelector("#dg-bar");
  const pctEl = root.querySelector("#dg-pct");

  let deck = ctx.rng.shuffle(PROMPTS);

  function clearPad() {
    g.fillStyle = "#070a19";
    g.fillRect(0, 0, W, H);
  }

  function updateGauge(pct) {
    progressPct = Math.min(100, Math.max(0, pct));
    barEl.style.width = `${progressPct}%`;
    pctEl.textContent = `${Math.round(progressPct)}%`;
  }

  function triggerSuddenDeathGameOver() {
    if (!running || answeredThisStage) return;
    running = false;
    clearInterval(aiDrawTimer);
    clearInterval(onlineTickTimer);
    ctx.juice.playExplosion();
    ctx.juice.shake("heavy");
    ctx.finish({
      score: ctx.getScore(),
      win: false,
      title: "💥 SKETCH FINISHED — GAME OVER!",
      message: `The drawing was "${currentPrompt.word}"! You survived ${stage - 1} sketches in a row.`,
    });
  }

  function strokeLine(x1, y1, x2, y2, color, size) {
    g.strokeStyle = color;
    g.lineWidth = size;
    g.lineCap = "round";
    g.shadowColor = color;
    g.shadowBlur = 6;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    g.shadowBlur = 0;
  }

  function nextStage() {
    if (!running) return;
    clearInterval(aiDrawTimer);
    clearInterval(onlineTickTimer);
    stage++;
    if (deck.length === 0) deck = ctx.rng.shuffle(PROMPTS);
    currentPrompt = deck.pop();

    clearPad();
    answeredThisStage = false;
    updateGauge(0);
    roundEl.textContent = `#${stage}`;

    if (hasHuman) {
      const sortedIds = [...ctx.players].map((p) => p.id).sort();
      const drawerId = sortedIds[(stage - 1) % sortedIds.length];
      isDrawer = drawerId === ctx.playerId;
      const drawerObj = ctx.players.find((p) => p.id === drawerId);

      if (isDrawer) {
        badgeEl.textContent = `🎨 DRAW THIS: "${currentPrompt.word}"`;
        paletteEl.classList.remove("hidden");
        choicesEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--text-dim);font-size:0.85rem;">Draw "${currentPrompt.word}" quickly! Guessers must answer before the bar hits 100%!</div>`;
        ctx.setStatus(`Draw "${currentPrompt.word}" — no letters allowed!`);
      } else {
        badgeEl.textContent = `👀 ${drawerObj?.name || "Artist"} is drawing!`;
        paletteEl.classList.add("hidden");
        buildChoices();
        ctx.setStatus("Guess BEFORE the progress bar reaches 100% or you're eliminated!");
      }

      onlineTickTimer = setInterval(() => {
        if (!running) return;
        updateGauge(progressPct + 0.5 * ctx.getSpeed());
        if (progressPct >= 100) {
          if (!isDrawer && !answeredThisStage) {
            triggerSuddenDeathGameOver();
          } else if (isDrawer && ctx.isHost) {
            ctx.sendEvent("dg_next", {}, true);
          }
        }
      }, 100);
    } else {
      isDrawer = false;
      badgeEl.textContent = "🤖 AI Artist Sketching — Beat the Brush!";
      paletteEl.classList.add("hidden");
      buildChoices();
      startAIArtist(currentPrompt);
      ctx.setStatus("Guess BEFORE the AI finishes drawing (100%)! Wrong guesses advance the brush!");
    }
  }

  function buildChoices() {
    // 6 choices so players really have to recognize the drawing!
    const distractors = ctx.rng
      .shuffle(allWords.filter((w) => w !== currentPrompt.word))
      .slice(0, 5);
    const opts = ctx.rng.shuffle([currentPrompt.word, ...distractors]);
    choicesEl.innerHTML = opts
      .map(
        (w) => `<button class="btn btn-outline" style="padding:10px 6px;font-size:0.88rem;" data-ans="${w}">${w}</button>`
      )
      .join("");

    choicesEl.querySelectorAll("[data-ans]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        if (!running || answeredThisStage) return;
        const pick = btn.dataset.ans;
        if (pick === currentPrompt.word) {
          answeredThisStage = true;
          clearInterval(aiDrawTimer);
          const remainBonus = Math.round((100 - progressPct) * 8);
          const pts = 250 + remainBonus;
          btn.className = "btn btn-primary-glow";
          ctx.addScore(pts, ev.clientX, ev.clientY, `🎉 ${pick}! +${pts}`);
          ctx.juice.burst(ev.clientX, ev.clientY, { count: 32, color: "#00f5d4" });
          if (hasHuman) {
            ctx.sendEvent("dg_correct", { stage, pts });
          } else {
            ctx.onTimeout(nextStage, 750);
          }
        } else {
          // Wrong guess penalty: fast-forwards progress by +22%!
          btn.style.opacity = "0.3";
          btn.disabled = true;
          ctx.juice.playWarning();
          ctx.juice.shake("light");
          advanceAISegments(22);
        }
      });
    });
  }

  let currentSegments = [];
  let segIdx = 0;

  function advanceAISegments(percentJump) {
    if (!currentSegments.length) return;
    const jumpCount = Math.ceil((percentJump / 100) * currentSegments.length);
    for (let k = 0; k < jumpCount && segIdx < currentSegments.length; k++) {
      const [x1, y1, x2, y2] = currentSegments[segIdx++];
      strokeLine(x1, y1, x2, y2, currentPrompt.color, 4);
    }
    updateGauge((segIdx / currentSegments.length) * 100);
    if (segIdx >= currentSegments.length) {
      triggerSuddenDeathGameOver();
    }
  }

  function startAIArtist(prompt) {
    currentSegments = [];
    segIdx = 0;
    for (const path of prompt.paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const [x1, y1] = path[i];
        const [x2, y2] = path[i + 1];
        const steps = 10;
        for (let s = 0; s < steps; s++) {
          currentSegments.push([
            x1 + ((x2 - x1) * s) / steps,
            y1 + ((y2 - y1) * s) / steps,
            x1 + ((x2 - x1) * (s + 1)) / steps,
            y1 + ((y2 - y1) * (s + 1)) / steps,
          ]);
        }
      }
    }
    // Gradually speeds up each stage + respects global Game Speed!
    const baseDelay = Math.max(24, 72 - stage * 2.5);
    const intervalMs = Math.round(baseDelay / ctx.getSpeed());

    aiDrawTimer = setInterval(() => {
      if (!running || answeredThisStage) {
        clearInterval(aiDrawTimer);
        return;
      }
      if (segIdx >= currentSegments.length) {
        clearInterval(aiDrawTimer);
        updateGauge(100);
        triggerSuddenDeathGameOver();
        return;
      }
      const [x1, y1, x2, y2] = currentSegments[segIdx++];
      strokeLine(x1, y1, x2, y2, prompt.color, 4);
      updateGauge((segIdx / currentSegments.length) * 100);
    }, intervalMs);
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * W, ((e.clientY - rect.top) / rect.height) * H];
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!isDrawer) return;
    drawing = true;
    lastPt = getPos(e);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDrawer || !drawing || !lastPt) return;
    const pt = getPos(e);
    strokeLine(lastPt[0], lastPt[1], pt[0], pt[1], brushColor, brushSize);
    ctx.sendEvent("dg_stroke", { x1: lastPt[0], y1: lastPt[1], x2: pt[0], y2: pt[1], c: brushColor, s: brushSize });
    lastPt = pt;
  });

  window.addEventListener("pointerup", () => {
    drawing = false;
    lastPt = null;
  });

  paletteEl.querySelectorAll("[data-col]").forEach((b) => {
    b.addEventListener("click", () => {
      brushColor = b.dataset.col;
      ctx.juice.playClick();
    });
  });

  root.querySelector("#dg-clear").addEventListener("click", () => {
    if (!isDrawer) return;
    clearPad();
    ctx.sendEvent("dg_clear", {});
  });

  ctx.onEvent(({ fromName, event, payload }) => {
    if (event === "dg_stroke" && !isDrawer) {
      strokeLine(payload.x1, payload.y1, payload.x2, payload.y2, payload.c, payload.s);
    } else if (event === "dg_clear" && !isDrawer) {
      clearPad();
    } else if (event === "dg_correct") {
      ctx.juice.playCoin();
      ctx.setStatus(`🎉 ${fromName} guessed it before completion!`);
      if (isDrawer) ctx.setScore(ctx.getScore() + 350);
      if (ctx.isHost) {
        ctx.onTimeout(() => ctx.sendEvent("dg_next", {}, true), 1000);
      }
    } else if (event === "dg_next") {
      nextStage();
    }
  });

  nextStage();
  return () => {
    running = false;
    clearInterval(aiDrawTimer);
    clearInterval(onlineTickTimer);
  };
}
