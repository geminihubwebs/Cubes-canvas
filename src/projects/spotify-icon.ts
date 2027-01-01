import type { ProjectSpec } from '../types/studio';

/**
 * Spotify App Icon (Neon template)
 * - Category 6: App Icons & Iconic Logos
 * - Web-referenced official Spotify emblem: #1DB954 green circle, three ~15° tilted dark sound wave arcs
 * - Rich deep forest-to-emerald studio sweep so the green logo stays vibrant with zero washout
 */
export const spotifyIconProject: ProjectSpec = {
  id: 'spotify-icon-neon',
  title: 'Spotify Icon',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/spotify-icon.jpg',
  imageLabel: 'Spotify App Icon',
  backdrop: {
    name: 'Deep Forest Emerald Sweep',
    topHex: '#0C5430',
    bottomHex: '#1B8A52',
    reflectiveFloor: false,
  },
  seed: 42917,
  duration: 7.72,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Clean 3D rounded Spotify emblem (#1DB954 circle with three curved dark sound wave arcs) against a deep emerald forest sweep.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Spotify logo out of Rubik's cubes 🎧 that green glows so clean! #cubecanvas #spotify #logo #rubikscube #mosaic",
      "Sound on for those crisp spiral ASMR clicks ✨ which app icon next? #cubecanvas #appicon #asmr #rubiksmosaic #satisfying",
      "Comment your favorite app logo and we might build it next 🔥 #cubecanvas #design #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Spotify Logo on Rubik's Cubes 🎧 #shorts",
      "Satisfying ASMR Spotify Icon Cube Solve ✨ #logo",
      "That Green Looks So Clean 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the iconic Spotify emblem out of Rubik's cubes 🎧 crisp curved sound waves in signature green against a deep forest-emerald studio sweep. Which app logo should we build next? #cubecanvas #spotify #logo #rubikscube #shorts",
      "Sound on for this fast, crisp ASMR Spotify Rubik's cube spiral solve ✨ every piece locks right into place. #cubecanvas #appicon #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to a razor-sharp Spotify icon before it spirals back out 🔥 rate it 1–10 below! #cubecanvas #design #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
