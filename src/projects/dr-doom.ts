import type { ProjectSpec } from '../types/studio';

/**
 * Project One — Dr. Doom (Neon template)
 * - Image cropped cleanly to 1:1 strictly from the bottom (top hood & face 100% intact)
 * - Backdrop & floor sampled directly from dark emerald green tones inside the image
 * - Randomized custom seed (58314) -> 10-move solve + fresh Neon spiral order/direction
 */
export const drDoomProject: ProjectSpec = {
  id: 'dr-doom-avengers',
  title: 'Dr. Doom',
  templateId: 'neon',
  createdAt: '2026-12-27',
  imageUrl: '/projects/dr-doom.jpg',
  imageLabel: 'Dr. Doom Close-Up',
  backdrop: {
    name: 'Doom Emerald Sweep',
    topHex: '#132F25',
    bottomHex: '#205545',
    reflectiveFloor: false,
  },
  seed: 58314, // Custom randomized seed -> 10-move center solve + varied spiral start/direction
  duration: 8.04,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Bottom-only 1:1 crop preserving the full hood and face. Dark emerald green backdrop and floor sampled from the uploaded portrait.',
  socialCopy: {
    tiktokCaptions: [
      "Making a Dr. Doom Rubik's cube mosaic 💚 wait for the ending. #cubecanvas #drdoom #rubikscube #avengers #mosaic",
      "Satisfying ASMR Dr. Doom Rubik's cube mosaic ✨ sound on for the solve. #cubecanvas #doctordoom #asmr #rubiksmosaic #satisfying",
      "Watching Dr. Doom lock together in emerald green feels unreal 🤯 who should I make next? #cubecanvas #drdoom #avengersdoomsday #marvel #oddlysatisfying",
    ],
    youtubeTitles: [
      "Making a Dr. Doom Rubik's Cube Mosaic 💚 #shorts",
      "Satisfying ASMR Dr. Doom Rubik's Cube Solve ✨ #rubikscube",
      "Watch Dr. Doom Appear on Rubik's Cubes 🤯 #doctordoom",
    ],
    youtubeDescriptions: [
      "Making a Dr. Doom Rubik's cube mosaic in dark emerald green 💚 watch till the end when the center cube finishes it! Who should I make next? Comment below. #cubecanvas #drdoom #rubikscube #avengers #shorts",
      "Sound on for this satisfying ASMR Dr. Doom Rubik's cube mosaic ✨ every twist clicks right into place. Drop a comment if you love ASMR builds! #cubecanvas #doctordoom #asmr #rubiksmosaic #satisfying",
      "Dr. Doom slowly comes together before the center cube locks the whole portrait in place 🤯 rate this one 1–10 in the comments! #cubecanvas #drdoom #avengersdoomsday #marvel #oddlysatisfying",
    ],
  },
};
