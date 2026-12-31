import type { ProjectSpec } from '../types/studio';

/**
 * Paris — Eiffel Tower (Neon template)
 * - Exact 1:1 sunlit golden autumn shot of the Eiffel Tower framed by glowing leaves
 * - Bright sunny yellow-gold studio sweep (zero brown!) echoing the golden sky
 */
export const parisEiffelProject: ProjectSpec = {
  id: 'paris-eiffel-neon',
  title: 'Paris Eiffel Tower',
  templateId: 'neon',
  createdAt: '2026-12-30',
  imageUrl: '/projects/paris-eiffel.jpg',
  imageLabel: 'Eiffel Tower Paris',
  backdrop: {
    name: 'Bright Sunny Gold Sweep',
    topHex: '#FFCA3A',
    bottomHex: '#FFE58A',
    reflectiveFloor: false,
  },
  seed: 73619,
  duration: 8.36,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Golden-hour Eiffel Tower framed by autumn foliage over a bright sunlit yellow-gold backdrop.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Eiffel Tower in Paris out of Rubik's cubes 🇫🇷✨ that golden sunlight hits unreal! #cubecanvas #paris #eiffeltower #rubikscube #mosaic",
      "Wait until the glowing sunset locks into place 🔥 sound on for the ASMR clicks. #cubecanvas #france #asmr #rubiksmosaic #satisfying",
      "Which world landmark should I build next? Drop it in the comments 🌍 #cubecanvas #travel #architecture #oddlysatisfying #puzzleart",
    ],
    youtubeTitles: [
      "Making the Eiffel Tower on Rubik's Cubes 🇫🇷 #shorts",
      "Satisfying ASMR Paris Sunset Cube Solve ✨ #eiffeltower",
      "Wait Until Paris Lights Up in Gold 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Eiffel Tower at golden hour out of Rubik's cubes 🇫🇷 watch the autumn leaves and sunlit sky lock into place on that bright golden stage! Which landmark is next? #cubecanvas #paris #eiffeltower #rubikscube #shorts",
      "Turn up the sound for this crisp ASMR Paris Rubik's cube mosaic ✨ glossy tiles and sharp shadows all the way through. #cubecanvas #france #asmr #rubiksmosaic #satisfying",
      "From empty tray to sunlit Paris icon in seconds 🌍 rate this one 1–10 below! #cubecanvas #travel #architecture #oddlysatisfying #puzzleart",
    ],
  },
};
