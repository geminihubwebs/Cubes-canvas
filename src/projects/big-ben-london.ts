import type { ProjectSpec } from '../types/studio';

/**
 * Big Ben London (Swiss template)
 * - Exact 1:1 square image showing Big Ben glowing at twilight beside a classic red phone booth
 * - Slate dusk-blue studio sweep complementing the London evening sky
 */
export const bigBenLondonProject: ProjectSpec = {
  id: 'big-ben-london-swiss',
  title: 'Big Ben',
  templateId: 'swiss',
  createdAt: '2026-12-28',
  imageUrl: '/projects/big-ben-london.jpg',
  imageLabel: 'Big Ben Twilight',
  backdrop: {
    name: 'London Dusk Sweep',
    topHex: '#22354A',
    bottomHex: '#496C8C',
    reflectiveFloor: false,
  },
  seed: 84253,
  duration: 10.38,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Exact 1:1 photo of Big Ben and a classic red London telephone booth against twilight clouds.',
  socialCopy: {
    tiktokCaptions: [
      "Making a Big Ben Rubik's cube mosaic 🕰️ that glowing clock face looks so crisp. #cubecanvas #bigben #london #rubikscube #mosaic",
      "Red phone booth meets glowing twilight tower ✨ sound on for the ASMR clicks. #cubecanvas #uk #asmr #rubiksmosaic #satisfying",
      "Where should we travel next? Watching London snap together piece by piece 🇬🇧 #cubecanvas #visitlondon #landmarks #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making a Big Ben Rubik's Cube Mosaic 🕰️ #shorts",
      "Satisfying ASMR London Landmark Rubik's Cube Solve 🇬🇧 #london",
      "Watch Big Ben Glow on Rubik's Cubes ✨ #rubikscube",
    ],
    youtubeDescriptions: [
      "Building London's iconic Big Ben and red phone booth as a Rubik's cube mosaic 🕰️ wait until the final flip! Which city landmark should I make next? #cubecanvas #bigben #london #rubikscube #shorts",
      "Turn up the volume for this crisp ASMR Big Ben Rubik's cube solve 🇬🇧 every tile clicks straight into place before the wave flip. #cubecanvas #uk #asmr #rubiksmosaic #satisfying",
      "Golden twilight glow, deep London blues, and that classic red booth coming together smoothly ✨ rate this landmark 1–10! #cubecanvas #visitlondon #landmarks #oddlysatisfying #puzzleart",
    ],
  },
};
