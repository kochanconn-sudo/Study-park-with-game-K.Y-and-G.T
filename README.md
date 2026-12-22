# NEON ARCADE 20 🕹️⚡

**20 High-Octane Online Multiplayer Mini-Games in One Neon Arcade Portal.**  
No sign-up or external asset downloads required. Share a 4-character Room Code (or invite link) to battle friends online in real time, or play Solo & vs 4-tier adjustable CPU (`Easy`, `Normal`, `Hard`, `Insane`) with customizable Game Speed (`0.7x`, `1.0x`, `1.3x`).

---

## ✨ Highlights

- **20 Complete Arcade Games**: Puzzle classics, dopamine-fueled score explosions, realtime 1v1 reflex duels, and board/party favorites.
- **Hybrid Online Multiplayer Engine**:
  - **Primary**: Low-latency Python Tornado WebSocket room server (`/ws`).
  - **Static Hosting Fallback**: Built-in **PeerJS (WebRTC P2P)** & `BroadcastChannel` fallback—even if you deploy only the `public/` folder to **GitHub Pages**, 4-character room codes work peer-to-peer!
- **Built-in "Juice" Dopamine Engine**: Zero-dependency Web Audio synthesizer (pentatonic combo pitch-up effects), 60fps particle explosions, screen shake, floating popups, and Rainbow Fever mode.
- **Global CPU & Speed Controls**: Switch CPU Bot difficulty (`Easy` / `Normal` / `Hard` / `Insane`) and global Game Speed (`0.7x` / `1.0x` / `1.3x`) anytime from the top bar.

---

## 🚀 Quick Start (Local)

### Option 1: One-Click (Windows)
Double-click `start.bat` — it launches the server and opens `http://localhost:8080`.

### Option 2: Command Line
```bash
pip install -r requirements.txt
python server.py
```
Then open `http://localhost:8080` in your browser.

---

## 🌐 Deploying for Friends

### GitHub Pages (Zero Backend Setup)
Deploy the `public/` directory to GitHub Pages. The client automatically switches to **WebRTC P2P Online Mode** so players worldwide can create and join 4-character Room Codes!

### Render / Railway / Fly.io (Full WebSocket Server)
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `python server.py`

---

## 🎮 Full 20-Game Lineup

| # | Game | Category | Multiplayer / Feature |
| :-: | :--- | :--- | :--- |
| 01 | **2048 Battle** | Puzzle | Merge combos & freeze opponent tiles at 128+ |
| 02 | **Minesweeper Sprint** | Puzzle | Safe first click, cascade reveals & same-seed race |
| 03 | **Stack Drop** | Puzzle | Falling blocks with **Hold (C/Shift)**, Ghost & Garbage attacks |
| 04 | **Fruit Merge** | Puzzle | 2D physics evolution drop up to the giant Watermelon |
| 05 | **Neon Flip** | Puzzle | Guaranteed-solvable Lights Out 90s stage rush |
| 06 | **Hyper Clicker & Slot** | Dopamine | 60s exponential wealth battle, x3 Fever & 777 Jackpot Slot |
| 07 | **Hyper Breakout** | Dopamine | Smooth ball physics, x3 Multi-Ball splits & Plasma Pierce |
| 08 | **Chain Pop** | Dopamine | Quadratic orb-chain blasts & stone hazard attacks |
| 09 | **Lucky Drop** | Dopamine | Rapid-fire Plinko with moving Clone Gates & x50 Jackpot |
| 10 | **Beat Rush** | Dopamine | 4-lane procedural synth rhythm battle |
| 11 | **Neon Air Hockey** | Action | Realtime 1v1 puck sync (or vs 4-tier CPU) |
| 12 | **Snake Arena** | Action | Boost takedowns & golden loot explosions |
| 13 | **Quick Draw** | Action | 0.001s reaction duel with suspenseful fake-outs |
| 14 | **Dodge Arena** | Action | Smooth bullet-hell survival with Graze ring bonuses |
| 15 | **Stack Tower** | Action | Precision skyscraper stacking with Perfect width recovery |
| 16 | **Neon Reversi** | Party | Pure tactical Othello (clean markers + Minimax CPU) |
| 17 | **Connect 4** | Party | Online 1v1 gravity four-in-a-row (+ Alpha-Beta CPU) |
| 18 | **Memory Battle** | Party | Live card-flip sync & combo extra turns |
| 19 | **Type Rush** | Party | High-speed cyber word typing & scramble attacks |
| 20 | **Draw & Guess** | Party | 32+ sketch prompts — **Guess before 100% drawn or Game Over!** |
