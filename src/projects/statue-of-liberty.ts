import type { ProjectSpec } from '../types/studio';

/**
 * Statue of Liberty (Prism template)
 * - Exact 1:1 square low-angle shot of Lady Liberty with glowing golden torch
 * - Glossy black-patina reflective studio floor echoing the oxidized copper tones
 */
export const statueOfLibertyProject: ProjectSpec = {
  id: 'statue-of-liberty-prism',
  title: 'Statue of Liberty',
  templateId: 'prism',
  createdAt: '2026-12-28',
  imageUrl: '/projects/statue-of-liberty.jpg',
  imageLabel: 'Lady Liberty',
  backdrop: {
    name: 'Glossy Patina Black',
    topHex: '#0F1415',
    bottomHex: '#1E2B2A',
    reflectiveFloor: true,
  },
  seed: 47583,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Exact 1:1 Statue of Liberty portrait dropping column-by-column onto a glossy black reflective studio floor.',
  socialCopy: {
    tiktokCaptions: [
      "Dropping the Statue of Liberty into a Rubik's cube mosaic 🗽 wait for that ending! #cubecanvas #statueofliberty #nyc #rubikscube #mosaic",
      "Sound on for those crisp sky-drop clicks ✨ Lady Liberty looks unreal in 3D. #cubecanvas #newyork #asmr #rubiksmosaic #satisfying",
      "That trapdoor drop at the end gets me every single time 🤯 which landmark next? #cubecanvas #landmarks #travel #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Dropping the Statue of Liberty on Rubik's Cubes 🗽 #shorts",
      "Satisfying ASMR Lady Liberty Rubik's Cube Build ✨ #nyc",
      "Wait For the Trapdoor Ending on This Build 🤯 #rubikscube",
    ],
    youtubeDescriptions: [
      "Every piece of the Statue of Liberty drops straight onto a glossy black floor before the surprise ending 🗽 which world landmark should I build next? #cubecanvas #statueofliberty #nyc #rubikscube #shorts",
      "Turn your volume up for this crisp ASMR Statue of Liberty Rubik's cube build ✨ watching that golden torch line up feels so satisfying. #cubecanvas #newyork #asmr #rubiksmosaic #satisfying",
      "From the sky drop straight to the clean overhead reveal and trapdoor plunge 🤯 rate this New York icon 1–10 below! #cubecanvas #landmarks #travel #oddlysatisfying #puzzleart",
    ],
  },
};
