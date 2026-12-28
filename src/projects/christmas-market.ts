import type { ProjectSpec } from '../types/studio';

/**
 * Christmas Market (Neon template)
 * - 1:1 crop centered on the glowing Christmas tree & snowy market stalls
 * - Warm festive cranberry-amber studio sweep complementing the warm lights & red stockings
 */
export const christmasMarketProject: ProjectSpec = {
  id: 'christmas-market-neon',
  title: 'Christmas Market',
  templateId: 'neon',
  createdAt: '2026-12-28',
  imageUrl: '/projects/christmas-market.jpg',
  imageLabel: 'Christmas Market Snow',
  backdrop: {
    name: 'Festive Cranberry Sweep',
    topHex: '#5B1919',
    bottomHex: '#8F3B1F',
    reflectiveFloor: false,
  },
  seed: 71429,
  duration: 7.72,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Warm snowy Christmas market scene cropped cleanly 1:1 around the glowing tree and red stockings.',
  socialCopy: {
    tiktokCaptions: [
      "Making a cozy Christmas market Rubik's cube mosaic 🎄 wait for the final click. #cubecanvas #christmas #rubikscube #holidayvibes #mosaic",
      "Sound on for this satisfying winter market Rubik's cube build ✨ smells like hot cocoa already. #cubecanvas #christmasmarket #asmr #rubiksmosaic #satisfying",
      "Watching this snowy Christmas scene lock into place feels magical ❄️ rate it 1–10! #cubecanvas #christmastree #winterwonderland #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making a Cozy Christmas Market Rubik's Cube Mosaic 🎄 #shorts",
      "Satisfying ASMR Christmas Tree Rubik's Cube Solve ✨ #christmas",
      "Wait Until This Snowy Scene Locks Into Place ❄️ #rubikscube",
    ],
    youtubeDescriptions: [
      "Building a cozy snowy Christmas market out of Rubik's cubes 🎄 wait until the center cube clicks it all together! What holiday scene should I do next? #cubecanvas #christmas #rubikscube #holidayvibes #shorts",
      "Turn your sound up for this crisp ASMR Christmas market Rubik's cube mosaic ✨ warm lights, red stockings, and pure satisfaction. Drop a comment if you love winter builds! #cubecanvas #christmasmarket #asmr #rubiksmosaic #satisfying",
      "Every snowy stall and twinkling light comes alive right before the final lock ❄️ rate this holiday mosaic 1–10 in the comments! #cubecanvas #christmastree #winterwonderland #oddlysatisfying #puzzleart",
    ],
  },
};
