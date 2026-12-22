// GAME 13: QUICK DRAW (0.001s Reflex Duel - 5 Rounds with Suspenseful Fake-Outs!)

export default function mount(root, ctx) {
  const TOTAL_ROUNDS = 5;
  let round = 0;
  let state = "idle";
  let signalAt = 0;
  let roundTimeout = null;
  let fakeTimeout = null;
  let bestMs = 9999;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;max-width:520px;">
      <div class="g-toolbar">
        <span>ROUND: <strong id="qd-round" style="color:var(--cyan);font-family:var(--font-display)">1 / ${TOTAL_ROUNDS}</strong></span>
        <span>· BEST REACTION: <strong id="qd-best" style="color:var(--yellow);font-family:var(--font-display)">---</strong></span>
      </div>

      <button id="qd-zone" style="
        width:100%;height:310px;border-radius:22px;cursor:pointer;
        border:3px solid rgba(0,245,212,0.4);background:#0c112b;color:#fff;
        display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
        box-shadow:0 18px 40px rgba(0,0,0,0.6);transition:background 0.06s, transform 0.06s;
      ">
        <div id="qd-emoji" style="font-size:4rem;">🤠</div>
        <div id="qd-main" style="font-family:var(--font-display);font-size:2rem;font-weight:900;">READY...</div>
        <div id="qd-sub" style="font-size:0.9rem;color:var(--text-dim);">Strike the instant it flashes RED "SHOOT NOW!!"</div>
      </button>
    </div>
  `;

  const zone = root.querySelector("#qd-zone");
  const roundEl = root.querySelector("#qd-round");
  const bestEl = root.querySelector("#qd-best");
  const emojiEl = root.querySelector("#qd-emoji");
  const mainEl = root.querySelector("#qd-main");
  const subEl = root.querySelector("#qd-sub");

  function startRound() {
    round++;
    if (round > TOTAL_ROUNDS) {
      ctx.finish({
        score: ctx.getScore(),
        message: bestMs < 9999 ? `5 Rounds Complete! Fastest Draw: ${(bestMs / 1000).toFixed(3)}s!` : "5 Rounds Complete!",
      });
      return;
    }

    roundEl.textContent = `${round} / ${TOTAL_ROUNDS}`;
    state = "waiting";
    zone.style.background = "#0c112b";
    zone.style.borderColor = "rgba(0,245,212,0.4)";
    emojiEl.textContent = "👀";
    mainEl.textContent = "HOLD STEADY...";
    subEl.textContent = "Do NOT press yet — early fire is a foul!";

    const delay = Math.round((1600 + Math.floor(ctx.rng.next() * 2700)) / ctx.getSpeed());

    if (ctx.rng.next() < 0.45 && delay > 1600) {
      fakeTimeout = ctx.onTimeout(() => {
        if (state !== "waiting") return;
        emojiEl.textContent = "🌵";
        mainEl.textContent = "FAKE-OUT! HOLD...";
        zone.style.background = "#1d1438";
        ctx.juice.playClick();
      }, Math.floor(delay * 0.55));
    }

    roundTimeout = ctx.onTimeout(() => {
      if (state !== "waiting") return;
      state = "signal";
      signalAt = performance.now();
      zone.style.background = "linear-gradient(135deg,#ff2a85,#ff6b35)";
      zone.style.borderColor = "#fee440";
      emojiEl.textContent = "⚡";
      mainEl.textContent = "SHOOT NOW!!";
      subEl.textContent = "FIRE!! CLICK OR PRESS SPACE!!";
      ctx.juice.tone({ freq: 880, endFreq: 1320, type: "square", duration: 0.1, gain: 0.16 });
    }, delay);
  }

  function handleTrigger(ev) {
    const rect = zone.getBoundingClientRect();
    const cx = ev?.clientX || rect.left + rect.width / 2;
    const cy = ev?.clientY || rect.top + rect.height / 2;

    if (state === "waiting") {
      clearTimeout(roundTimeout);
      clearTimeout(fakeTimeout);
      state = "cooldown";
      ctx.juice.playWarning();
      ctx.juice.shake("heavy");
      zone.style.background = "#3a0ca3";
      emojiEl.textContent = "❌";
      mainEl.textContent = "FALSE START!";
      subEl.textContent = "0 pts... Next round coming up";
      ctx.onTimeout(startRound, 1400);
      return;
    }

    if (state === "signal") {
      const ms = Math.max(1, Math.round(performance.now() - signalAt));
      state = "cooldown";
      if (ms < bestMs) {
        bestMs = ms;
        bestEl.textContent = `${(ms / 1000).toFixed(3)}s`;
      }
      const pts = Math.max(100, Math.round(1600 - ms * 3));
      zone.style.background = "linear-gradient(135deg,#00b4d8,#00f5d4)";
      emojiEl.textContent = "🔫";
      mainEl.textContent = `${(ms / 1000).toFixed(3)}s!!`;
      subEl.textContent = ms < 220 ? "GODLIKE REFLEXES!!" : "Sharp shooting!";

      ctx.addScore(pts, cx, cy, `⚡ ${(ms / 1000).toFixed(3)}s (+${pts})`);
      ctx.juice.burst(cx, cy, { count: 35, color: "#fee440" });
      ctx.sendEvent("qd_shot", { round, ms });
      ctx.onTimeout(startRound, 1500);
    }
  }

  ctx.onEvent(({ fromName, event, payload }) => {
    if (event === "qd_shot") {
      ctx.setStatus(`⚡ ${fromName} fired Round ${payload.round} in ${(payload.ms / 1000).toFixed(3)}s!`);
    }
  });

  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handleTrigger(e);
  });

  ctx.onKeyDown((e) => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      handleTrigger(null);
    }
  });

  ctx.setStatus("Click or hit Spacebar the instant SHOOT NOW!! flashes! Watch out for fake-outs!");
  ctx.onTimeout(startRound, 600);
}
