import type { ProjectSpec } from '../types/studio';

/**
 * India Flag (Everest template)
 * - Exact 1:1 square image showing the Indian tricolor flying boldly against blue sky
 * - Vivid cerulean studio sweep echoing the open sky behind the flag
 */
export const indiaFlagProject: ProjectSpec = {
  id: 'india-flag-everest',
  title: 'India Flag',
  templateId: 'everest',
  createdAt: '2026-12-28',
  imageUrl: '/projects/india-flag.jpg',
  imageLabel: 'India Tricolor',
  backdrop: {
    name: 'Cerulean Sky Sweep',
    topHex: '#1C4E80',
    bottomHex: '#3A82B5',
    reflectiveFloor: false,
  },
  seed: 62911,
  duration: 10.96,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Exact 1:1 waving India flag against clear blue sky — saffron, white, Ashoka Chakra, and green pop cleanly.',
  socialCopy: {
    tiktokCaptions: [
      "Making the India flag Rubik's cube mosaic 🇮🇳 wait for the center wheel to lock in! #cubecanvas #india #indiaflag #rubikscube #mosaic",
      "So satisfying watching the tricolor come together ✨ comment your country's flag next! #cubecanvas #tiranga #asmr #rubiksmosaic #satisfying",
      "Those saffron, white, and green stripes look unreal on Rubik's cubes 🔥 #cubecanvas #bharat #flagart #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making the India Flag Rubik's Cube Mosaic 🇮🇳 #shorts",
      "Satisfying ASMR India Tricolor Rubik's Cube Solve ✨ #india",
      "Watch the Ashoka Chakra Lock Into Place 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the India tricolor flag out of Rubik's cubes 🇮🇳 watch the center cube lock the Ashoka Chakra right into place! Drop your country flag below for the next video. #cubecanvas #india #indiaflag #rubikscube #shorts",
      "Sound on for this super crisp ASMR India flag Rubik's cube mosaic ✨ every twist clicks cleanly before the vortex ending. #cubecanvas #tiranga #asmr #rubiksmosaic #satisfying",
      "Saffron, white, and green flying bright against a deep blue studio backdrop 🔥 rate this flag mosaic 1–10 in the comments! #cubecanvas #bharat #flagart #oddlysatisfying #puzzleart",
    ],
  },
};
