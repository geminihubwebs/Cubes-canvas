import type { ProjectSpec } from '../types/studio';

/**
 * Planet Saturn — Cassini Rings (Prism template)
 * - Category 10: Space, Science & Iconic Tech
 * - Web-referenced Cassini natural palette: golden-amber cloud bands, icy rings & electric-blue Cassini division
 * - Deep cosmic indigo reflective floor matching the dark starfield contrast
 */
export const planetSaturnProject: ProjectSpec = {
  id: 'planet-saturn-prism',
  title: 'Planet Saturn',
  templateId: 'prism',
  createdAt: '2027-01-01',
  imageUrl: '/projects/planet-saturn.jpg',
  imageLabel: 'Planet Saturn',
  backdrop: {
    name: 'Cosmic Indigo Sweep',
    topHex: '#0B1026',
    bottomHex: '#1B2959',
    reflectiveFloor: true,
  },
  seed: 33789,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Cassini-inspired view of golden-amber ringed Saturn with crisp icy rings and dark shadow sweep against deep cosmic indigo.',
  socialCopy: {
    tiktokCaptions: [
      "Making Saturn and its glowing rings out of Rubik's cubes 🪐 wait for that overhead reveal! #cubecanvas #saturn #space #rubikscube #mosaic",
      "Gold rings against deep cosmic indigo hits so clean ✨ sound on for the trapdoor drop! #cubecanvas #astronomy #asmr #rubiksmosaic #satisfying",
      "Which planet or nebula should we build next? Comment below 🚀 #cubecanvas #nasa #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making Planet Saturn on Rubik's Cubes 🪐 #shorts",
      "Satisfying ASMR Saturn Cube Solve ✨ #space",
      "Wait for the Trapdoor Drop 🚀 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building planet Saturn and its sweeping icy golden rings out of Rubik's cubes 🪐 set on a deep cosmic indigo reflective floor right before the trapdoor drop. Which planet should we build next? #cubecanvas #saturn #space #rubikscube #shorts",
      "Sound on for this crisp ASMR Saturn Rubik's cube solve ✨ every column drops straight into place. #cubecanvas #astronomy #asmr #rubiksmosaic #satisfying",
      "Real cosmic vibes rebuilt cube by cube 🚀 rate this build 1–10 in the comments! #cubecanvas #nasa #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
