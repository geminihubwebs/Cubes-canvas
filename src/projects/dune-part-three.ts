import type { ProjectSpec } from '../types/studio';

/**
 * Dune: Part Three (Neon template)
 * - Clean top 1:1 square crop framing the full sandworm & Paul silhouette with zero cut-off text
 * - Deep Arrakis spice-bronze studio sweep matching the swirling golden desert dunes
 */
export const dunePartThreeProject: ProjectSpec = {
  id: 'dune-part-three-neon',
  title: 'Dune: Part Three',
  templateId: 'neon',
  createdAt: '2026-12-28',
  imageUrl: '/projects/dune-part-three.jpg',
  imageLabel: 'Dune Sandworm',
  backdrop: {
    name: 'Arrakis Spice Sweep',
    topHex: '#5C280B',
    bottomHex: '#9E5119',
    reflectiveFloor: false,
  },
  seed: 39617,
  duration: 7.72,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Clean 1:1 crop of the Dune: Part Three sandworm poster removing bottom title text for pure symmetry.',
  socialCopy: {
    tiktokCaptions: [
      "Making a Dune: Part Three Rubik's cube mosaic 🏜️ the sandworm looks unreal. #cubecanvas #dune #dunepartthree #rubikscube #mosaic",
      "That final twist on Arrakis hit so clean ✨ sound on for the ASMR solve. #cubecanvas #dunesday #asmr #rubiksmosaic #satisfying",
      "Who else is hyped for Dune: Part Three? Watching this desert storm lock together 🤯 #cubecanvas #dune3 #scifi #movies #oddlysatisfying",
    ],
    youtubeTitles: [
      "Making a Dune: Part Three Rubik's Cube Mosaic 🏜️ #shorts",
      "Satisfying Dune Sandworm Rubik's Cube Solve ✨ #dune",
      "Watch This Desert Scene Come Alive on Rubik's Cubes 🤯 #rubikscube",
    ],
    youtubeDescriptions: [
      "Turning the Dune: Part Three sandworm poster into a Rubik's cube mosaic 🏜️ wait till the center cube locks the whole desert together! Which movie should I build next? #cubecanvas #dune #dunepartthree #rubikscube #shorts",
      "Sound on for this crisp ASMR Dune Rubik's cube solve ✨ every pop and crank hits straight in rhythm. Drop a comment if you're watching Dune: Part Three! #cubecanvas #dunesday #asmr #rubiksmosaic #satisfying",
      "That glowing golden sandworm slowly builds up before the center cube seals the portrait 🤯 rate this build 1–10 below! #cubecanvas #dune3 #scifi #movies #oddlysatisfying",
    ],
  },
};
