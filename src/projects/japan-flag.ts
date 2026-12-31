import type { ProjectSpec } from '../types/studio';

/**
 * Japan Flag (Neon template)
 * - Web-referenced official Nisshoki/Hinomaru colors (pure white, deep crimson-red #BC002D, 2:3 ratio)
 * - Hoisted on a silver flagpole with brass finial ball, waving naturally against bright blue sky & soft clouds
 * - Crisp sky-blue studio sweep making the white flag & crimson sun circle pop cleanly
 */
export const japanFlagProject: ProjectSpec = {
  id: 'japan-flag-neon',
  title: 'Japan Flag',
  templateId: 'neon',
  createdAt: '2026-12-31',
  imageUrl: '/projects/japan-flag.jpg',
  imageLabel: 'Japan Flag',
  backdrop: {
    name: 'Crisp Sky Blue Sweep',
    topHex: '#2E86DE',
    bottomHex: '#7BC4FF',
    reflectiveFloor: false,
  },
  seed: 62847,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Outdoor waving Japan flag (Hinomaru) on a silver flagpole against a bright blue sky with soft clouds.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Japan flag out of Rubik's cubes 🇯🇵 that crimson red sun pops so clean against the sky! #cubecanvas #japan #japanflag #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the crisp ASMR clicks. #cubecanvas #hinomaru #asmr #rubiksmosaic #satisfying",
      "Spiraling the waving Japan flag right into place 🔥 #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Japan Flag on Rubik's Cubes 🇯🇵 #shorts",
      "Satisfying ASMR Japan Flag Solve ✨ #japan",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Japan flag (Hinomaru) waving on a flagpole against a bright blue sky out of Rubik's cubes 🇯🇵 crisp white cloth and deep crimson red sun! Comment your country's flag next. #cubecanvas #japan #japanflag #rubikscube #shorts",
      "Sound on for this satisfying ASMR Japan flag Rubik's cube solve ✨ clean blue sky sweep and crisp glossy clicks all the way through. #cubecanvas #hinomaru #asmr #rubiksmosaic #satisfying",
      "From empty tray to bold waving Japan flag before it spirals away 🔥 rate this build 1–10 in the comments! #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
