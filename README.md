# Excel Mon

A real-time multiplayer (up to **4v4**) 2D Alan Becker-inspired stick-figure fighting game disguised inside an authentic **Microsoft 365 Excel / Google Sheets** spreadsheet interface.

![Excel Mon 4-Player Gameplay — Fire, Water, Earth & Air](game_docs/gameplay_4p.jpg)

## Features

### Elemental Avatars (`public/avatars/`)
Each element has its own self-contained folder containing config, stats, colors, and real audio assets:

| Avatar | Primary Shot (`L-Click` / `E`) | Q Skill (`Q`) | Folder |
| :--- | :--- | :--- | :--- |
| **Fire** | Fireball (`12 dmg`) | **Sky Lava Molotov** — drops from the top of the sheet and splits into a burning lava pool | `public/avatars/fire/` |
| **Water** | Water Stream (`9 dmg` + slow) | **Rain & Slip Puddle** — pours rain onto a shimmering puddle that makes enemies slip & fall | `public/avatars/water/` |
| **Earth** | Boulder (`14 dmg` + knockback) | **Rising Mountain Rock** — spawns solid rock cover snapped to the nearest cell row | `public/avatars/earth/` |
| **Air** | Mini Cyclone (`8 dmg`, fastest) | **Fast Cyclone** — swirling vortex that traps and spins enemies for `3s` | `public/avatars/air/` |

### Fighting Styles
- **Striker** — Fast 3-hit melee combos & extended reach
- **Acrobat** — Mid-air double jump, `+12%` speed & spinning air kicks
- **Sentinel** — `-20%` incoming damage & heavy knockback slams
- **Bender** — Faster elemental shots & `3s` Q skill cooldown

### Spreadsheet Arena Mechanics
- **Sheet Tabs = Multiple Maps** — Switch between **Sheet1** (blank grid), **Merged Cells** (solid cover blocks), and **Pivot Table** (spring launch platforms).
- **Interactive Formula Cells** — Random power-ups and hazards spawn directly on grid cells:
  - `=SUM(+25)` — Restore 25 HP
  - `=SPEED()*2` — 6s speed & jump boost
  - `=FREEZE()` — Freezes nearby enemies for `2.2s`
  - `#REF!` — Explosive hazard (`18 dmg` + knockback)
- **Elemental Combos**
  - **Water + Fire → Steam Cloud** (`=STEAM_CLOUD`): billowing vision-obscuring cloud with burn ticks
  - **Air + Fire → Fire Tornado** (`=FIRE_TORNADO`): moving blazing vortex with burn + knockback
  - **Water + Earth → Mud Trap** (`=MUD_TRAP`): heavy slow puddle around earth cover
- **Sudden Death (`#N/A` Zones)** — After 45s per round, outer columns and bottom rows turn into expanding `#N/A` danger zones.
- **Rounds Selector** — Choose **Best of 3** (default) or **Best of 5** right in the lobby, with a post-round **`Round_Summary.xlsx` / `Match_Summary.xlsx`** stats sheet (Damage, KOs, Accuracy %, Pickups, MVP).
- **Boss Mode (`Esc`)** — Instantly hides the game and audio behind a realistic `AI_Study_Plan_2026.xlsx` spreadsheet. Click **Extensions** in the menu bar to resume.

### Audio & SFX
- Real MP3 sound effects per avatar stored under `public/avatars/<element>/audio/`, loaded via Web Audio API for instant overlapping playback.
- All shot sounds automatically scale to finish completely within **`0.5s`**.
- Synthesized procedural SFX for jumps, dashes, punches, web-zip, pickups, combos, KOs, and round wins.
- Toggle audio anytime with the **🔊 SFX On / 🔇 SFX Off** button in the bottom-right status bar (and auto-muted in Boss Mode).

## Controls

| Action | Key / Input |
| :--- | :--- |
| Move / Climb | `W` `A` `S` `D` or Arrow Keys |
| Jump / Double Jump (Acrobat) | `Space` |
| Dash / Dodge (with i-frames) | `Shift` |
| Melee Punch / Swing-Kick | `F` |
| Fire Elemental Shot | `Left-Click` (hold & release) or `E` |
| Web-Zip / Tether | `Right-Click` |
| Cast Q Elemental Skill | `Q` |
| Boss Mode (Stealth Disguise) | `Esc` (click **Extensions** to resume) |

## Quick Start

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser, enter a fighter name, create or join a room, pick your avatar/style/round format, and hit **Ready**!

## Project Structure

```text
xlsx game/
├── server.js                      # Express static server + Socket.IO bootstrap
├── server/
│   ├── roomManager.js             # Rooms, 4v4 slots, map/round state, stats
│   └── socketHandlers.js          # Combat, combos, cell pickups, sudden death
├── game_docs/
│   ├── architecture.md            # Detailed architecture notes
│   └── gameplay_4p.jpg            # 4-player showcase screenshot
└── public/
    ├── index.html                 # Spreadsheet UI chrome, lobby, stats modal
    ├── style.css                  # Excel/Sheets styling
    ├── avatars/                   # Per-element configs & real audio assets
    │   ├── index.js               # Avatar registry (AVATARS, getAvatar)
    │   ├── fire/                  # config.js + audio/{shot,skill}.mp3
    │   ├── water/                 # config.js + audio/{shot,skill}.mp3
    │   ├── air/                   # config.js + audio/{shot,skill}.mp3
    │   └── earth/                 # config.js + audio/{shot,skill}.mp3
    └── js/                        # Client modules (physics, renderer, sfx, network, hud)
```

## Tech Stack
- **Server:** Node.js, Express, Socket.IO
- **Client:** HTML5 Canvas 2D, Web Audio API, Vanilla CSS, Native ES Modules (zero build step)
