import type { ProjectSpec } from '../types/studio';

/**
 * United Kingdom Flag — Union Jack (Neon template)
 * - Category 2: Flags & National Symbols — Slot A (1 of 2 daily flags)
 * - Official Pantone colors: royal navy (#012169), white, crimson red (#C8102E)
 * - Hoisted on silver flagpole w/ brass finial ball against rich saturated blue sky & soft white clouds
 * - SFX-only (no verified local public-domain instrumental anthem MP3 bundled)
 */
export const ukFlagProject: ProjectSpec = {
  id: 'uk-flag-neon',
  title: 'UK Flag',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/uk-flag.jpg',
  imageLabel: 'United Kingdom Flag',
  backdrop: {
    name: 'Deep Royal Sky Sweep',
    topHex: '#175BB8',
    bottomHex: '#358AE8',
    reflectiveFloor: false,
  },
  seed: 29683,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Photorealistic waving Union Jack hoisted on a silver flagpole with brass finial ball against a deep saturated blue sky with soft white clouds.',
  socialCopy: {
    tiktokCaptions: [
      "Making the UK flag out of Rubik's cubes 🇬🇧 crisp red, white, and navy against that blue sky! #cubecanvas #uk #unionjack #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the crisp ASMR clicks. #cubecanvas #flags #asmr #rubiksmosaic #satisfying",
      "Watch the Union Jack spiral straight into place 🔥 #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the UK Flag on Rubik's Cubes 🇬🇧 #shorts",
      "Satisfying ASMR Union Jack Cube Solve ✨ #uk",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the United Kingdom Union Jack waving on a silver flagpole against a rich blue sky out of Rubik's cubes 🇬🇧 crisp royal navy, pure white, and bold red stripes! Comment your country's flag next. #cubecanvas #uk #unionjack #rubikscube #shorts",
      "Sound on for this crisp ASMR UK flag Rubik's cube solve ✨ every piece spirals right into place. #cubecanvas #flags #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to full waving Union Jack before it spirals away 🔥 rate it 1–10 below! #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
