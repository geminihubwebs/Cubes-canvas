import type { ProjectSpec } from '../types/studio';

/**
 * PUBG Mobile — Level 3 Helmet (Neon template)
 * - Category 9: Modern Popular Video Games
 * - Photorealistic tactical product shot of the iconic battle-worn steel-grey Spetsnaz helmet at golden hour
 * - Warm golden-ochre sunset sweep matching the battlefield horizon
 */
export const pubgHelmetProject: ProjectSpec = {
  id: 'pubg-helmet-neon',
  title: 'PUBG Level 3 Helmet',
  templateId: 'neon',
  createdAt: '2027-01-01',
  imageUrl: '/projects/pubg-helmet.jpg',
  imageLabel: 'PUBG Level 3 Helmet',
  backdrop: {
    name: 'Golden Battlefield Sweep',
    topHex: '#5E3814',
    bottomHex: '#A66524',
    reflectiveFloor: false,
  },
  seed: 59317,
  duration: 7.72,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Photorealistic golden-hour shot of the iconic PUBG Mobile Level 3 Spetsnaz helmet resting on a weathered supply crate.',
  socialCopy: {
    tiktokCaptions: [
      "Building the PUBG Level 3 helmet out of Rubik's cubes 🪖🔥 every gamer knows this saves you! #cubecanvas #pubg #pubgmobile #rubikscube #mosaic",
      "Sound on for the crisp spiral ASMR clicks ✨ which game should we build next? #cubecanvas #gaming #asmr #rubiksmosaic #satisfying",
      "Winner winner chicken dinner rebuilt one cube at a time 🎮 #cubecanvas #gamer #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the PUBG Level 3 Helmet on Rubik's Cubes 🪖 #shorts",
      "Satisfying ASMR PUBG Cube Solve 🔥 #pubgmobile",
      "Which Game Should We Build Next? 🎮 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the iconic PUBG Mobile Level 3 Spetsnaz helmet resting on a supply crate at golden hour out of Rubik's cubes 🪖 comment which popular game we should build next! #cubecanvas #pubg #pubgmobile #rubikscube #shorts",
      "Sound on for this crisp ASMR PUBG Rubik's cube spiral solve 🎮 rugged steel visor and golden sunset reflections all the way through. #cubecanvas #gaming #asmr #rubiksmosaic #satisfying",
      "From empty dark tray to full Level 3 helmet before it spirals out 🔥 rate it 1–10 below! #cubecanvas #gamer #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
