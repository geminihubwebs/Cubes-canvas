import type { ProjectSpec } from '../types/studio';

/**
 * The Great Wave off Kanagawa (Prism template)
 * - Category 3: Classic Art & Famous Landmarks
 * - Web-referenced Hokusai woodblock print: Prussian blue waves, white foam crests, wooden boats, Mt. Fuji
 * - Deep Prussian indigo reflective stage making the foam and ochre sky pop cleanly
 */
export const greatWaveProject: ProjectSpec = {
  id: 'great-wave-prism',
  title: 'The Great Wave',
  templateId: 'prism',
  createdAt: '2027-01-01',
  imageUrl: '/projects/great-wave.jpg',
  imageLabel: 'The Great Wave off Kanagawa',
  backdrop: {
    name: 'Prussian Indigo Sweep',
    topHex: '#0B2945',
    bottomHex: '#19517A',
    reflectiveFloor: true,
  },
  seed: 78341,
  duration: 8.9,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: "Hokusai's The Great Wave off Kanagawa in authentic Prussian blue, crisp sea foam, slender boats, and Mount Fuji framed in the background.",
  socialCopy: {
    tiktokCaptions: [
      "Making The Great Wave out of Rubik's cubes 🌊 those Prussian blues look unreal! #cubecanvas #greatwave #hokusai #rubikscube #mosaic",
      "Classic Japanese woodblock art meets crisp ASMR cube snaps ✨ wait for the trapdoor drop! #cubecanvas #art #asmr #rubiksmosaic #satisfying",
      "Which famous painting should we build next? Comment below 🎨 #cubecanvas #classicart #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making The Great Wave on Rubik's Cubes 🌊 #shorts",
      "Satisfying ASMR Great Wave Cube Solve ✨ #art",
      "Hokusai's Wave With a Clean Trapdoor Drop 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building Hokusai's iconic Great Wave off Kanagawa out of Rubik's cubes 🌊 deep Prussian blue water, curling white sea foam, and Mount Fuji framed in the background. Which painting should we build next? #cubecanvas #greatwave #hokusai #rubikscube #shorts",
      "Sound on for this crisp ASMR Great Wave Rubik's cube solve ✨ deep indigo reflective studio right up to the trapdoor drop. #cubecanvas #art #asmr #rubiksmosaic #satisfying",
      "Classic woodblock art rebuilt cube by cube 🎨 rate this build 1–10 in the comments! #cubecanvas #classicart #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
