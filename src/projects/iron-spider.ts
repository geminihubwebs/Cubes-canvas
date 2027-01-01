import type { ProjectSpec } from '../types/studio';

/**
 * Iron Spider (Neon template)
 * - Category 1: Movies, TV, Anime & Actors
 * - Uses user's uploaded Iron Spider image (crimson armor, gold trim, glowing cyan eyes & mechanical legs)
 * - Deep crimson-slate studio sweep making the gold arms & cyan eyes pop cleanly
 */
export const ironSpiderProject: ProjectSpec = {
  id: 'iron-spider-neon',
  title: 'Iron Spider',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/iron-spider.jpg',
  imageLabel: 'Iron Spider',
  backdrop: {
    name: 'Deep Crimson Cobalt Sweep',
    topHex: '#182442',
    bottomHex: '#3A1C2A',
    reflectiveFloor: false,
  },
  seed: 73491,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Iron Spider crouched with gold mechanical legs and glowing cyan eyes spiraling into place on the Neon stage.',
  socialCopy: {
    tiktokCaptions: [
      "Making Iron Spider out of Rubik's cubes 🕷️ those glowing blue eyes hit so clean! #cubecanvas #spiderman #ironspider #rubikscube #mosaic",
      "Sound on for the crisp spiral ASMR clicks ✨ who should we build next? #cubecanvas #marvel #asmr #rubiksmosaic #satisfying",
      "Red, gold, and cyan snapping right into place 🔥 rate it 1–10! #cubecanvas #superhero #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making Iron Spider on Rubik's Cubes 🕷️ #shorts",
      "Satisfying ASMR Iron Spider Cube Solve ✨ #spiderman",
      "Watch Those Cyan Eyes Lock In 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Iron Spider suit out of Rubik's cubes 🕷️ metallic crimson armor, gold legs, and glowing cyan eyes spiraling cleanly into place. Which superhero should we build next? #cubecanvas #spiderman #ironspider #rubikscube #shorts",
      "Sound on for this crisp ASMR Iron Spider Rubik's cube solve ✨ every piece snaps straight into the dark tray. #cubecanvas #marvel #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to full Iron Spider reveal right before it spirals out 🔥 rate this build 1–10 below! #cubecanvas #superhero #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
