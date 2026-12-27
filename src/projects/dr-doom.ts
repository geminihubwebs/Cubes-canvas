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
  duration: 7.92,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Bottom-only 1:1 crop preserving the full hood and face. Dark emerald green backdrop and floor sampled from the uploaded portrait.',
  socialCopy: {
    tiktokCaptions: [
      "Watching Doctor Doom come together as the center Rubik's cube solves itself hits different. Who should we do next? #cubecanvas #drdoom #rubikscube #avengers #satisfying",
      "Wait for the center cube to finish solving Doctor Doom—so clean. Could watch this loop all day. #cubecanvas #doctordoom #rubiksmosaic #marvel #oddlysatisfying",
      "Dr. Doom in dark emerald, and that Rubik's cube finish is ridiculously satisfying. What do you think? #cubecanvas #drdoom #cubemosaic #avengersdoomsday #satisfyingvideo",
    ],
    youtubeTitles: [
      "Dr. Doom Rubik's Cube Mosaic Reveal #shorts",
      "Wait For The Center Cube To Solve Dr. Doom #rubikscube",
      "Satisfying Dr. Doom Rubik's Cube Finish #doctordoom",
    ],
    youtubeDescriptions: [
      "Bringing Dr. Doom to life with Rubik's cubes—wait for the center cube to click into place at the end. Who should we make next? Comment below! #cubecanvas #drdoom #rubikscube #avengers #shorts",
      "Watch the center cube solve itself and lock Dr. Doom's portrait together. Would you try making this? Drop a comment! #cubecanvas #doctordoom #rubiksmosaic #marvel #satisfying",
      "That ending solve bringing Dr. Doom together in emerald green is pure satisfaction. Rate this one 1–10 in the comments! #cubecanvas #drdoom #cubemosaic #avengersdoomsday #oddlysatisfying",
    ],
  },
};
