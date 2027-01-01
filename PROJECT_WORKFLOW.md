# Cube Canvas — Future Project Workflow

Every future video project is a standalone TypeScript file inside `src/projects/` so it can be added or deleted cleanly anytime without touching the core studio engine or the four permanent templates (`Everest`, `Prism`, `Swiss`, `Neon`).

## Creating a New Project (6 Steps)

1. **Upload 1 image & choose 1 template**
   - Save the artwork image locally under `public/projects/<slug>.jpg` (or `.png`).
   - Choose one of the four permanent templates: `everest`, `prism`, `swiss`, or `neon`.

2. **Create a standalone project file**
   - Add `src/projects/<slug>.ts` exporting a `ProjectSpec` object:

   ```ts
   import type { ProjectSpec } from '../types/studio';

   export const myProject: ProjectSpec = {
     id: 'my-project-slug',
     title: 'My Project Title',
     templateId: 'everest', // 'everest' | 'prism' | 'swiss' | 'neon'
     createdAt: '2026-12-23',
     imageUrl: '/projects/my-project-slug.jpg',
     imageLabel: 'Artwork Name',
     backdrop: {
       name: 'Random Studio Sweep',
       topHex: '#4F6272',     // Auto-selected tasteful matte/gloss sweep
       bottomHex: '#7A8D9C',
       reflectiveFloor: false, // true when using 'prism'
     },
     seed: 88241, // Random seed -> fresh scramble, solve order & spin directions
     duration: 10.3, // Match chosen template duration
     fps: 60,
     width: 1080,
     height: 1920,
   };
   ```

3. **Keep the tray identical, randomize the studio backdrop**
   - The matte charcoal-black tray box (`#181C20`) **never** changes.
   - Automatically pick a fresh, tasteful gradient studio background color that complements the uploaded artwork (unless a specific color is requested afterward).

4. **Randomize the scramble & solve seed**
   - Pick a fresh integer `seed` so center-cube scramble/solve move order and subtle flying spin directions look unique on every project.

5. **Preserve the template's exact ending & SFX cues**
   - Frame `0` and the final `0.5s` loop tail always show the empty dark tray at the exact starting camera angle.
   - Each template's permanent ending and local MP3 sound cues under `public/sfx/` attach automatically via `compileChoreography(templateId, seed)`.

6. **Register the project in `src/projects/index.ts`**
   - Import the standalone file and add it to the `PROJECTS` array. It immediately appears inside:
     - **Projects** tab (searchable & filterable)
     - **Vault → Images** tab (under Project Images)
     - **Active** tab (with its full non-truncated `id` ready for GitHub Actions MP4 export)
   - Deleting a project later is simply removing its file from `src/projects/` and its line from `src/projects/index.ts`.

### Automatic Guarantee on Every New Project (No Reminder Needed)
- **Daily 10-video Batch 1 + Batch 2 workflow:**
  - **Batch 1 (`"generate project batch one"`):** Delete all previous project `.ts` files inside `src/projects/` and their images inside `public/projects/` (and clear `src/projects/index.ts`), create **5 fresh projects** (one each from Core Categories **1–5**) using template split **`Neon: 2, Everest: 1, Prism: 1, Swiss: 1`**, and **STOP and wait** for Batch 2.
  - **Batch 2 (`"generate project batch two"`):** **Keep all 5 Batch 1 projects untouched**, verify which categories and templates Batch 1 already used, and create **5 more fresh projects** (one each from Core Categories **6–10**; during holiday months like December/January, **#11 Seasonal & Holiday** may randomly replace one slot) using **`Neon: 2, Everest: 1, Prism: 1, Swiss: 1`** so all **10 videos** sit together ready for one-click **Export & Publish**.
- **Permanent 10-video template quota:** **`Neon: 4`, `Everest: 2`, `Prism: 2`, `Swiss: 2`** *(default; fast renders on Neon + balanced variety across all 4 looks — can also switch to `Neon: 3, Everest: 3, Prism: 2, Swiss: 2` anytime if requested)*. Always assign/rotate the best-fitting template inside those counts.
- **NO real human beings / NO Singers / NO Actors:** **Singers & Music Artists is permanently scrapped** and replaced by a **2nd Flag slot** (every 10-video daily set has **2 Flags**; templates may be the same or different). In Movies/TV/Anime, show **fictional characters in-character/in-costume, anime/cartoon characters, or posters only** — never standalone real actors or real people.
- Always **pick a fresh, rich, popping complementary studio backdrop** matched to the artwork colors — **no shade is forced** (deep yellow, light yellow, emerald green, lemon green, deep forest green, royal blue, navy blue, dark blue, sky blue, vivid orange, white, etc. are all great whenever they make the mosaic and dark tray pop). Avoid muddy brown or dull washed-out tones.
- **Brand-color matching rule for App Icons & Logos:** Always match the studio background to the **app/brand's real official color palette** (e.g., **YouTube** → clean white or deep charcoal/black, **never** blue; **Spotify** → deep emerald/dark charcoal; **Snapchat** → yellow).
- **Strict photorealistic image rule:** Run `search_web` first for real-world visual references (exact colors, proportions, details), then generate **ultra-realistic, photographic `1:1` mosaic-ready artwork** via `generate_image`. **Never** generate pixel art, line art, painterly/stylized illustrations, or obvious AI-generated art.
- **Permanent flag composition rule:** Whenever generating a country flag, **always** show the full flag **hoisted on a silver/metal flagpole with a finial ball, naturally waving in the breeze against a rich, saturated sky-blue sky with distinct soft white clouds (never a pure, pale, or washed-out white sky)** so white flag fabric and metallic poles pop sharply like the South Korea reference photo (never flat full-bleed graphics). Avoid repeating flags already done before (e.g., India, South Korea, Brazil, Japan, Mexico, UK).
- **Flag background audio rule:** For country flags only, check for a strictly **public-domain instrumental national anthem** for that exact country (never vocals/spoken words, never another country's track). If no verified public-domain instrumental is available, use normal Rubik's cube SFX only.
- **Framing rule (no forced close-ups):** Do **not** generate tight close-up crops unless strictly necessary — prefer balanced medium or full-subject shots with natural breathing room around the subject.
- **Default export schedule:** **Custom date & time** set to the next upcoming **6:00 AM Nigerian time (`Africa/Lagos`, UTC+1)** (today if before 6:00 AM WAT, tomorrow if past 6:00 AM WAT) with **2 Hours** default spacing (`6 AM, 8 AM, 10 AM, 12 PM, 2 PM, 4 PM, 6 PM, 8 PM, 10 PM, 12 AM` WAT).
- Always **generate a unique random `seed`** so scramble/solve order, spiral/flip arrangement, and spin directions are freshly varied every time.
- Always **verify real SFX audio cues attach automatically** (`compileChoreography(templateId, seed).sfxCues.length > 0`) and keep the project's `duration` synced exactly to its compiled choreography.

## Standing Background Music Rule (All Projects With BGM)

- **Mood matching**: Always choose or produce background music that matches the mood of the specific subject featured in the mosaic. For **Shorts**, most categories (cars, animals, sports, logos, landmarks, games, tech) stay **SFX-only**; **Flags** may use a verified **public-domain instrumental national anthem** (zero vocals, exact country only) when available.
- **Volume balance**: Keep background music at **30%–40% volume relative to SFX** (`volume: 0.35` default when SFX are normalized around `1.0`) so pops, drops, and Rubik cranks stay crisp and prominent.
- **Smooth fades**: Always apply a **3-second fade-in** at the start (`fadeInSec: 3`) and a **3-second fade-out** at the end (`fadeOutSec: 3`) in both live preview and offline MP4 exports.
- **Local storage**: Save audio tracks locally under `public/music/` and attach them via the `bgm` field (`BgmTrackConfig`) on the template or project spec so live preview and GitHub Actions exports always stay offline-safe and frame-accurate.
- **Current Atlas default track**: `"Deliberate Thought"` by Kevin MacLeod (`incompetech.com`), saved as `public/music/atlas-deliberate-thought.mp3` (177.5s — longer than the video with zero looping, normalized to `-18 LUFS` / `-2.0 dB` peak, subtle calm electronic bed with no big orchestral hits). License: Creative Commons: By Attribution 4.0 (`http://creativecommons.org/licenses/by/4.0/`).

## Long-Form Atlas Thumbnail & Title Rules

Full research notes live in [`THUMBNAIL_STRATEGY.md`](./THUMBNAIL_STRATEGY.md). Summary required for every new **Atlas** project:

- **3 Distinct 1280×720 Thumbnails (`socialCopy.thumbnails`)**: Rendered under **YouTube Descriptions** with a top-right download button on each card (JPEG `0.92`, guaranteed `< 2 MB`, bottom-right timestamp corner kept clear):
  1. `pure-visual` — Zero text, high-contrast tilted 3D Rubik's mosaic portrait against dark void.
  2. `before-after` — Vertical split from scrambled cubes (left) to completed mosaic portrait (right).
  3. `curiosity-hook` — Macro close-up portrait + bold 2–3 word hook badge in the upper-left/left safe zone.
- **Strict Non-Repetition Rule**: Whatever text appears inside the thumbnail **must never** be repeated verbatim in the YouTube title. Let the thumbnail spark curiosity visually and let the title expand on the story.
- **Casual Human Copy**: Never mention internal studio counts (cube count or move count) in titles, captions, or descriptions unless explicitly requested.

## Official 10 Daily Core Categories (+ 11th Holiday Bonus)

> **Food, Flowers, Singers/Musicians, and real human actors are permanently removed.** Create **1 project per category every day** across **Batch 1 (Categories 1–5)** and **Batch 2 (Categories 6–10)**. Every daily 10-video set includes **2 distinct Flags**.

### Batch 1 (Categories 1–5)
1. **Movies, TV, Anime & Cartoons (Characters Only)** — fictional movie characters (in-costume/in-character only, e.g., Iron Man suit, Godzilla), anime/cartoon characters, or movie/anime posters. **NO real actors or real people.**
2. **Flags & National Symbols — Slot A** — hoisted on a silver/metal flagpole waving against a **rich, saturated sky-blue sky with distinct soft white clouds (never pure/pale white sky)**; optional public-domain **instrumental** national anthem BGM (exact country only, zero vocals, otherwise SFX-only).
3. **Classic Art & Famous Landmarks** — merged category: famous public art, classic paintings (*Mona Lisa*, *Starry Night*, *The Great Wave*), and world landmarks/public places (*Eiffel Tower*, *Taj Mahal*, *Big Ben*, *Pyramids*).
4. **Supercars & Iconic Vehicles** — photorealistic front or 3/4 shots (supercars, F1 cars, motorcycles, planes).
5. **Flags & National Symbols — Slot B (2nd Flag)** — second distinct country flag every day with the exact same flagpole + rich blue sky + soft clouds rule (template chosen randomly — may match or differ from Slot A).

### Batch 2 (Categories 6–10)
6. **App Icons & Iconic Logos** — clean realistic icons and logos with **brand-accurate background colors** (e.g., YouTube on white/charcoal — never blue; Spotify on deep emerald/charcoal).
7. **Sports (Trophies, Club Crests & Stadiums)** — photorealistic trophies, team crests/logos, stadiums, or gear across football, basketball, etc. **NO real human athlete portraits.**
8. **Animals & Wildlife** — photorealistic medium/full-subject wildlife photographs with natural breathing room (lion, tiger, panda, eagle, shark, etc.).
9. **Modern Popular Video Games** — **currently popular/active games only** (e.g., PUBG Mobile, Free Fire, Fortnite, Minecraft, Call of Duty Mobile, GTA, Roblox, Elden Ring) — realistic iconic gear/scenes or crisp game **app icons** (no forgotten retro games unless requested).
10. **Space, Science & Iconic Tech** — photorealistic cosmic scenes, planets, black holes, rockets, nebulae, and iconic modern tech.

### Bonus Category #11 (Holiday Months Only)
11. **Seasonal & Holiday Pictures** — **ignored on normal months.** Only included during holiday months/seasons (e.g., December, January New Year), when it may randomly rotate in alongside the core 10. Never use generic plain "fireworks" without a clear celebration theme.

### Performance Insights
- **Top breakout winners so far:** Country flags (**India Flag: 26k+**) and trending blockbuster posters (**Dune: Part Three: 22k+**).
- **Strong baseline:** Christmas Market (4.3k), Dr. Doom (4k), Big Ben (4k), Statue of Liberty (1k+ same morning) with **50–70% stayed-to-watch** rates.

## Future Shorts Template Concept — Doubling Cubes (Saved, Not Built Yet)

> **Status:** Concept saved for future A/B testing after evaluating the current 4 templates (`Everest`, `Prism`, `Swiss`, `Neon`). **Do not build yet.**

### Reference Mechanics Observed (`26.5s` screen recording, ~`16s` seamless loop)
- **Setup:** Square beveled dark pedestal floating on a neutral grey vertical studio sweep (slightly tilted 3/4 view, gradually leveling out toward the final reveal).
- **Power-of-2 doubling grid:** `1 → 2 → 4 → 8 → 16 → 32 → 64 → 128 → 256 → 512 → 1,024 → 2,048 → 4,096 → 8,192 → 16,384`, alternating X/Y subdivisions (`1×1 → 2×1 → 2×2 → 4×2 → 4×4 → … → 128×128`) so the grid footprint stays locked to the pedestal while pieces shrink and sharpen from abstract color blocks into the full image.
- **Motion & loop:** Each doubling step bounces slightly off the dark glossy surface; at `16,384` the grid settles crisp and flat for the payoff hold, then fast motion-blurred **reverse-merges back down** (`16,384 → … → 512 → 4 → 2 → 1`) into a seamless loop.
- **3-beat top text overlay:** Bold centered tabular counter + curiosity hook that switches across three beats (`1–128`: guess-the-subject + target count; `256–4,096`: mid-build suspense hook; `8,192–16,384`: counter turns accent yellow + payoff prompt).
- **Exclusions:** Exclude creator handles, platform UI, watermarks, and human clips if ever built.

### Proposed Original Cube Canvas Transformation (**Cubes, Not Marbles**)
- **Hero → Micro-Cubes hybrid:** Start at **`1`** with a crisp beveled **3D Rubik's Cube** hovering over our signature matte-charcoal beveled tray (`#181C20`). Instead of organic marble mitosis, **cleave/slice** it cleanly along glowing seam planes (`1 → 2 → 4 → 8 → … → 4,096` or `16,384`) into **chamfered glossy flat-top micro-cubes** rendered via Three.js `InstancedMesh` (keeps colors razor-sharp at high counts and fast in headless exports; avoids muddying the image with tiny unreadable 3×3 stickers past `256`).
- **Signature motion & look:** Alternate X/Y **slice-and-snap drops** with crisp hydraulic micro-bounces, subtle specular floor reflections, and a gentle vivid studio sweep matched to the artwork.
- **Audio:** Pitched ASMR wooden/plastic **Rubik click → crisp ceramic snap → rapid cascade swoosh** synced to every power-of-2 split, landing in a resonant lock-in thud at the final reveal.
- **Loop exit:** Fast magnetic reverse-collapse / re-stack back into the single hero Rubik's Cube so the loop starts clean on frame `0`.

## Future Shorts Template Concept — 3D Relief / Sliced Half-Sculpture (Saved, Not Built Yet)

> **Status:** Concept saved for future consideration. **Do not build yet.**

### Core Concept
- **Format & duration:** **Short (`9:16`, ~`18–22 seconds`)** so viewers get two crisp cube solves, kinetic build waves, and a slow low-angle depth reveal without losing retention.
- **Best grid sweet spot:** **`6×6` or `8×8` of `3×3` Rubik's cubes (`36–64` cubes)** — universally recognizable `3×3` look, fast cloud renders, and large enough per cube that sliced 3D pieces read clearly while spinning (vs. heavy `5×5` cubie counts or tiny `10×10` cubes).
- **Stage & lighting:** **No tray / no walls** — open **glossy reflective studio floor** so side profiles, raised 3D height, and crisp cast shadows read cleanly. Pair with **raking low-angle side key light** to carve dramatic shadows across the relief.
- **Two feasible 3D depth modes:**
  1. **Tier 1 — True Half-Sculpt Mode (objects & icons, or future `.glb` uploads):** Detailed procedural Three.js 3D object (e.g., strawberry with leaves/seeds, trophy, app icon, planet, waving flag) sliced cleanly in half (back discarded), divided along the cubie grid, and mounted to each moving cubie so real 3D chunks rotate and cast shadows.
  2. **Tier 2 — 3D Bas-Relief Height Tiles (works on *any* image):** Convert any AI image into a true 3D height/depth relief so foreground features rise off each cubie surface while backgrounds stay recessed.
- **Signature motion rhythm:** Early outer-cube solve teaser → fast cascading build waves → close-up hovering **center hero cube solve** showing raised 3D pieces locking flush → **dramatic low-angle orbit reveal** skimming above the reflective floor → clean seamless exit.



