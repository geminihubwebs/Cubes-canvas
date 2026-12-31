import type { ProjectSpec } from '../types/studio';

/**
 * South Korea Flag (Neon template)
 * - Exact 1:1 high-contrast waving flag against bright blue sky
 * - Crisp sky-blue studio sweep making the white flag & red/blue Taegeuk pop
 */
export const southKoreaFlagProject: ProjectSpec = {
  id: 'south-korea-flag-neon',
  title: 'South Korea Flag',
  templateId: 'neon',
  createdAt: '2026-12-30',
  imageUrl: '/projects/south-korea-flag.jpg',
  imageLabel: 'South Korea Flag',
  backdrop: {
    name: 'Crisp Sky Blue Sweep',
    topHex: '#4CA6FF',
    bottomHex: '#94CEFF',
    reflectiveFloor: false,
  },
  seed: 41827,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Waving South Korea flag on crisp sky-blue backdrop with vivid white, red, blue, and black trigram contrast.',
  socialCopy: {
    tiktokCaptions: [
      "Making the South Korea flag out of Rubik's cubes 🇰🇷 that red and blue Taegeuk pops so clean! #cubecanvas #southkorea #korea #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the ASMR clicks. #cubecanvas #koreanflag #asmr #rubiksmosaic #satisfying",
      "Spiraling every white tile and black trigram right into place 🔥 #cubecanvas #flagart #taegeukgi #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making the South Korea Flag on Rubik's Cubes 🇰🇷 #shorts",
      "Satisfying ASMR South Korea Flag Solve ✨ #korea",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the South Korea flag (Taegeukgi) out of Rubik's cubes 🇰🇷 crisp white tiles, bold red and blue center, and sharp black trigrams! Comment your country's flag for the next build. #cubecanvas #southkorea #korea #rubikscube #shorts",
      "Sound on for this satisfying ASMR South Korea flag Rubik's cube solve ✨ every glossy corner snaps cleanly against that sky-blue stage. #cubecanvas #koreanflag #asmr #rubiksmosaic #satisfying",
      "From empty tray to bold South Korea flag before it spirals away 🔥 rate this build 1–10 in the comments! #cubecanvas #flagart #taegeukgi #oddlysatisfying #puzzleart",
    ],
  },
};
