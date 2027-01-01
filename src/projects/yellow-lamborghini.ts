import type { ProjectSpec } from '../types/studio';

/**
 * Yellow Lamborghini Revuelto (Prism template)
 * - Category 4: Supercars & Iconic Vehicles
 * - Web-referenced Giallo Inti metallic yellow finish, Y-shaped DRLs & gloss-black aero splitter
 * - Deep midnight sapphire reflective stage matching the dark glossy studio floor
 */
export const yellowLamborghiniProject: ProjectSpec = {
  id: 'yellow-lamborghini-prism',
  title: 'Yellow Lamborghini',
  templateId: 'prism',
  createdAt: '2027-01-01',
  imageUrl: '/projects/yellow-lamborghini.jpg',
  imageLabel: 'Lamborghini Revuelto',
  backdrop: {
    name: 'Midnight Sapphire Sweep',
    topHex: '#101B33',
    bottomHex: '#213866',
    reflectiveFloor: true,
  },
  seed: 27563,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Yellow Lamborghini Revuelto front 3/4 studio shot with Y-shaped LED DRLs on a dark reflective floor.',
  socialCopy: {
    tiktokCaptions: [
      "Building a yellow Lamborghini Revuelto out of Rubik's cubes 🏎️💛 wait for that overhead reveal! #cubecanvas #lamborghini #supercar #rubikscube #mosaic",
      "Yellow on midnight sapphire looks insane 🔥 sound on for the trapdoor drop! #cubecanvas #cars #asmr #rubiksmosaic #satisfying",
      "Which dream supercar should we build next? Comment below 🚀 #cubecanvas #carsoftiktok #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making a Yellow Lamborghini on Rubik's Cubes 🏎️ #shorts",
      "Satisfying ASMR Supercar Cube Solve ✨ #lamborghini",
      "Wait for the Trapdoor Drop 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building a metallic yellow Lamborghini Revuelto out of Rubik's cubes 🏎️ sharp Y-shaped headlights and sculpted bodywork popping against deep midnight sapphire before the trapdoor drop. Which supercar next? #cubecanvas #lamborghini #supercar #rubikscube #shorts",
      "Sound on for this crisp ASMR Lamborghini Rubik's cube solve ✨ every column drops straight onto the reflective floor. #cubecanvas #cars #asmr #rubiksmosaic #satisfying",
      "Dream car energy rebuilt cube by cube 🚀 rate this build 1–10 in the comments! #cubecanvas #carsoftiktok #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
