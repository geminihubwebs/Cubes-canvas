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
- **Rolling cleanup rule:** Whenever creating a **new batch** of projects, **delete all previous project `.ts` files inside `src/projects/` and their images inside `public/projects/`** first (and unregister them from `src/projects/index.ts`) to keep the app and repo lightweight.
- Always **assign/rotate the best-fitting template** (`everest`, `prism`, `swiss`, `neon`) automatically unless the user specifies one — never give two similar subjects (e.g., two portraits of the same person) the same template.
- Always **pick a fresh, rich, popping complementary studio backdrop** matched to the artwork colors — **no shade is forced** (deep yellow, light yellow, emerald green, lemon green, deep forest green, royal blue, navy blue, dark blue, sky blue, vivid orange, white, etc. are all great whenever they make the mosaic and dark tray pop). Avoid muddy brown or dull washed-out tones.
- **Automated 5-project workflow (when asked to generate 5 new projects):** Randomly pick 5 distinct categories from the genre pool with no bias toward any single genre, run `search_web` first for real-world visual references (exact colors, proportions, details), then generate crisp `1:1` mosaic-ready artwork via `generate_image` grounded in those references.
- **Permanent flag composition rule:** Whenever generating a country flag, **always** show the full flag **hoisted on a silver/metal flagpole with a finial ball, naturally waving in the breeze against a bright blue sky with soft clouds** (never flat full-bleed graphics). Avoid repeating flags already done before (e.g., India, South Korea, Brazil, Japan).
- **Framing rule (no forced close-ups):** Do **not** generate tight close-up crops unless strictly necessary — prefer balanced medium or full-subject shots with natural breathing room around the subject.
- Always **generate a unique random `seed`** so scramble/solve order, spiral/flip arrangement, and spin directions are freshly varied every time.
- Always **verify real SFX audio cues attach automatically** (`compileChoreography(templateId, seed).sfxCues.length > 0`) and keep the project's `duration` synced exactly to its compiled choreography.

## Standing Background Music Rule (All Projects With BGM)

- **Mood matching**: Always choose or produce background music that matches the mood of the specific subject (character, flower, object, movie, or theme) featured in the mosaic.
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

## Daily 5-Shorts Pinterest Image Search Workflow

Whenever the user asks for their **daily 5 Shorts images** (or "give me 5 images to search on Pinterest"):

1. **Always output 5 exact copy-ready Pinterest search queries** — formatted clearly so each query can be copied with one tap.
2. **MANDATORY suffix rule**: Every single Pinterest search query **must end with `square image`** (no exceptions).
3. **5 different genres per day**: Never give 5 of the same type in one day. Rotate cleanly across 5 distinct high-recognition categories so the channel feed stays fresh and exciting.
4. **Mosaic readability rule (15×15 front tiles on 5×5 cubes)**: Prefer subjects that are **instantly recognizable in under 0.5 seconds** — centered close-ups, bold contrasting colors, clean silhouettes, and minimal background clutter. Avoid wide crowded scenes or tiny unreadable text.
5. **Trending & timely picks (NO generic fireworks!)**: Whenever recommending a **movie cover art / character** or **seasonal image**, check what is actually trending/in-season right now. **Never** write plain `"fireworks"` queries without a clear holiday/season label/theme — always name the specific celebration (e.g., `Happy New Year 2027 gold aesthetic square image` or `Merry Christmas tree cozy lights square image`) so Pinterest returns clear seasonal images with meaning/text.
6. **Avoid repeats**: Skip characters or images already used recently.

### Performance Insights & Variety Rule (Updated Dec 30, 2026)
- **Randomize freely every day:** It is **not** compulsory to include a musician, painting, landmark, or flag in every batch. Shuffle unpredictably across the full genre pool so the channel stays fresh and tests new viral hits.
- **Top breakout winners so far:** Country flags (**India Flag: 26k+**) and trending blockbuster posters (**Dune: Part Three: 22k+**).
- **Strong baseline:** Christmas Market (4.3k), Dr. Doom (4k), Big Ben (4k), Statue of Liberty (1k+ same morning) with **50–70% stayed-to-watch** rates.

### High-Recognition Genre Pool (Rotate 5 Per Day)
- **Trending Movie / TV / Anime Characters** — iconic close-up faces, masks, helmets (e.g., superheroes, anime leads, Pixar/DreamWorks characters)
- **Trending Movie Posters / Cover Art** — current viral box office & streaming hits with bold central artwork
- **Singers & Music Artists** — globally famous singers, rappers, and icons in bold high-contrast close-up portraits
- **Famous Public Art & Classic Paintings** — iconic artworks recognized worldwide (e.g., *Mona Lisa*, *The Starry Night*, *The Great Wave*, *Girl with a Pearl Earring*, *The Scream*)
- **Supercars & Iconic Vehicles** — dramatic front or 3/4 studio shots (sports cars, F1 cars, motorcycles, planes)
- **Flags & National Symbols** — bold geometric colors (read ultra-sharp on Rubik's cube tiles — proven breakout winner!)
- **Famous Landmarks & Public Places** — Statue of Liberty, Grand Canyon, Eiffel Tower, Pyramids, Big Ben, Mount Fuji, Colosseum
- **App Icons & Iconic Logos** — clean rounded icons & recognizable symbols (music, gaming, social, tech brands)
- **Actors & Public Figures** — crisp high-contrast close-up portraits of globally famous faces & athletes
- **Video Game Characters & Icons** — bold stylized characters and emblems
- **Sports Icons, Crests & Trophies** — iconic trophies, balls, jerseys, club badges
- **Animals & Wildlife** — bold symmetrical close-up portraits (lion, tiger, panda, eagle, shark, butterfly)
- **Food, Flowers & Everyday Objects** — vibrant macro shots on clean backgrounds (rose, strawberry, donut, burger, camera)
- **Seasonal & Holiday Pictures** — fireworks, New Year themes, winter cabin/snow, autumn maple leaf, Halloween pumpkin, beach sunset, cherry blossoms

### Example Daily Query Format
- `1.` `<Genre>` — `<exact query ending in square image>`
- Always pick **1–2 bold crowd-pullers** (trending movie/character, singer, or celebrity), **1 crisp geometric icon/flag/logo**, **1 world landmark, classic art, or car/animal**, and **1 timely seasonal or wildcard visual**.

