import type { ProjectSpec } from '../types/studio';

/**
 * YouTube App Icon (Neon template)
 * - Category 6: App Icons & Iconic Logos
 * - Official YouTube brand colors: red icon (#FF0033) w/ pure white play triangle on crisp WHITE background
 * - Brand-matched clean white studio sweep (zero blue!)
 */
export const youtubeIconProject: ProjectSpec = {
  id: 'youtube-icon-neon',
  title: 'YouTube Icon',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/youtube-icon.jpg',
  imageLabel: 'YouTube App Icon',
  backdrop: {
    name: 'Crisp Studio White Sweep',
    topHex: '#D5DAE2',
    bottomHex: '#F5F7FA',
    reflectiveFloor: false,
  },
  seed: 47329,
  duration: 7.72,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Official-style glossy YouTube red play icon with white play triangle on a crisp clean white studio background.',
  socialCopy: {
    tiktokCaptions: [
      "Making the YouTube icon out of Rubik's cubes ▶️ crisp red and white hits so clean! #cubecanvas #youtube #logo #rubikscube #mosaic",
      "Sound on for those crisp spiral ASMR clicks ✨ which app icon next? #cubecanvas #appicon #asmr #rubiksmosaic #satisfying",
      "Drop your favorite logo in the comments for the next build 🔥 #cubecanvas #design #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the YouTube Logo on Rubik's Cubes ▶️ #shorts",
      "Satisfying ASMR YouTube Icon Cube Solve ✨ #logo",
      "Red & White Hits So Clean 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the iconic YouTube play icon out of Rubik's cubes ▶️ glossy brand red and crisp white play triangle on a clean white studio backdrop. Which logo should we build next? #cubecanvas #youtube #logo #rubikscube #shorts",
      "Sound on for this crisp ASMR YouTube icon Rubik's cube solve ✨ clean inward spiral right into the reveal. #cubecanvas #appicon #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to razor-sharp YouTube emblem before it spirals out 🔥 rate it 1–10 below! #cubecanvas #design #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
