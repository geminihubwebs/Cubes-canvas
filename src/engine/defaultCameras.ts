/**
 * Saved default camera configurations for every permanent Cube Canvas template.
 * Kept in one dedicated file so custom coordinates from Camera Free Mode can
 * always be compared against or reverted to the exact original framing.
 */
export interface StaticCameraConfig {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface PrismCameraConfig {
  lowPos: [number, number, number];
  lowTarget: [number, number, number];
  highPos: [number, number, number];
  highTarget: [number, number, number];
  fov: number;
}

export const DEFAULT_TEMPLATE_CAMERAS: {
  everest: StaticCameraConfig;
  swiss: StaticCameraConfig;
  neon: StaticCameraConfig;
  prism: PrismCameraConfig;
  atlas: StaticCameraConfig;
} = {
  everest: {
    pos: [0, 14.5, 9.96],
    target: [0, 0.35, -0.05],
    fov: 36,
  },
  swiss: {
    pos: [0, 14.5, 9.96],
    target: [0, 0.35, -0.05],
    fov: 36,
  },
  neon: {
    pos: [0, 14.5, 9.96],
    target: [0, 0.35, -0.05],
    fov: 36,
  },
  prism: {
    lowPos: [0, 10.2, 16.2],
    lowTarget: [0, 1.35, 0.0],
    highPos: [0, 17.6, 7.6],
    highTarget: [0, 0.35, 0.0],
    fov: 38,
  },
  atlas: {
    pos: [0, 12.15, 23.2],
    target: [0, 11.85, -1.65],
    fov: 42,
  },
};
