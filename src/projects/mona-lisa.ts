import type { ProjectSpec } from '../types/studio';

/**
 * Mona Lisa (Everest template)
 * - Clean 736×736 portrait crop keeping hair crown, eyes, and famous smile centered
 * - Warm Renaissance umber-sepia studio sweep echoing the oil painting backdrop
 */
export const monaLisaProject: ProjectSpec = {
  id: 'mona-lisa-everest',
  title: 'Mona Lisa',
  templateId: 'everest',
  createdAt: '2026-12-29',
  imageUrl: '/projects/mona-lisa.jpg',
  imageLabel: 'Mona Lisa',
  backdrop: {
    name: 'Renaissance Umber Sweep',
    topHex: '#4A3828',
    bottomHex: '#7D6147',
    reflectiveFloor: false,
  },
  seed: 34907,
  duration: 10.96,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Classic Mona Lisa portrait cropped cleanly 1:1 around the face and famous smile with warm sepia sweep.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Mona Lisa out of Rubik's cubes 🎨 wait until her smile locks in! #cubecanvas #monalisa #art #rubikscube #mosaic",
      "Leonardo da Vinci meets ASMR Rubik's cubes ✨ sound on for the center solve. #cubecanvas #classicart #asmr #rubiksmosaic #satisfying",
      "Which famous painting should I recreate next? Starry Night maybe? 🖼️ #cubecanvas #davinci #museum #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making the Mona Lisa on Rubik's Cubes 🎨 #shorts",
      "Satisfying ASMR Mona Lisa Rubik's Cube Solve ✨ #monalisa",
      "Wait Until Her Smile Locks Into Place 🖼️ #rubikscube",
    ],
    youtubeDescriptions: [
      "Recreating the world's most famous painting — the Mona Lisa — on Rubik's cubes 🎨 wait for the center cube to finish her smile! Which classic artwork should I make next? #cubecanvas #monalisa #art #rubikscube #shorts",
      "Sound on for this super satisfying ASMR Mona Lisa Rubik's cube solve ✨ warm gallery tones and crisp clicks all the way to the vortex ending. #cubecanvas #classicart #asmr #rubiksmosaic #satisfying",
      "From blank frame to iconic Renaissance portrait in seconds 🖼️ drop a comment with the next painting you want to see! #cubecanvas #davinci #museum #oddlysatisfying #puzzleart",
    ],
  },
};
