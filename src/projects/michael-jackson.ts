import type { ProjectSpec } from '../types/studio';

/**
 * Michael Jackson — Billie Jean Stage (Swiss template)
 * - Category 2: Singers & Music Artists (singers only)
 * - Web-referenced 1983 Billie Jean look: black felt fedora, sequined black jacket, single sparkling white glove
 * - Warm golden-amber studio sweep echoing the iconic stage spotlight
 */
export const michaelJacksonProject: ProjectSpec = {
  id: 'michael-jackson-swiss',
  title: 'Michael Jackson',
  templateId: 'swiss',
  createdAt: '2027-01-01',
  imageUrl: '/projects/michael-jackson.jpg',
  imageLabel: 'Michael Jackson',
  backdrop: {
    name: 'Golden Spotlight Amber Sweep',
    topHex: '#A3660A',
    bottomHex: '#D99522',
    reflectiveFloor: false,
  },
  seed: 51829,
  duration: 10.38,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Stylized concert portrait of Michael Jackson in fedora, black sequined jacket, and single white glove under warm golden amber spotlights.',
  socialCopy: {
    tiktokCaptions: [
      "Building the King of Pop out of Rubik's cubes 🎩✨ that white glove pops straight through the gold! #cubecanvas #michaeljackson #mj #rubikscube #mosaic",
      "Wait until the fedora clicks into place 🔥 sound on for the crisp ASMR cube solve. #cubecanvas #kingofpop #asmr #rubiksmosaic #satisfying",
      "Who should we build next from music history? Comment below 🎤 #cubecanvas #musicart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making Michael Jackson on Rubik's Cubes 🎩 #shorts",
      "Satisfying ASMR King of Pop Cube Solve ✨ #mj",
      "Wait for the Fedora & White Glove 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building an iconic Michael Jackson stage portrait out of Rubik's cubes 🎩 fedora, black sequined jacket, and sparkling white glove popping against warm golden stage lighting. Who should we build next? #cubecanvas #michaeljackson #kingofpop #rubikscube #shorts",
      "Sound on for this satisfying ASMR Michael Jackson Rubik's cube solve ✨ clean clicks from empty tray to full concert portrait. #cubecanvas #mj #asmr #rubiksmosaic #satisfying",
      "Warm golden spotlight sweep and crisp cube snaps all the way to the reveal 🎤 rate this build 1–10 below! #cubecanvas #musicart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
