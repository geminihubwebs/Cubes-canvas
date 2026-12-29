import type { ProjectSpec } from '../types/studio';

/**
 * Michael Jackson — Red Suit (Swiss template — distinct from MJ Red Jacket)
 * - Clean 720×720 top crop keeping the full hair silhouette and aviator sunglasses intact
 * - Rich crimson-gold chandelier studio sweep matching the red suit
 */
export const mjRedSuitProject: ProjectSpec = {
  id: 'mj-red-suit-swiss',
  title: 'MJ Red Suit',
  templateId: 'swiss',
  createdAt: '2026-12-29',
  imageUrl: '/projects/mj-red-suit.jpg',
  imageLabel: 'MJ Red Suit',
  backdrop: {
    name: 'Crimson Chandelier Sweep',
    topHex: '#591519',
    bottomHex: '#8F2829',
    reflectiveFloor: false,
  },
  seed: 91733,
  duration: 10.38,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Distinct Swiss template pairing for the second MJ portrait (red suit & aviator sunglasses).',
  socialCopy: {
    tiktokCaptions: [
      "Building MJ in the red suit as a Rubik's cube mosaic 😎 wait for that clean wave flip! #cubecanvas #michaeljackson #mj #rubikscube #mosaic",
      "Aviators, red suit, pure aura ✨ sound on for the satisfying clicks. #cubecanvas #kingofpop #asmr #rubiksmosaic #satisfying",
      "Which MJ look hits harder — red jacket or red suit? Comment below 👑 #cubecanvas #music #legend #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making MJ in a Red Suit on Rubik's Cubes 😎 #shorts",
      "Satisfying ASMR King of Pop Red Suit Solve ✨ #mj",
      "Red Jacket vs Red Suit — Which Hits Harder? 👑 #rubikscube",
    ],
    youtubeDescriptions: [
      "Flipping every piece into place to reveal Michael Jackson in the sharp red suit and aviators 😎 watch the diagonal wave flip at the end! Which MJ look do you prefer? #cubecanvas #michaeljackson #mj #rubikscube #shorts",
      "Turn up your speakers for this smooth ASMR Rubik's cube mosaic of the King of Pop ✨ crisp pops, warm gold glow, and pure style. #cubecanvas #kingofpop #asmr #rubiksmosaic #satisfying",
      "That crimson suit and golden light come together right before the clean exit 👑 drop a 1–10 rating below! #cubecanvas #music #legend #oddlysatisfying #puzzleart",
    ],
  },
};
