# Excel Mon — Game Analysis & Architecture

## 1. Overview

**Excel Mon** (`excel-mon`) is a real-time, multiplayer (up to **4v4**) 2D stick-figure fighting game disguised inside an authentic Microsoft 365 Excel / Google Sheets spreadsheet interface.

### Core Features
- **Spreadsheet Arena:** A fixed-size `20 × 28` cell grid (`A1:T28`) with zero scrollbars where every row's bottom gridline acts as a walkable platform/cell base.
- **Alan Becker-Inspired Stick-Figure Combat:** Procedural 2D Canvas stick figures with walking, sprinting, climbing, jumping, web-zipping, melee punches/swing-kicks, and crossbow combat (pull-back, release, reload animation).
- **Special Ability (Quad Shot):** Landing hits builds a Power meter (`+10` per hit, max `40`). At `40/40`, the player automatically fires a 4-bolt spread shot.
- **Live Formula Bar Narration:** Game events (lobby status, countdown, punches, swing-kicks, crossbow hits, KOs, disconnects) dynamically update the spreadsheet formula bar (e.g., `=SWING_KICK("Alex", "Sam", -18)`).
- **Boss Mode (Stealth Disguise):** Pressing `Esc` immediately hides the HUD, banners, fighters, and projectiles, swapping the sheet into a realistic `AI_Study_Plan_2026.xlsx` spreadsheet. Clicking **Extensions** in the menu bar secretly resumes the game.

---

## 2. Tech Stack & Project Structure

| Layer | Technology |
| :--- | :--- |
| **Runtime & Server** | Node.js, Express (`^4.21.2`) |
| **Real-Time Networking** | Socket.IO (`^4.8.1`) |
| **Client Rendering** | HTML5 Canvas 2D API, Vanilla CSS |
| **Client Architecture** | Native ES Modules (zero build step) |

### File Map
```text
xlsx game/
├── server.js                  # Express static server + Socket.IO bootstrap
├── server/
│   ├── roomManager.js         # Room state, 4v4 team slots, spawns, player factory
│   └── socketHandlers.js      # Socket.IO event handlers, match lifecycle, auto-heal loop
└── public/
    ├── index.html             # Spreadsheet UI chrome, HUD, 3-step onboarding modal
    ├── style.css              # Excel/Sheets styling, lobby modal & HUD layout
    └── js/
        ├── main.js            # Entry point, requestAnimationFrame game loop
        ├── config.js          # World/grid dimensions & physics constants
        ├── state.js           # Centralized client-side mutable state store
        ├── network.js         # Socket.IO client, lobby UI controller, state sync
        ├── input.js           # Keyboard/mouse bindings, Boss Mode toggle
        ├── physics.js         # Local movement, cell-base landing, web-zip, combat
        ├── renderer.js        # 9-stage Canvas 2D renderer & procedural animations
        ├── hud.js             # DOM updates for HP, power, scores, formula bar, banners
        └── bossMode.js        # Static "AI Study Plan" spreadsheet table renderer
```

---

## 3. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser Client (ES Modules)"]
        UI["HTML/CSS Sheet Chrome & Lobby Modal"]
        Input["input.js (Keyboard & Mouse)"]
        Loop["main.js (rAF Loop)"]
        Physics["physics.js (Local Sim & Combat)"]
        State["state.js (Client State)"]
        Renderer["renderer.js + bossMode.js (Canvas 2D)"]
        HUD["hud.js (DOM HUD)"]
        NetClient["network.js (Socket.IO Client)"]

        Input --> Physics
        Input --> HUD
        Loop --> Physics
        Loop --> Renderer
        Physics <--> State
        Renderer --> State
        NetClient <--> State
        NetClient --> HUD
        NetClient --> UI
        Physics --> NetClient
    end

    subgraph Server ["Node.js Server"]
        Express["server.js (Express Static + HTTP)"]
        SocketIO["socketHandlers.js (Event Router & Auto-Heal)"]
        Rooms["roomManager.js (In-Memory Rooms Map)"]

        Express --> SocketIO
        SocketIO <--> Rooms
    end

    NetClient <-->|"WebSockets (Socket.IO)"| SocketIO
```

---

## 4. Server-Side Architecture

### 4.1 Entry Point (`server.js`)
- Creates an Express app serving static assets from `public/`.
- Attaches a Socket.IO server to the HTTP server and registers all socket listeners via `registerSocketHandlers(io)`.
- Listens on `process.env.PORT || 3000`.

### 4.2 Room & Player Management (`server/roomManager.js`)
Maintains an in-memory `Map` (`rooms`) keyed by `roomId`. Each room holds:
- **Metadata:** `id`, `hostId`, `phase` (`lobby | countdown | intro | playing`), `round`, `roundOver`, `countdown`, `countdownTimer`, `formula`.
- **Teams & Scores:** `scores: { A: 0, B: 0 }`, `players: { [socketId]: Player }`.
- **4v4 Slot System:** `MAX_PER_TEAM = 4`. Each team has 4 fixed slots (`0–3`) with deterministic spawn positions (`rowOffsets = [150, 276, 402, 528]`, Team A on the left facing right, Team B on the right facing left).
- **Match Readiness (`canStartMatch`):** Requires `phase === 'lobby'`, at least 2 players total, at least 1 player per team, and `ready === true` for all players.

### 4.3 Event Routing & Game Rules (`server/socketHandlers.js`)
- **Room Setup & Lobby:** Handles `createRoom`, `checkJoinRoom`, `getLobbyInfo`, `joinRoom` (supports switching slots/teams), `toggleReady`, and host-only `startMatch`.
- **Host Migration:** If the room creator disconnects, `hostId` is automatically transferred to the next remaining player. Empty rooms are deleted and their timers cleared.
- **Combat Authority:**
  - `meleeHit`: Clamps damage to `[5, 25]`, ignores friendly fire, updates HP & `lastHitAt`, broadcasts `hitApplied`, and checks team elimination.
  - `webShotHit`: Applies fixed `8` damage, broadcasts `webbed` (700ms slow), and checks team elimination.
- **Out-of-Combat Auto-Healing:** A server-wide `1000ms` interval heals alive players by `+8 HP/sec` (up to `MAX_HP = 100`) if `Date.now() - lastHitAt >= 3000ms`, emitting `healed`.

---

## 5. Client-Side Architecture

### 5.1 Game Loop (`public/js/main.js`)
Runs a standard `requestAnimationFrame` loop with frame delta clamped to `dt <= 0.033s` (~30 FPS minimum step to prevent tunneling):
1. `updatePhysics(dt, net)` — advances local player physics, projectiles, hit effects, and emits `playerState`.
2. `renderer.render()` — redraws the full spreadsheet and entities on the Canvas.

### 5.2 Coordinate System (`public/js/config.js`)
- **Grid:** `20` columns (`A–T`) × `28` rows (`1–28`).
- **Cell Size:** `64 × 21` px; Headers: `38` px wide, `22` px tall.
- **Logical World:** `1318 × 610` px (`WORLD_W × WORLD_H`).
- **Responsive Scaling:** `renderer.resizeCanvas()` maps the logical world to the exact viewport dimensions with `window.devicePixelRatio` scaling, ensuring a full-bleed spreadsheet with zero scrollbars.

### 5.3 Physics & Combat (`public/js/physics.js`)
- **Cell-Base Platforming:** Every row's bottom gridline acts as a one-way platform. When falling (`vy >= 0`) and not climbing/webbing/dropping, crossing a row boundary snaps the player's feet (`y + PLAYER_HALF_H`) cleanly onto that row's gridline.
- **Movement Modes (Priority Order):**
  1. **Web-Zip (Right-Click):** Attaches a tether to any point within `20–560` px and accelerates the player toward the anchor (`1650 px/s²`).
  2. **Diagonal Jump-Up (`W` + `A/D`):** Parabolic hop (`JUMP_SPEED * 0.92`) with gravity.
  3. **Diagonal Jump-Drop (`S` + `A/D`):** Drops through the current cell base.
  4. **Vertical Climb (`W` or `S` only):** Moves straight up/down across rows at `CLIMB_SPEED` (`185 px/s`).
  5. **Standard Gravity:** `1450 px/s²` with horizontal acceleration (`2500 px/s²`, capped at `320 px/s`).
- **Combat:**
  - **Melee (`F`):** `68` px radius, `0.38s` cooldown. Deals `18` dmg (high knockback) if web-swinging or moving `> 280 px/s` (`SWING_KICK`), otherwise `11` dmg (`PUNCH`).
  - **Crossbow (`Left-Click` hold/release or `E`):** `0.45s` reload, max 1 active bolt per player, `1250 px/s` speed, `8` dmg + `700ms` slow (`0.45×` speed).
  - **Quad Shot Special:** Triggered automatically in `network.js` when `me.power` reaches `40/40`, firing 4 bolts in a `[-0.15, -0.05, +0.05, +0.15]` radian fan.

### 5.4 Rendering Pipeline (`public/js/renderer.js` & `bossMode.js`)
Each frame renders in strict layer order:
1. White spreadsheet background
2. Thin Excel gridlines (`#d4d4d4`)
3. Solid formatted cells (`blocks` array — currently empty, extensible for obstacles)
4. Hovered cell selection box (Excel green `#107c41` + fill handle)
5. Column (`A–T`) and Row (`1–28`) headers with active-cell highlight + select-all corner
6. **Boss Mode Short-Circuit:** If `state.bossMode` is true, renders `STUDY_PLAN_CELLS` and returns early
7. Crossbow bolts in flight (team-colored fletching)
8. Stick-figure fighters (idle, walk/sprint, climb, airborne, web-zip, attack, crossbow charge/reload, intro sprint + emote bubbles, enemy overhead HP bars)
9. Floating combat/heal numbers (`-18`, `-8`, `+8`, `⚡ QUAD SHOT!`)

---

## 6. Real-Time Network Protocol (Socket.IO)

### Client → Server
| Event | Payload | Purpose |
| :--- | :--- | :--- |
| `createRoom` | `{ roomId }` | Create a new room and become host |
| `checkJoinRoom` | `{ roomId }` | Validate an existing room before entering lobby |
| `getLobbyInfo` | `{ roomId }` | Request current lobby slot snapshot |
| `joinRoom` | `{ roomId, name, team, slotIndex }` | Claim or switch a team slot |
| `toggleReady` | *(none)* | Toggle player's ready state |
| `startMatch` | *(none)* | Host-only trigger to start 5s countdown |
| `playerState` | `{ x, y, vx, vy, facing, web, wallCling, attacking, bowPull, bowRelease, reloadProgress }` | Broadcast local kinematic & animation state |
| `meleeHit` | `{ targetId, damage, kx, ky, isSwingKick }` | Report a melee hit on an enemy |
| `fireWebShot` | `{ x, y, vx, vy, life }` | Broadcast a newly fired crossbow bolt |
| `webShotHit` | `{ targetId }` | Report a crossbow bolt hit on an enemy |

### Server → Client
| Event | Payload | Purpose |
| :--- | :--- | :--- |
| `roomError` | `{ message }` | Validation error during room create/join |
| `roomReady` | `{ roomId, hostId, canStart, phase, countdown, teamCounts, slots, maxPerTeam }` | Confirm room access and open Step 3 lobby |
| `lobbyUpdate` | Same as `roomReady` | Sync lobby slots, ready states, and countdown |
| `teamFull` | `{ team, teamCounts }` | Reject slot join when team has 4 players |
| `init` | `{ id, name, team, slotIndex, roomId, roomState }` | Initialize local player upon joining a slot |
| `roomUpdate` | `roomState` | Full room state sync on join/ready/disconnect |
| `matchIntro` | `roomState` | Start 2.2s fighter sprint-in animation |
| `matchStart` | `roomState` | Unlock live combat and flash `FIGHT!` banner |
| `opponentState` | `{ id, ...kinematics }` | Update a remote player's position & pose |
| `hitApplied` | `{ attackerId, targetId, damage, kx, ky, targetHp, formula }` | Apply melee damage, knockback, and HUD updates |
| `opponentWebShot` | `{ ownerId, team, x, y, vx, vy, life }` | Spawn a remote player's crossbow bolt |
| `webbed` | `{ attackerId, targetId, damage, targetHp, durationMs, formula }` | Apply crossbow damage & 700ms slow |
| `healed` | `{ targetId, amount, targetHp }` | Apply out-of-combat auto-heal tick |
| `roundEnd` | `{ winnerTeam, scores, round, formula }` | Announce round winner and freeze combat |
| `roundStart` | `roomState` | Reset HP/spawns and begin the next round |

---

## 7. Match & Room Lifecycle

```mermaid
stateDiagram-v2
    [*] --> lobby: createRoom / joinRoom
    lobby --> countdown: Host clicks Start Match (all ready, >=1 per team)
    countdown --> lobby: Player un-readies / joins / disconnects
    countdown --> intro: 5s timer reaches 0
    intro --> playing: 2.2s entry animation finishes
    playing --> roundEnd: All players on Team A or B reach 0 HP
    roundEnd --> playing: 2.5s delay -> resetPlayersForNextRound()
    playing --> [*]: Last player disconnects (deleteRoom)
```

---

## 8. Architectural Analysis & Recommendations

### Strengths
- **Clean Separation of Concerns:** Client logic is cleanly split across input, physics, rendering, HUD, networking, and Boss Mode with zero external frontend dependencies or bundler overhead.
- **Cohesive Theme:** Every layer—from the `20×28` cell-base platforming to the formula bar combat log and `Esc` Boss Mode—reinforces the spreadsheet disguise.
- **Smooth Local Feel:** Running physics locally at 60Hz gives zero-latency movement and aiming.

### Trade-Offs & Improvement Opportunities
1. **Client-Authoritative Trust Model:** Position (`playerState`), melee hits (`meleeHit`), and projectile hits (`webShotHit`) are computed and reported by the attacking client. This is ideal for casual/LAN play, but would require server-side hit validation and movement sanity checks for public competitive play.
2. **Network Bandwidth & Interpolation:**
   - `physics.js` emits `playerState` on every `requestAnimationFrame` (~60Hz). Throttling updates to `20–30Hz` with client-side linear interpolation (lerp) for remote players would reduce bandwidth and smooth out jitter.
   - `broadcastLobby` in `server/socketHandlers.js` uses `io.emit(...)` (broadcasting to all connected sockets across all rooms). Scoping lobby updates to room subscribers or a lobby channel would improve multi-room scalability.
3. **Extensibility (`blocks` in `config.js`):** The renderer already supports drawing formatted `blocks` cells, though `blocks` is currently empty. Adding solid/destructible formatted Excel cells (e.g., merged header tables or chart obstacles) with AABB collision in `physics.js` is a natural next step.
