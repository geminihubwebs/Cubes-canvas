import type { ProjectSpec } from '../types/studio';

/**
 * Godzilla — Ocean Storm (Everest template)
 * - Category 1: Movies, TV, Anime & Cartoons (fictional character only — no real actors)
 * - Photorealistic movie frame: wet charcoal scales, glowing cyan-blue dorsal spines, ocean storm
 * - Deep storm sapphire sweep framing the electric-blue spines cleanly
 */
export const godzillaProject: ProjectSpec = {
  id: 'godzilla-everest',
  title: 'Godzilla',
  templateId: 'everest',
  createdAt: '2027-01-01',
  imageUrl: '/projects/godzilla.jpg',
  imageLabel: 'Godzilla',
  backdrop: {
    name: 'Storm Sapphire Sweep',
    topHex: '#0D2538',
    bottomHex: '#1C4A6B',
    reflectiveFloor: false,
  },
  seed: 74219,
  duration: 10.96,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Photorealistic storm-lit Godzilla rising from dark ocean waves with glowing electric cyan-blue dorsal spines.',
  socialCopy: {
    tiktokCaptions: [
      "Building Godzilla out of Rubik's cubes 🦖⚡ those glowing blue spines look insane! #cubecanvas #godzilla #movies #rubikscube #mosaic",
      "Sound on for the crisp ASMR clicks right into the storm reveal 🔥 #cubecanvas #kaiju #asmr #rubiksmosaic #satisfying",
      "Which movie monster or character should we build next? Comment below 🎬 #cubecanvas #monsterverse #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making Godzilla on Rubik's Cubes 🦖 #shorts",
      "Satisfying ASMR Godzilla Cube Solve ⚡ #movies",
      "Watch Those Blue Spines Lock In 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building Godzilla rising out of stormy ocean waves out of Rubik's cubes 🦖 wet dark scales and glowing electric cyan-blue dorsal spines against a deep storm sapphire sweep! Which movie character next? #cubecanvas #godzilla #movies #rubikscube #shorts",
      "Sound on for this crisp ASMR Godzilla Rubik's cube solve ⚡ watch the outer border build before the center snaps home. #cubecanvas #kaiju #asmr #rubiksmosaic #satisfying",
      "Storm energy rebuilt cube by cube 🎬 rate this build 1–10 below! #cubecanvas #monsterverse #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
