// GAME 06: HYPER CLICKER & JACKPOT SLOT (60s Dopamine Wealth Inflation Battle!)

function fmtBig(n) {
  if (n >= 1e12) return (n / 1e12).toFixed(2) + "T";
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e4) return (n / 1e3).toFixed(1) + "K";
  return Math.floor(n).toLocaleString();
}

const SYMBOLS = ["💎", "7️⃣", "⚡", "🍒", "🌈"];

export default function mount(root, ctx) {
  let coins = 0;
  let tapPower = 10;
  let autoPps = 0;
  let critChance = 0.12;
  let globalMult = 1;
  let feverGauge = 0;
  let feverTimer = 0;
  let timeLeft = 60;
  let spinning = false;
  let debuffTimer = 0;

  const upgrades = [
    { id: "tap", name: "⚡ Plasma Tap Boost", desc: "Tap Power ×1.85", cost: 60, level: 1 },
    { id: "auto", name: "🤖 Auto-Miner Drone", desc: "Generates passive credits/sec", cost: 100, level: 0 },
    { id: "crit", name: "💥 Critical Overdrive", desc: "Higher Crit Chance (×7 Burst!)", cost: 220, level: 1 },
    { id: "mult", name: "🌈 Quantum Multiplier", desc: "Doubles ALL credit income (×2)", cost: 600, level: 1 },
  ];

  root.innerHTML = `
    <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:16px;width:100%;max-width:780px;align-items:center;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:14px;border-radius:18px;background:rgba(255,255,255,0.03);border:1px solid rgba(254,228,64,0.28);">
        <div style="text-align:center;">
          <div style="font-size:0.76rem;color:var(--text-dim);">TOTAL DOPAMINE CREDITS</div>
          <div id="ck-coins" style="font-family:var(--font-display);font-size:2.1rem;font-weight:900;color:var(--yellow);text-shadow:0 0 18px rgba(254,228,64,0.55);">0</div>
          <div id="ck-stats" style="font-size:0.78rem;color:var(--cyan);">Tap: 10 · Auto: 0/s · Mult: x1</div>
        </div>

        <button id="ck-core" style="
          width:190px;height:190px;border-radius:50%;cursor:pointer;border:4px solid var(--cyan);
          background:radial-gradient(circle at 35% 30%, #ffffff, #00f5d4 35%, #9b5de5 72%, #140b2e 100%);
          box-shadow:0 0 42px rgba(0,245,212,0.65), inset 0 0 25px #fff;
          font-family:var(--font-display);font-weight:900;font-size:1.35rem;color:#060918;
          transition:transform 0.05s;display:flex;flex-direction:column;align-items:center;justify-content:center;
        ">
          <span style="font-size:2.6rem;">⚡</span>
          <span>TAP!!</span>
        </button>

        <div style="width:100%;">
          <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:800;margin-bottom:4px;">
            <span id="ck-fever-label">🔥 FEVER GAUGE</span>
            <span id="ck-fever-pct">0%</span>
          </div>
          <div style="height:12px;border-radius:999px;background:rgba(0,0,0,0.6);overflow:hidden;border:1px solid rgba(255,255,255,0.15);">
            <div id="ck-fever-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#00f5d4,#fee440,#ff2a85);transition:width 0.12s;"></div>
          </div>
        </div>

        <div style="width:100%;padding:10px;border-radius:14px;background:rgba(7,9,24,0.85);border:1px solid rgba(255,42,133,0.4);text-align:center;">
          <div style="font-size:0.76rem;font-weight:800;color:#ff7ab5;margin-bottom:6px;">🎰 777 DOPAMINE SLOT (Bets 25% of Credits!)</div>
          <div id="ck-reels" style="display:flex;justify-content:center;gap:10px;font-size:2rem;margin-bottom:8px;">
            <span class="reel">7️⃣</span><span class="reel">7️⃣</span><span class="reel">7️⃣</span>
          </div>
          <button class="btn btn-neon-pink btn-sm full-w" id="ck-spin-btn">🎰 Spin Jackpot! (Up to ×12 & Attack!)</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:9px;" id="ck-upgrades"></div>
    </div>
  `;

  const coinsEl = root.querySelector("#ck-coins");
  const statsEl = root.querySelector("#ck-stats");
  const coreBtn = root.querySelector("#ck-core");
  const feverBar = root.querySelector("#ck-fever-bar");
  const feverPct = root.querySelector("#ck-fever-pct");
  const feverLbl = root.querySelector("#ck-fever-label");
  const upgWrap = root.querySelector("#ck-upgrades");
  const reelsEl = root.querySelector("#ck-reels");
  const spinBtn = root.querySelector("#ck-spin-btn");

  function earn(amount) {
    const feverMult = feverTimer > 0 ? 3 : 1;
    const debuffMult = debuffTimer > 0 ? 0.65 : 1;
    const gain = Math.max(1, Math.round(amount * globalMult * feverMult * debuffMult));
    coins += gain;
    ctx.setScore(coins);
    return gain;
  }

  function refreshUI() {
    coinsEl.textContent = fmtBig(coins);
    const fMult = feverTimer > 0 ? 3 : 1;
    statsEl.textContent = `Tap: ${fmtBig(tapPower * globalMult * fMult)} · Auto: ${fmtBig(autoPps * globalMult * fMult)}/s · Mult: x${globalMult * fMult}`;

    const pct = feverTimer > 0 ? Math.round((feverTimer / 8) * 100) : Math.min(100, Math.round(feverGauge));
    feverBar.style.width = `${pct}%`;
    feverPct.textContent = feverTimer > 0 ? `FEVER! ${feverTimer.toFixed(1)}s` : `${pct}%`;
    feverLbl.textContent = feverTimer > 0 ? "🌈 HYPER FEVER x3!!" : "🔥 FEVER GAUGE";

    upgWrap.querySelectorAll("[data-upg]").forEach((btn) => {
      const u = upgrades.find((x) => x.id === btn.dataset.upg);
      const canBuy = coins >= u.cost;
      btn.style.opacity = canBuy ? "1" : "0.5";
      btn.style.borderColor = canBuy ? "var(--cyan)" : "rgba(255,255,255,0.1)";
      btn.querySelector(".u-lvl").textContent = `Lv.${u.level}`;
      btn.querySelector(".u-cost").textContent = `💰 ${fmtBig(u.cost)}`;
    });
  }

  function buildUpgrades() {
    upgWrap.innerHTML = upgrades
      .map(
        (u) => `
      <button data-upg="${u.id}" style="
        text-align:left;padding:12px 14px;border-radius:14px;cursor:pointer;
        background:rgba(16,21,48,0.9);border:1px solid rgba(255,255,255,0.12);color:#fff;
        display:flex;justify-content:space-between;align-items:center;transition:transform 0.1s;
      ">
        <div>
          <div style="font-weight:800;font-size:0.95rem;">${u.name} <span class="u-lvl" style="color:var(--cyan);font-family:var(--font-display)">Lv.${u.level}</span></div>
          <div style="font-size:0.76rem;color:var(--text-dim);">${u.desc}</div>
        </div>
        <div class="u-cost" style="font-family:var(--font-display);font-weight:900;color:var(--yellow);font-size:0.92rem;">💰 ${fmtBig(u.cost)}</div>
      </button>`
      )
      .join("");

    upgWrap.querySelectorAll("[data-upg]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const u = upgrades.find((x) => x.id === btn.dataset.upg);
        if (coins < u.cost) {
          ctx.juice.playWarning();
          return;
        }
        coins -= u.cost;
        u.level++;
        if (u.id === "tap") {
          tapPower = Math.round(tapPower * 1.85 + 8);
          u.cost = Math.round(u.cost * 1.9);
        } else if (u.id === "auto") {
          autoPps = Math.round(autoPps * 1.7 + 45);
          u.cost = Math.round(u.cost * 1.85);
        } else if (u.id === "crit") {
          critChance = Math.min(0.65, critChance + 0.08);
          u.cost = Math.round(u.cost * 2.2);
        } else if (u.id === "mult") {
          globalMult *= 2;
          u.cost = Math.round(u.cost * 3.1);
        }
        ctx.juice.playCoin();
        ctx.juice.burst(ev.clientX, ev.clientY, { count: 18, color: "#fee440" });
        refreshUI();
      });
    });
  }

  function tapCore(ev) {
    coreBtn.style.transform = "scale(0.92)";
    setTimeout(() => (coreBtn.style.transform = "scale(1)"), 55);

    const rect = coreBtn.getBoundingClientRect();
    const x = ev?.clientX || rect.left + rect.width / 2;
    const y = ev?.clientY || rect.top + rect.height / 2;

    const isCrit = Math.random() < critChance;
    const raw = isCrit ? tapPower * 7 : tapPower;
    const gained = earn(raw);

    if (feverTimer <= 0) {
      feverGauge += isCrit ? 11 : 5.5;
      if (feverGauge >= 100) {
        feverGauge = 0;
        feverTimer = 8;
        ctx.juice.setFever(true);
        ctx.juice.confetti(50);
        ctx.setStatus("🌈 HYPER FEVER ACTIVATED!! x3 Income & Auto-Burst!!");
      }
    }

    ctx.juice.playCombo();
    ctx.juice.burst(x, y, {
      count: isCrit ? 28 : 12,
      color: isCrit ? "#ff2a85" : feverTimer > 0 ? "#fee440" : "#00f5d4",
      speed: isCrit ? 9 : 6,
    });
    ctx.juice.floatText(
      x + (Math.random() - 0.5) * 50,
      y - 10,
      isCrit ? `💥 CRIT +${fmtBig(gained)}!!` : `+${fmtBig(gained)}`,
      { color: isCrit ? "#ff2a85" : "#fee440", size: isCrit ? 26 : 19 }
    );
    if (isCrit) ctx.juice.shake("light");
    refreshUI();
  }

  coreBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    tapCore(ev);
  });

  ctx.onKeyDown((e) => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      tapCore(null);
    }
  });

  spinBtn.addEventListener("click", () => {
    if (spinning || coins < 40) {
      ctx.juice.playWarning();
      return;
    }
    spinning = true;
    const bet = Math.max(20, Math.floor(coins * 0.25));
    coins -= bet;
    refreshUI();

    let ticks = 0;
    const timer = setInterval(() => {
      ticks++;
      const pick = [
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ];
      reelsEl.innerHTML = pick.map((s) => `<span>${s}</span>`).join("");
      ctx.juice.playClick();

      if (ticks >= 12) {
        clearInterval(timer);
        spinning = false;
        const roll = Math.random();
        let finalReels = pick;
        let mult = 0;
        if (roll < 0.22) {
          finalReels = ["7️⃣", "7️⃣", "7️⃣"];
          mult = 12;
        } else if (roll < 0.52) {
          const sym = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
          finalReels = [sym, sym, sym];
          mult = 5;
        } else if (roll < 0.82) {
          const sym = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
          finalReels = [sym, sym, "⚡"];
          mult = 2.2;
        } else {
          mult = 0.5;
        }
        reelsEl.innerHTML = finalReels.map((s) => `<span>${s}</span>`).join("");
        const payout = Math.round(bet * mult);
        coins += payout;
        ctx.setScore(coins);

        const rect = spinBtn.getBoundingClientRect();
        if (mult >= 5) {
          ctx.juice.playJackpot();
          ctx.juice.confetti(70);
          ctx.juice.shake("heavy");
          ctx.juice.floatText(rect.left + rect.width / 2, rect.top, `🎰 JACKPOT x${mult}!! +${fmtBig(payout)}`, {
            color: "#fee440",
            size: 27,
          });
          ctx.sendAttack(mult >= 10 ? 2 : 1, "Gravity Drain");
        } else {
          ctx.juice.playCoin();
          ctx.juice.floatText(rect.left + rect.width / 2, rect.top, `🎰 +${fmtBig(payout)}`, {
            color: "#00f5d4",
            size: 20,
          });
        }
        refreshUI();
      }
    }, 65);
  });

  ctx.onAttack(() => {
    debuffTimer = 4;
    ctx.setStatus("⚠️ Hit by opponent's Gravity Drain! Output reduced for 4s — mash harder!");
  });

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    const spd = ctx.getSpeed();
    if (autoPps > 0) earn(autoPps * 0.1 * spd);
    if (feverTimer > 0) {
      earn(tapPower * 0.45 * spd);
      feverTimer = Math.max(0, feverTimer - 0.1);
      if (feverTimer === 0) {
        ctx.juice.setFever(false);
        ctx.setStatus("Mash the Core & buy Upgrades to trigger Fever again!");
      }
    }
    if (debuffTimer > 0) debuffTimer = Math.max(0, debuffTimer - 0.1);

    timeLeft -= 0.1;
    ctx.setTimer(timeLeft);
    refreshUI();

    if (timeLeft <= 0) {
      ctx.finish({
        score: coins,
        message: `Reached ${fmtBig(coins)} Dopamine Credits in 60 seconds!!`,
      });
    }
  }, 100);

  buildUpgrades();
  ctx.setStatus("Click the Core (or press Spacebar), upgrade, and spin 777 Slots to explode your wealth!");
  refreshUI();
}
