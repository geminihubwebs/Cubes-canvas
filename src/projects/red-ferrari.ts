import type { ProjectSpec } from '../types/studio';

/**
 * Red Ferrari (Prism template)
 * - Exact 1:1 studio photo of a metallic red Ferrari with yellow brake calipers
 * - Glossy dark-crimson reflective studio floor matching the paint reflection
 */
export const redFerrariProject: ProjectSpec = {
  id: 'red-ferrari-prism',
  title: 'Red Ferrari',
  templateId: 'prism',
  createdAt: '2026-12-29',
  imageUrl: '/projects/red-ferrari.jpg',
  imageLabel: 'Red Ferrari Studio',
  backdrop: {
    name: 'Glossy Crimson Black',
    topHex: '#140A0B',
    bottomHex: '#2B0E11',
    reflectiveFloor: true,
  },
  seed: 52841,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Exact 1:1 studio shot of a red Ferrari dropping column by column onto a glossy reflective floor.',
  socialCopy: {
    tiktokCaptions: [
      "Dropping a red Ferrari into a Rubik's cube mosaic 🏎️ that glossy finish hits different. #cubecanvas #ferrari #supercars #rubikscube #mosaic",
      "Sound on for those crisp clicks ✨ wait for the surprise trapdoor ending! #cubecanvas #carsoftiktok #asmr #rubiksmosaic #satisfying",
      "Name your dream car and I'll build it next 🔥 this red Ferrari looks unreal. #cubecanvas #cars #sportscar #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Dropping a Red Ferrari on Rubik's Cubes 🏎️ #shorts",
      "Satisfying ASMR Ferrari Rubik's Cube Build ✨ #ferrari",
      "Wait For the Ending on This Supercar Build 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Dropping a sleek red Ferrari straight onto a glossy studio floor before the surprise ending 🏎️ comment your dream car for the next build! #cubecanvas #ferrari #supercars #rubikscube #shorts",
      "Turn the volume up for this crisp ASMR red Ferrari Rubik's cube build ✨ those glossy reflections look insane. #cubecanvas #carsoftiktok #asmr #rubiksmosaic #satisfying",
      "Column by column, this Italian icon locks into place right before the trapdoor plunge 🔥 rate it 1–10 below! #cubecanvas #cars #sportscar #oddlysatisfying #puzzleart",
    ],
  },
};
