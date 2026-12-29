import type { ProjectSpec } from '../types/studio';

/**
 * Michael Jackson — Red Jacket (Neon template)
 * - Exact 1:1 warm portrait of MJ in his iconic red leather jacket
 * - Golden-bronze studio sweep echoing the warm backdrop glow
 */
export const mjRedJacketProject: ProjectSpec = {
  id: 'mj-red-jacket-neon',
  title: 'MJ Red Jacket',
  templateId: 'neon',
  createdAt: '2026-12-29',
  imageUrl: '/projects/mj-red-jacket.jpg',
  imageLabel: 'MJ Red Jacket',
  backdrop: {
    name: 'Golden Bronze Sweep',
    topHex: '#5C4318',
    bottomHex: '#9E752E',
    reflectiveFloor: false,
  },
  seed: 68419,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Exact 1:1 portrait of Michael Jackson in a classic red leather jacket with warm golden studio sweep.',
  socialCopy: {
    tiktokCaptions: [
      "Making the King of Pop Rubik's cube mosaic 👑 that red jacket pops so clean. #cubecanvas #michaeljackson #kingofpop #rubikscube #mosaic",
      "Wait until the center cube finishes his smile ✨ sound on for the ASMR clicks. #cubecanvas #mj #asmr #rubiksmosaic #satisfying",
      "What's your all-time favorite MJ song? Drop it below while watching this lock in 🔥 #cubecanvas #popmusic #musicicon #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making a Michael Jackson Rubik's Cube Mosaic 👑 #shorts",
      "Satisfying ASMR King of Pop Rubik's Cube Solve ✨ #michaeljackson",
      "Watch the Red Jacket Come Alive on Rubik's Cubes 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building an iconic Michael Jackson portrait in his classic red jacket out of Rubik's cubes 👑 wait until the center cube finishes the smile! Drop your favorite song below. #cubecanvas #michaeljackson #kingofpop #rubikscube #shorts",
      "Sound on for this super crisp ASMR Michael Jackson Rubik's cube solve ✨ every twist clicks right into golden perfection. #cubecanvas #mj #asmr #rubiksmosaic #satisfying",
      "Spiraling straight into the King of Pop portrait before it snaps away cleanly 🔥 rate this tribute 1–10 in the comments! #cubecanvas #popmusic #musicicon #oddlysatisfying #puzzleart",
    ],
  },
};
