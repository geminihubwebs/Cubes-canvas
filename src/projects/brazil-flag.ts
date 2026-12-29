import type { ProjectSpec } from '../types/studio';

/**
 * Brazil Flag & Christ the Redeemer (Everest template)
 * - Crisp 720×720 center crop framing the blue globe, yellow diamond, green bands & golden statue silhouette
 * - Vivid Rio emerald-green studio sweep matching the iconic flag
 */
export const brazilFlagProject: ProjectSpec = {
  id: 'brazil-flag-everest',
  title: 'Brazil Flag',
  templateId: 'everest',
  createdAt: '2026-12-29',
  imageUrl: '/projects/brazil-flag.jpg',
  imageLabel: 'Brazil Flag',
  backdrop: {
    name: 'Rio Emerald Sweep',
    topHex: '#12592B',
    bottomHex: '#228B44',
    reflectiveFloor: false,
  },
  seed: 77521,
  duration: 10.32,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Vibrant 1:1 Brazil flag fused with Christ the Redeemer at golden sunset.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Brazil flag Rubik's cube mosaic 🇧🇷 that golden sunset hits unreal! #cubecanvas #brazil #brasil #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the ASMR solve! #cubecanvas #rio #asmr #rubiksmosaic #satisfying",
      "Green, yellow, blue, and Christ the Redeemer locking right into place 🔥 #cubecanvas #flagart #southamerica #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making the Brazil Flag Rubik's Cube Mosaic 🇧🇷 #shorts",
      "Satisfying ASMR Brazil Sunset Rubik's Cube Solve ✨ #brazil",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the vibrant Brazil flag with Christ the Redeemer glowing at sunset out of Rubik's cubes 🇧🇷 comment your country's flag so I can make it next! #cubecanvas #brazil #brasil #rubikscube #shorts",
      "Turn up the volume for this crisp ASMR Brazil flag Rubik's cube build ✨ watching that yellow and blue snap together feels amazing. #cubecanvas #rio #asmr #rubiksmosaic #satisfying",
      "Pure Rio energy right before the fast reverse vortex pulls it back in 🔥 rate this flag mosaic 1–10 below! #cubecanvas #flagart #southamerica #oddlysatisfying #puzzleart",
    ],
  },
};
