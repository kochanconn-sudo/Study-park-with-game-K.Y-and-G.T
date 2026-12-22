// GAME 19: TYPE RUSH (High-Speed Cyber Typing Duel - Same-Seed English Words + Scramble Attack!)

const WORDS = [
  ["DOPAMINE", "PURE EUPHORIA"], ["JACKPOT", "MEGA PAYOUT"], ["NEONLIGHT", "CYBER GLOW"],
  ["VICTORY", "FLAWLESS WIN"], ["CYBERSPACE", "DIGITAL REALM"], ["OVERDRIVE", "MAX POWER"],
  ["FIREWORKS", "SKY EXPLOSION"], ["SUPERNOVA", "STAR BLAST"], ["LIGHTNING", "THUNDER STRIKE"],
  ["ARCADE", "RETRO ARENA"], ["COMBO", "CHAIN STREAK"], ["CHAMPION", "NUMBER ONE"],
  ["GALAXY", "DEEP SPACE"], ["INFINITY", "BOUNDLESS"], ["STARLIGHT", "COSMIC SHINE"],
  ["HURRICANE", "STORM FORCE"], ["DYNAMITE", "HIGH IMPACT"], ["PARADISE", "DREAM WORLD"],
  ["REVOLUTION", "NEW ERA"], ["ADVENTURE", "EPIC QUEST"], ["TREASURE", "GOLDEN LOOT"],
  ["MIRACLE", "CLUTCH PLAY"], ["PHANTOM", "SHADOW GHOST"], ["BLIZZARD", "ICE STORM"],
  ["SPARKLE", "BRIGHT FLASH"], ["VORTEX", "GRAVITY SPIN"], ["SPECTRUM", "RAINBOW WAVE"],
  ["ADRENALINE", "HEART RUSH"], ["MOMENTUM", "UNSTOPPABLE"], ["FEVERTIME", "TRIPLE SCORE"],
];

export default function mount(root, ctx) {
  let queue = ctx.rng.shuffle(WORDS);
  let curWord = "";
  let curSub = "";
  let idx = 0;
  let cleared = 0;
  let streak = 0;
  let timeLeft = 60;
  let scrambled = false;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;max-width:560px;">
      <div class="g-toolbar">
        <span>WORDS CLEARED: <strong id="tr-cnt" style="color:var(--cyan);font-family:var(--font-display)">0</strong></span>
        <span>· STREAK: <strong id="tr-str" style="color:var(--yellow);font-family:var(--font-display)">0</strong></span>
      </div>

      <div id="tr-card" style="
        width:100%;padding:28px 20px;border-radius:20px;text-align:center;
        background:linear-gradient(145deg,#101738,#19123b);
        border:2px solid rgba(254,228,64,0.4);box-shadow:0 16px 40px rgba(0,0,0,0.6);
      ">
        <div id="tr-jp" style="font-size:0.92rem;color:var(--text-dim);letter-spacing:2px;margin-bottom:8px;"></div>
        <div id="tr-letters" style="font-family:var(--font-display);font-size:clamp(1.6rem,4vw,2.4rem);font-weight:900;letter-spacing:4px;"></div>
      </div>

      <div id="tr-touch-keys" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:480px;"></div>
    </div>
  `;

  const subEl = root.querySelector("#tr-jp");
  const lettersEl = root.querySelector("#tr-letters");
  const cntEl = root.querySelector("#tr-cnt");
  const strEl = root.querySelector("#tr-str");
  const cardEl = root.querySelector("#tr-card");
  const touchEl = root.querySelector("#tr-touch-keys");

  function nextWord() {
    if (!queue.length) queue = ctx.rng.shuffle(WORDS);
    const [w, sub] = queue.pop();
    curWord = w;
    curSub = sub;
    idx = 0;
    scrambled = false;
    renderWord();
    renderTouchKeys();
  }

  function renderWord() {
    subEl.textContent = scrambled ? "⚠️ SCRAMBLE JAMMING ACTIVE! KEEP TYPING!" : curSub;
    lettersEl.innerHTML = curWord
      .split("")
      .map((ch, i) => {
        if (i < idx) return `<span style="color:var(--cyan);text-shadow:0 0 12px var(--cyan)">${ch}</span>`;
        if (i === idx) return `<span style="color:var(--yellow);text-decoration:underline">${ch}</span>`;
        return `<span style="color:rgba(255,255,255,0.4)">${ch}</span>`;
      })
      .join("");
  }

  function renderTouchKeys() {
    const unique = [...new Set(curWord.split(""))];
    while (unique.length < 10) {
      const rnd = String.fromCharCode(65 + Math.floor(Math.random() * 26));
      if (!unique.includes(rnd)) unique.push(rnd);
    }
    unique.sort();
    touchEl.innerHTML = unique
      .map((ch) => `<button class="btn btn-outline" style="min-width:42px;font-family:var(--font-display)" data-ch="${ch}">${ch}</button>`)
      .join("");
    touchEl.querySelectorAll("[data-ch]").forEach((b) => {
      b.addEventListener("click", () => handleChar(b.dataset.ch));
    });
  }

  function handleChar(char) {
    const ch = char.toUpperCase();
    if (ch.length !== 1 || ch < "A" || ch > "Z") return;

    const rect = cardEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (ch === curWord[idx]) {
      idx++;
      streak++;
      strEl.textContent = streak;
      ctx.juice.playPop(Math.min(13, idx + 2));

      if (idx >= curWord.length) {
        cleared++;
        cntEl.textContent = cleared;
        const mult = 1 + Math.floor(streak / 12) * 0.5;
        const pts = Math.round(curWord.length * 45 * mult);
        ctx.addScore(pts, cx, cy, `⚡ ${curWord}! +${pts}`);
        ctx.juice.burst(cx, cy, { count: 24, color: "#fee440" });
        if (cleared % 4 === 0) {
          ctx.sendAttack(1, "Word Scramble");
        }
        nextWord();
      } else {
        renderWord();
      }
    } else {
      streak = 0;
      strEl.textContent = "0";
      ctx.juice.playWarning();
      ctx.juice.shake("light");
    }
  }

  ctx.onKeyDown((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key && e.key.length === 1) {
      handleChar(e.key);
    }
  });

  ctx.onAttack(() => {
    scrambled = true;
    renderWord();
  });

  ctx.setTimer(timeLeft);
  ctx.onInterval(() => {
    timeLeft--;
    ctx.setTimer(timeLeft);
    if (timeLeft <= 0) {
      ctx.finish({
        score: ctx.getScore(),
        message: `Blasted ${cleared} words in 60 seconds!!`,
      });
    }
  }, 1000);

  ctx.setStatus("Type the highlighted letters at top speed to blast through words!");
  nextWord();
}
