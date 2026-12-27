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
      "Watching Doctor Doom appear one Rubik's cube spin at a time hits different. Wait for that 10-move center solve and spiral vanish. #cubecanvas #drdoom #rubikscube #avengers #satisfying",
      "Built Doctor Doom out of 25 Rubik's cubes—every piece snaps in before the floating cube solves itself in 10 clean turns. #cubecanvas #doctordoom #rubiksmosaic #marvel #oddlysatisfying",
      "Emerald hood, intense stare, and a 10-move Rubik's cube finish you won't stop replaying. Watch the full loop vanish outward. #cubecanvas #drdoom #cubemosaic #avengersdoomsday #satisfyingvideo",
    ],
    youtubeTitles: [
      "Dr. Doom Built From 25 Rubik's Cubes (10-Move Solve) #shorts",
      "Wait For The Center Cube To Solve Dr. Doom #rubikscube",
      "Satisfying Dr. Doom Rubik's Cube Mosaic Reveal #doctordoom",
    ],
    youtubeDescriptions: [
      "25 Rubik's cubes spiral into the tray before the center cube hovers and solves Dr. Doom in 10 crisp moves. Who should we build next? Comment below! #cubecanvas #drdoom #rubikscube #avengers #shorts",
      "From an empty tray to Dr. Doom's emerald gaze—watch every twist of the 10-move center solve lock the portrait together. Would you try solving this? Drop a comment! #cubecanvas #doctordoom #rubiksmosaic #marvel #satisfying",
      "Satisfying spiral build, hovering 10-move Rubik's cube finish, and outward vanish bringing Dr. Doom to life in dark emerald. Rate this mosaic 1–10 in the comments! #cubecanvas #drdoom #cubemosaic #avengersdoomsday #oddlysatisfying",
    ],
  },
};
