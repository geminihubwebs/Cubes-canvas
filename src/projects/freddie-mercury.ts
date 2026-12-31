import type { ProjectSpec } from '../types/studio';

/**
 * Freddie Mercury — Yellow Jacket (Everest template)
 * - Exact 1:1 close-up portrait of Freddie Mercury in his iconic bright yellow jacket
 * - Crisp light mint-green studio sweep echoing the Queen II wall so the yellow pops hard
 */
export const freddieMercuryProject: ProjectSpec = {
  id: 'freddie-mercury-everest',
  title: 'Freddie Mercury',
  templateId: 'everest',
  createdAt: '2026-12-30',
  imageUrl: '/projects/freddie-mercury.jpg',
  imageLabel: 'Freddie Mercury',
  backdrop: {
    name: 'Light Mint Pop Sweep',
    topHex: '#4CD9B0',
    bottomHex: '#99F0D6',
    reflectiveFloor: false,
  },
  seed: 28453,
  duration: 10.32,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Freddie Mercury in his iconic yellow jacket paired with a vivid light mint-green studio sweep.',
  socialCopy: {
    tiktokCaptions: [
      "Making Freddie Mercury out of Rubik's cubes 👑 that yellow jacket looks insane! #cubecanvas #freddiemercury #queen #rubikscube #mosaic",
      "Wait for the center cube to finish the legend's smile ✨ sound on for the ASMR clicks. #cubecanvas #rock #asmr #rubiksmosaic #satisfying",
      "What's your favorite Queen anthem? Drop it below while this locks in 🎤 #cubecanvas #music #legend #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making Freddie Mercury on Rubik's Cubes 👑 #shorts",
      "Satisfying ASMR Queen Rubik's Cube Solve ✨ #freddiemercury",
      "Watch That Iconic Yellow Jacket Lock In 🎤 #rubikscube",
    ],
    youtubeDescriptions: [
      "Recreating Freddie Mercury in his legendary bright yellow jacket on Rubik's cubes 👑 wait until the center cube snaps into place! Drop your favorite Queen song below. #cubecanvas #freddiemercury #queen #rubikscube #shorts",
      "Sound on for this super satisfying ASMR Freddie Mercury Rubik's cube solve ✨ bright mint stage, rich yellow tiles, crisp clicks all the way to the vortex ending. #cubecanvas #rock #asmr #rubiksmosaic #satisfying",
      "From blank tray to pure rock-and-roll icon in seconds 🎤 rate this tribute 1–10 in the comments! #cubecanvas #music #legend #oddlysatisfying #puzzleart",
    ],
  },
};
