import type { ProjectSpec } from '../types/studio';

/**
 * Brazil Flag (Neon template)
 * - Web-referenced official colors (#009C3B green, #FFDF00 diamond, #002776 globe, Ordem e Progresso)
 * - Generated 1:1 silky waving flag on deep vivid gold-yellow sweep
 */
export const brazilFlagProject: ProjectSpec = {
  id: 'brazil-flag-neon',
  title: 'Brazil Flag',
  templateId: 'neon',
  createdAt: '2026-12-31',
  imageUrl: '/projects/brazil-flag.jpg',
  imageLabel: 'Brazil Flag',
  backdrop: {
    name: 'Deep Gold Yellow Sweep',
    topHex: '#E5A000',
    bottomHex: '#FFD23F',
    reflectiveFloor: false,
  },
  seed: 58219,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Official Brazil flag generated from web reference colors and layout, spiraling inward on a deep vivid yellow stage.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Brazil flag out of Rubik's cubes 🇧🇷 that green, yellow, and blue hits so clean! #cubecanvas #brazil #brasil #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the crisp ASMR clicks. #cubecanvas #brazilflag #asmr #rubiksmosaic #satisfying",
      "Spiraling every star and stripe right into place 🔥 #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Brazil Flag on Rubik's Cubes 🇧🇷 #shorts",
      "Satisfying ASMR Brazil Flag Solve ✨ #brazil",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Brazil flag out of Rubik's cubes 🇧🇷 vivid emerald green, bright gold diamond, and royal blue globe with stars! Comment your country's flag for the next build. #cubecanvas #brazil #brasil #rubikscube #shorts",
      "Sound on for this satisfying ASMR Brazil flag Rubik's cube solve ✨ every glossy tile pops cleanly against that deep yellow stage. #cubecanvas #brazilflag #asmr #rubiksmosaic #satisfying",
      "From empty tray to bold Brazil flag right before the spiral exit 🔥 rate this build 1–10 in the comments! #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
