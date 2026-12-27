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

## Standing Background Music Rule (All Projects With BGM)

- **Mood matching**: Always choose or produce background music that matches the mood of the specific subject (character, flower, object, movie, or theme) featured in the mosaic.
- **Volume balance**: Keep background music at **30%–40% volume relative to SFX** (`volume: 0.35` default when SFX are normalized around `1.0`) so pops, drops, and Rubik cranks stay crisp and prominent.
- **Smooth fades**: Always apply a **3-second fade-in** at the start (`fadeInSec: 3`) and a **3-second fade-out** at the end (`fadeOutSec: 3`) in both live preview and offline MP4 exports.
- **Local storage**: Save audio tracks locally under `public/music/` and attach them via the `bgm` field (`BgmTrackConfig`) on the template or project spec so live preview and GitHub Actions exports always stay offline-safe and frame-accurate.

