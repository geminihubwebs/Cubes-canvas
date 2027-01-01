import type { ProjectSpec } from '../types/studio';

/**
 * UEFA Champions League Trophy (Swiss template)
 * - Category 7: Sports (Trophies, Club Crests & Stadiums — no real human athlete portraits)
 * - Photorealistic match-night sterling silver "Big Ears" trophy on emerald pitch under floodlights
 * - Champions League deep navy sweep framing the silver & green pitch cleanly
 */
export const championsLeagueProject: ProjectSpec = {
  id: 'champions-league-swiss',
  title: 'Champions League Trophy',
  templateId: 'swiss',
  createdAt: '2027-01-01',
  imageUrl: '/projects/champions-league.jpg',
  imageLabel: 'Champions League Trophy',
  backdrop: {
    name: 'Match Night Navy Sweep',
    topHex: '#0F2A54',
    bottomHex: '#1F4E8C',
    reflectiveFloor: false,
  },
  seed: 86147,
  duration: 11.02,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Photorealistic night match-pitch photo of the sterling silver UEFA Champions League Trophy on lush green turf under blazing stadium floodlights.',
  socialCopy: {
    tiktokCaptions: [
      "Building the Champions League trophy out of Rubik's cubes 🏆✨ those stadium lights look real! #cubecanvas #championsleague #football #rubikscube #mosaic",
      "Which club is lifting Big Ears this season? Comment below ⚽🔥 #cubecanvas #ucl #asmr #rubiksmosaic #satisfying",
      "Sound on for the crisp ASMR clicks right down to the grass reflection ✨ #cubecanvas #soccer #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Champions League Trophy on Rubik's Cubes 🏆 #shorts",
      "Satisfying ASMR UCL Trophy Cube Solve ⚽ #football",
      "Which Club Wins It This Season? 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the iconic sterling silver UEFA Champions League Trophy resting on lush stadium turf under night floodlights out of Rubik's cubes 🏆 comment which club lifts it this season! #cubecanvas #championsleague #football #rubikscube #shorts",
      "Sound on for this crisp ASMR Champions League Trophy Rubik's cube solve ⚽ watch every piece snap cleanly into place. #cubecanvas #ucl #asmr #rubiksmosaic #satisfying",
      "Match-night silver and emerald turf rebuilt cube by cube 🔥 rate this build 1–10 below! #cubecanvas #soccer #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
