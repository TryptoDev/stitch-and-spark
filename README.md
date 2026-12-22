# Stitch & Spark: Rift for Two

A standalone PC **3D online split-screen co-op action-platformer** inspired by *It Takes Two* and *Split Fiction*, built with full **Xbox**, **PlayStation DualShock/DualSense**, and **Keyboard + Mouse** controller support.

![Stitch & Spark: Rift for Two](src/assets/title-art.jpg)

## Download & Play (Windows & Linux)

Grab the latest standalone executables from **[GitHub Releases](https://github.com/TryptoDev/stitch-and-spark/releases/latest)**:

- **Windows Portable (recommended — unzip/run directly):** `Stitch-and-Spark-1.0.0-Portable.exe`
- **Windows Setup Installer:** `Stitch-and-Spark-Setup-1.0.0.exe`
- **Linux / Steam Deck:** `Stitch-and-Spark-1.0.0.AppImage`

## How to Play Online Co-op (One Player Hosts)

1. Both you and your friend download and launch **Stitch & Spark**.
2. **Host:** Click **Host Online Co-op**. The game automatically generates:
   - A **6-letter Internet Room Code** (P2P WebRTC — zero port forwarding needed!)
   - A **Direct LAN / VPN Address** (`<your-ip>:27015` via the built-in Node WebSocket Host Server)
3. **Friend:** Click **Join Friend's Game**, paste the Room Code (or `IP:Port`), and click **Connect & Join**.
4. Pick **Stitch** (Fantasy Clockwork) or **Spark** (Sci-Fi Exo), choose a chapter, and click **Launch Adventure**.
5. Also supports **Local Split-Screen Co-op** (2 controllers on one PC) and **Solo Practice / Bot Mode** (`Tab` / `D-Pad Up` swaps characters; `LB` / `G` commands your AI partner).

## Chapters & Asymmetric Abilities

1. **Chapter 1 — The Clockwork Workshop**
   - **Stitch (`Chrono-Thread Beam`):** Freeze moving steam gates, spinning brass gears, pendulums, and drawbridges in golden stasis.
   - **Spark (`Kinetic Grapple & Hammer`):** Grapple across cyan rim hooks, smash brittle amber locks, and slam anvil switches.
2. **Chapter 2 — Neon Gravity Foundry**
   - **Stitch (`Size-Shift Core`):** Toggle between **Giant Brass Form** (heavy mass for seesaw sky-lifts & crushing glass walls) and **Tiny Button Form** (crawl under low vents).
   - **Spark (`Polarity Pulse Cannon`):** Attract/repel magnetic rail ferries and fire **Co-op Magnetic Slingshots** to launch Tiny Stitch skyward!
3. **Chapter 3 — The Colliding Core (Boss: Archivist Prime)**
   - 3-phase co-op finale featuring jumpable shockwave rings, spinning armor shields, Volatility Orb freezing & reflection, synchronized Overload Pads, Heart-Pod co-op revives, and a final **Dual-Beam Tug-of-War Overload**.

## Controls (Auto-Detected Glyphs)

| Action | Xbox | PlayStation | Keyboard + Mouse |
| --- | --- | --- | --- |
| Move / Orbit Camera | LS / RS | L3 / R3 | WASD / Mouse |
| Jump / Double Jump | A | ✕ | Space |
| Air-Dash | B | ○ | Shift |
| Primary Ability | RT / X | R2 / □ | E / Left Click |
| Secondary Ability | LT / Y | L2 / △ | Q / Right Click |
| Revive Partner | Y | △ | F |
| Ping / Command Bot | LB | L1 | G |
| Toggle Split / Full-Screen | View | Create | V |
| Swap Hero (Solo) | D-Pad Up | D-Pad Up | Tab |
| Pause Menu | Menu | Options | Esc |
| Fullscreen Toggle | F11 | F11 | F11 / Alt+Enter |

## Development & Tests

```bash
npm install
npm run build:renderer
npm test
npm start
```
