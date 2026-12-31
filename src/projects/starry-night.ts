import type { ProjectSpec } from '../types/studio';

/**
 * The Starry Night — Vincent van Gogh (Swiss template)
 * - Cleanly cropped 736×736 square painting with zero grey border wall, keeping cypress, central swirl, village spire & crescent moon intact
 * - Electric cobalt-blue studio sweep making the glowing yellow stars & moon leap off the screen
 */
export const starryNightProject: ProjectSpec = {
  id: 'starry-night-swiss',
  title: 'The Starry Night',
  templateId: 'swiss',
  createdAt: '2026-12-30',
  imageUrl: '/projects/starry-night.jpg',
  imageLabel: 'The Starry Night',
  backdrop: {
    name: 'Electric Cobalt Sweep',
    topHex: '#2563EB',
    bottomHex: '#60A5FA',
    reflectiveFloor: false,
  },
  seed: 84377,
  duration: 10.38,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Van Gogh The Starry Night cropped cleanly to remove surrounding concrete wall over a bright cobalt-blue backdrop.',
  socialCopy: {
    tiktokCaptions: [
      "Flipping The Starry Night into a Rubik's cube mosaic 🎨 wait for that diagonal wave! #cubecanvas #starrynight #vangogh #rubikscube #mosaic",
      "Van Gogh meets crisp ASMR Rubik's cubes ✨ sound on for the clicks. #cubecanvas #art #asmr #rubiksmosaic #satisfying",
      "Which famous painting should I recreate next? Drop your pick below 🖼️ #cubecanvas #painting #classicart #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making The Starry Night on Rubik's Cubes 🎨 #shorts",
      "Satisfying ASMR Van Gogh Rubik's Cube Solve ✨ #starrynight",
      "Watch Every Swirling Star Lock Into Place 🖼️ #rubikscube",
    ],
    youtubeDescriptions: [
      "Building Vincent van Gogh's iconic masterpiece The Starry Night out of Rubik's cubes 🎨 watch the swirling blue sky and golden crescent moon snap together right before the diagonal wave flip! #cubecanvas #starrynight #vangogh #rubikscube #shorts",
      "Turn up your speakers for this smooth ASMR Starry Night Rubik's cube mosaic ✨ crisp pops, glossy colors, and vivid electric blue staging. #cubecanvas #art #asmr #rubiksmosaic #satisfying",
      "From blank frame to timeless museum classic in seconds 🖼️ drop a comment with the next painting you want to see! #cubecanvas #painting #classicart #oddlysatisfying #puzzleart",
    ],
  },
};
