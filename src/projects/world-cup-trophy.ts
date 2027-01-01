import type { ProjectSpec } from '../types/studio';

/**
 * FIFA World Cup Trophy (Everest template)
 * - Category 7: Sports (Athletes, Clubs & Trophies)
 * - Web-referenced official trophy proportions: 18k gold spiral figures holding globe, two green malachite bands
 * - Royal deep navy-blue studio sweep so the gleaming gold trophy shines sharply
 */
export const worldCupTrophyProject: ProjectSpec = {
  id: 'world-cup-trophy-everest',
  title: 'World Cup Trophy',
  templateId: 'everest',
  createdAt: '2027-01-01',
  imageUrl: '/projects/world-cup-trophy.jpg',
  imageLabel: 'FIFA World Cup Trophy',
  backdrop: {
    name: 'Royal Stadium Navy Sweep',
    topHex: '#0D2047',
    bottomHex: '#1E3E7A',
    reflectiveFloor: false,
  },
  seed: 85603,
  duration: 10.96,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Full-height gleaming gold FIFA World Cup Trophy with two emerald malachite base bands against royal navy stadium bokeh.',
  socialCopy: {
    tiktokCaptions: [
      "Building the World Cup Trophy out of Rubik's cubes 🏆 that gold on navy hits different! #cubecanvas #worldcup #football #rubikscube #mosaic",
      "Who's lifting the trophy next time? Comment your country below ⚽✨ #cubecanvas #soccer #asmr #rubiksmosaic #satisfying",
      "Sound on for the crisp ASMR clicks right down to those green malachite bands 🔥 #cubecanvas #sports #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the World Cup Trophy on Rubik's Cubes 🏆 #shorts",
      "Satisfying ASMR World Cup Cube Solve ⚽ #football",
      "Which Country Wins It Next? 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the iconic gold World Cup Trophy out of Rubik's cubes 🏆 gleaming gold spiral sculpture and two emerald malachite base bands set against royal navy stadium bokeh. Comment which country lifts it next! #cubecanvas #worldcup #football #rubikscube #shorts",
      "Sound on for this satisfying ASMR World Cup Trophy Rubik's cube solve ⚽ crisp clicks from empty tray to full reveal. #cubecanvas #soccer #asmr #rubiksmosaic #satisfying",
      "Gold on deep royal navy right through to the finish 🔥 rate this build 1–10 in the comments! #cubecanvas #sports #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
