import type { ProjectSpec } from '../types/studio';

/**
 * Mexico Flag (Neon template)
 * - Category 5: Flags & National Symbols
 * - Web-referenced official colors: Emerald green (#006847), white w/ Coat of Arms, crimson red (#CE1126)
 * - Hoisted on a silver flagpole with brass finial ball waving against a rich saturated blue sky & soft clouds
 * - SFX-only (no verified local public-domain instrumental anthem MP3 bundled)
 */
export const mexicoFlagProject: ProjectSpec = {
  id: 'mexico-flag-neon',
  title: 'Mexico Flag',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/mexico-flag.jpg',
  imageLabel: 'Mexico Flag',
  backdrop: {
    name: 'Deep Azure Sky Sweep',
    topHex: '#1D68C4',
    bottomHex: '#3E96F2',
    reflectiveFloor: false,
  },
  seed: 50819,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Outdoor waving Mexico flag on a silver flagpole with brass finial ball against a deep saturated azure sky with fluffy white clouds.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Mexico flag out of Rubik's cubes 🇲🇽 that deep blue sky makes it pop so clean! #cubecanvas #mexico #mexicoflag #rubikscube #mosaic",
      "Comment your country's flag for the next build ✨ sound on for the crisp ASMR clicks. #cubecanvas #flags #asmr #rubiksmosaic #satisfying",
      "Emerald green, crisp white eagle, and bold red spiraling right into place 🔥 #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Mexico Flag on Rubik's Cubes 🇲🇽 #shorts",
      "Satisfying ASMR Mexico Flag Cube Solve ✨ #mexico",
      "Comment Your Country Flag Next 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Mexico flag waving on a silver flagpole against a deep blue sky out of Rubik's cubes 🇲🇽 crisp emerald green, golden eagle coat of arms, and bold red stripe! Comment your country's flag next. #cubecanvas #mexico #mexicoflag #rubikscube #shorts",
      "Sound on for this satisfying ASMR Mexico flag Rubik's cube solve ✨ clean azure sweep and crisp glossy clicks all the way through. #cubecanvas #flags #asmr #rubiksmosaic #satisfying",
      "From empty tray to the full waving Mexico flag before it spirals out 🔥 rate this build 1–10 in the comments! #cubecanvas #flagart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
