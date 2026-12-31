import type { ProjectSpec } from '../types/studio';

/**
 * Red F1 Race Car (Prism template)
 * - Web-referenced 2026 F1 front nosecone, active-aero carbon front wing, halo & racing slicks
 * - Vivid cobalt-blue glossy studio sweep with reflective floor & trapdoor drop ending
 */
export const redF1CarProject: ProjectSpec = {
  id: 'red-f1-car-prism',
  title: 'Red F1 Race Car',
  templateId: 'prism',
  createdAt: '2026-12-31',
  imageUrl: '/projects/red-f1-car.jpg',
  imageLabel: 'Formula 1 Front View',
  backdrop: {
    name: 'Royal Cobalt Blue Sweep',
    topHex: '#1D4ED8',
    bottomHex: '#3B82F6',
    reflectiveFloor: true,
  },
  seed: 37641,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Dead-center 2026 crimson red Formula 1 front studio shot dropping column by column over cobalt blue before the trapdoor plunge.',
  socialCopy: {
    tiktokCaptions: [
      "Dropping a 2026 F1 race car into a Rubik's cube mosaic 🏎️ wait for that trapdoor ending! #cubecanvas #f1 #formula1 #rubikscube #mosaic",
      "Glossy red nosecone against cobalt blue looks unreal ✨ sound on for the ASMR drops. #cubecanvas #motorsport #asmr #rubiksmosaic #satisfying",
      "Who's your pick for the next F1 race? Comment below 🏁 #cubecanvas #racecar #racing #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Dropping a Red F1 Race Car on Rubik's Cubes 🏎️ #shorts",
      "Satisfying ASMR Formula 1 Cube Drop ✨ #f1",
      "Wait Until the Trapdoor Opens on This F1 Build 🏁 #rubikscube",
    ],
    youtubeDescriptions: [
      "Dropping a sleek crimson red Formula 1 car column by column into a Rubik's cube mosaic 🏎️ sharp carbon front wing and halo lock in right before the trapdoor opens! #cubecanvas #f1 #formula1 #rubikscube #shorts",
      "Sound on for this crisp ASMR Formula 1 Rubik's cube drop ✨ vivid scarlet red over a royal cobalt glossy stage. #cubecanvas #motorsport #asmr #rubiksmosaic #satisfying",
      "Built row by row until the entire race car falls straight into the void 🏁 rate this build 1–10 below! #cubecanvas #racecar #racing #oddlysatisfying #puzzleart",
    ],
  },
};
