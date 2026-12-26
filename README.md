# Birthday20 — Interactive 3D Birthday Experience

Built with **React 18**, **Vite 8 (Rolldown)**, **Three.js 0.169**, **React Three Fiber 8**, **drei**, **postprocessing**, **GSAP**, **Framer Motion**, and **Tailwind CSS**.

## Scripts

```bash
npm install
npm run dev              # local development server
npm run build            # production build -> dist/
npm run preview          # preview production build locally
npm run optimize:tulip   # rebuild public/models/tulips/Tulips-optimized.glb from scripts/source-models/Tulips.glb
```

## Project Structure

- `src/App.jsx` — Gate progression (`intro-scratch` → `countdown` → `lock` → `verify` → `puzzle` → `entered`) and lazy-loaded scene/game orchestration.
- `src/components/` — Core 3D scenes (`Scene.jsx`, `Entrance.jsx`, `Corridor.jsx`, `CorridorPortalDoor.jsx`, `Countdown3DScene.jsx`, `CameraRig.jsx`) and overlays (`IntroScratchOverlay.jsx`, `CountdownOverlay.jsx`, `PasswordLockOverlay.jsx`, `VerificationOverlay.jsx`, `PuzzleStageOverlay.jsx`, `FireworksBackdrop.jsx`).
- `src/components/memory-gallery/` — 31 floral memory frames and popup cards using `src/images/optimized/*.webp`.
- `src/components/mystery-game/` — 5 Gift Boxes corridor lock mini-game.
- `src/components/spin-wheel/` — 3D Magical Spin Wheel celebration door mini-game.
- `src/components/birthday-world/` — Garden, waterway, tulip arch, serial light tunnel, photo cards, skyshot fireworks, and celebration area.
- `src/components/cake-cutting/` — Interactive matchstick lighting, microphone candle blow, and cake slicing scene.
- `src/lib/` — Centralized graphics profile (`graphicsProfile.js`), WebGL context/visibility guard (`usePageVisible.js`), audio synthesis (`audio.js`), shared mini-card loader (`miniCardImages.js`), and motion state (`scrollState.js`).
- `public/models/` — Runtime GLB models served by Vite (`Cake`, `Gift`, `tulips/Tulips-optimized.glb`).
- `scripts/` — Offline model optimization scripts and source GLB (`scripts/source-models/Tulips.glb`).

## Deployment

Includes ready-to-use caching and SPA routing configs for both:
- **Vercel:** `vercel.json`
- **Netlify / Cloudflare Pages:** `public/_headers`

## Before Final Launch

1. Remove temporary dev buttons (`Skip`, `Preview`, `Move In`) across overlays if you want a strict real-time countdown & game flow.
2. Compress remaining large GLBs (`Birthday_Cake_Siva_Mah.glb`, `Luxury_Gift_Box.glb`) and `src/images/mini-cards/*.jpeg` if targeting lower-end 4G/mobile devices (see audit notes).
3. Test on real Android Chrome and iPhone Safari via `npx vite --host`.
