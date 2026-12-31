import type { ProjectSpec } from '../types/studio';

/**
 * Interstellar — Gargantua Black Hole (Prism template)
 * - Exact 1:1 cosmic shot of Gargantua's glowing orange accretion disk and Endurance station
 * - Vivid tangerine-orange glossy studio sweep contrasting with Prism's dark open trapdoor pit
 */
export const interstellarBlackHoleProject: ProjectSpec = {
  id: 'interstellar-black-hole-prism',
  title: 'Interstellar Black Hole',
  templateId: 'prism',
  createdAt: '2026-12-30',
  imageUrl: '/projects/interstellar-black-hole.jpg',
  imageLabel: 'Gargantua Black Hole',
  backdrop: {
    name: 'Vivid Tangerine Sweep',
    topHex: '#FF6A1A',
    bottomHex: '#FF9E44',
    reflectiveFloor: true,
  },
  seed: 65911,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Gargantua black hole with Endurance ship dropping column by column over a bright tangerine sweep before the trapdoor plunge.',
  socialCopy: {
    tiktokCaptions: [
      "Dropping a black hole into a Rubik's cube mosaic 🌌 wait for that trapdoor ending! #cubecanvas #interstellar #space #rubikscube #mosaic",
      "That glowing orange ring against pitch black looks unreal ✨ sound on for the ASMR drops. #cubecanvas #blackhole #asmr #rubiksmosaic #satisfying",
      "What's the best sci-fi movie ever made? Comment below while this locks in 🚀 #cubecanvas #scifi #movies #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Dropping an Interstellar Black Hole on Rubik's Cubes 🌌 #shorts",
      "Satisfying ASMR Black Hole Cube Drop ✨ #interstellar",
      "Wait Until the Trapdoor Opens on This Space Build 🚀 #rubikscube",
    ],
    youtubeDescriptions: [
      "Dropping Interstellar's Gargantua black hole column by column into a Rubik's cube mosaic 🌌 watch the glowing orange ring come together right before the trapdoor plunge! Best sci-fi movie ever? #cubecanvas #interstellar #space #rubikscube #shorts",
      "Turn up the volume for this crisp ASMR Interstellar Rubik's cube drop ✨ deep glossy blacks and vivid orange glow all the way through. #cubecanvas #blackhole #asmr #rubiksmosaic #satisfying",
      "Built row by row over a vibrant orange stage until it falls straight into the void 🚀 rate this space mosaic 1–10 below! #cubecanvas #scifi #movies #oddlysatisfying #puzzleart",
    ],
  },
};
