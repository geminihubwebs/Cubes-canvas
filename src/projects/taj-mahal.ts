import type { ProjectSpec } from '../types/studio';

/**
 * Taj Mahal — Golden Sunrise (Swiss template)
 * - Category 3: Classic Art & Famous Landmarks
 * - Web-referenced Makrana marble glow, symmetrical minarets & central reflecting pool at dawn
 * - Deep sunrise sapphire studio sweep framing the warm amber-gold monument cleanly
 */
export const tajMahalProject: ProjectSpec = {
  id: 'taj-mahal-swiss',
  title: 'Taj Mahal',
  templateId: 'swiss',
  createdAt: '2027-01-01',
  imageUrl: '/projects/taj-mahal.jpg',
  imageLabel: 'Taj Mahal Sunrise',
  backdrop: {
    name: 'Sunrise Sapphire Sweep',
    topHex: '#154B7A',
    bottomHex: '#2A7AC0',
    reflectiveFloor: false,
  },
  seed: 94713,
  duration: 10.38,
  fps: 60,
  width: 1080,
  height: 1920,
  notes: 'Symmetrical wide view of the Taj Mahal glowing warm gold at sunrise mirrored cleanly in the central reflecting pool.',
  socialCopy: {
    tiktokCaptions: [
      "Making the Taj Mahal at sunrise out of Rubik's cubes 🌅 that reflection looks unreal! #cubecanvas #tajmahal #india #rubikscube #mosaic",
      "Sound on for those crisp ASMR clicks right into place ✨ which world landmark next? #cubecanvas #travel #asmr #rubiksmosaic #satisfying",
      "Golden marble meeting cerulean dawn sky 🔥 rate this build 1–10! #cubecanvas #architecture #oddlysatisfying #puzzleart #cubing",
    ],
    youtubeTitles: [
      "Making the Taj Mahal on Rubik's Cubes 🌅 #shorts",
      "Satisfying ASMR Taj Mahal Cube Solve ✨ #india",
      "Which World Landmark Next? 🔥 #rubikscube",
    ],
    youtubeDescriptions: [
      "Building the Taj Mahal at golden sunrise out of Rubik's cubes 🌅 glowing marble dome, symmetrical minarets, and glassy reflecting pool against a rich dawn sky. Which landmark should we build next? #cubecanvas #tajmahal #india #rubikscube #shorts",
      "Sound on for this crisp ASMR Taj Mahal Rubik's cube solve ✨ watch the outer border flip in before the center snaps home. #cubecanvas #travel #asmr #rubiksmosaic #satisfying",
      "Pure architectural symmetry cube by cube 🔥 rate this build 1–10 below! #cubecanvas #architecture #oddlysatisfying #puzzleart #cubing",
    ],
  },
};
