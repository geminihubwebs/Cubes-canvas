import type { ProjectSpec } from '../types/studio';

/**
 * Bengal Tiger (Everest template)
 * - Web-referenced symmetrical close-up portrait (fiery orange fur, black stripes, amber eyes, white muzzle)
 * - Deep forest green studio sweep making the orange tiger face pop sharply
 */
export const bengalTigerProject: ProjectSpec = {
  id: 'bengal-tiger-everest',
  title: 'Bengal Tiger',
  templateId: 'everest',
  createdAt: '2026-12-31',
  imageUrl: '/projects/bengal-tiger.jpg',
  imageLabel: 'Bengal Tiger Portrait',
  backdrop: {
    name: 'Deep Forest Green Sweep',
    topHex: '#0D5C38',
    bottomHex: '#1F8C58',
    reflectiveFloor: false,
  },
  seed: 91463,
  duration: 10.96,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Front-facing symmetrical Royal Bengal tiger portrait over rich deep forest green with Everest center solve and vortex exit.',
  socialCopy: {
    tiktokCaptions: [
      "Building a Bengal tiger eye-to-eye out of Rubik's cubes 🐅 wait for the center solve! #cubecanvas #tiger #wildlife #rubikscube #mosaic",
      "Those amber eyes locked in on the final spin ✨ sound on for the ASMR clicks. #cubecanvas #bengaltiger #asmr #rubiksmosaic #satisfying",
      "What animal should we build next? Comment below 🔥 #cubecanvas #animalart #oddlysatisfying #puzzleart #bigcats",
    ],
    youtubeTitles: [
      "Building a Bengal Tiger on Rubik's Cubes 🐅 #shorts",
      "Wait for the Final Spin on This Tiger Solve ✨ #wildlife",
      "Satisfying ASMR Bengal Tiger Mosaic 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building a symmetrical Bengal tiger close-up out of Rubik's cubes 🐅 fiery orange stripes, crisp white muzzle, and glowing amber eyes over a deep green stage! Which animal next? #cubecanvas #tiger #wildlife #rubikscube #shorts",
      "Turn up the volume for this crisp ASMR Bengal tiger Rubik's cube solve ✨ watch the center lock into place before the vortex finish. #cubecanvas #bengaltiger #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to a fierce Bengal tiger portrait 🔥 rate this build 1–10 in the comments! #cubecanvas #animalart #oddlysatisfying #puzzleart #bigcats",
    ],
  },
};
