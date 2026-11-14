/**
 * Configuration tunables for Lodestone (ferrofluid switch) and MeshFlow (ambient grid).
 * Every timing, dimension, physics parameter, and color is centralized here.
 * No magic numbers scattered across the codebase.
 */

export const LodestoneConfig = {
  // Dimensions for standard sizes (width x height in px for vertical orientation)
  sizes: {
    sm: { width: 44, length: 110, dropRadius: 12, magnetWidth: 26, magnetLength: 42 },
    md: { width: 56, length: 150, dropRadius: 16, magnetWidth: 32, magnetLength: 52 },
    lg: { width: 72, length: 200, dropRadius: 21, magnetWidth: 40, magnetLength: 64 },
  },

  // Drop deformation and lag
  fluid: {
    maxStretch: 0.42,          // Max elongation along travel vector (scale factor)
    minPerpScale: 0.72,        // Min contraction perpendicular to travel
    velocitySmoothing: 0.18,   // Velocity low-pass filter factor
    springDamping: 0.22,       // Lag interpolation factor toward magnet
    satelliteCount: 3,         // Number of trailing droplets
    satelliteRadii: [5, 3.5, 2.5], // Radius of each satellite droplet
    satelliteLags: [0.12, 0.22, 0.34], // Distance lag behind main drop
  },

  // Rosensweig instability spikes
  spikes: {
    count: 32,                 // Number of procedural spikes
    restHeight: 0,             // Height when completely relaxed at 0 progress
    protoHeight: 3.5,          // Max height of proto-spikes facing magnet during drag
    eruptHeight: 22,           // Peak spike height during eruption
    settledHeight: 9,          // Steady-state spike crown height in dark mode
    noiseFreq: 0.45,           // Angular noise frequency
    breatheSpeed: 2.2,         // Speed of magnetic breathing oscillation
    jitterAmount: 1.8,         // Micro-jitter amplitude in px
  },

  // Master timeline choreography durations (seconds)
  timing: {
    commitThreshold: 0.85,     // Progress needed to auto-commit on release
    snapDuration: 0.45,        // Duration to snap to 0 or 1 on release
    anticipationDuration: 0.16,// Compression before eruption
    eruptionDuration: 0.55,    // Rosensweig spike eruption duration
    floodDuration: 1.05,       // Spiked circle flood expansion duration
    floodFadeDuration: 0.4,    // Fade out overlay after theme swap
    reverseDuration: 0.85,     // Draining rewind duration
    reducedMotionDuration: 0.2,// Fast slide/fade for prefers-reduced-motion
  },

  // Colors and visual accents
  colors: {
    dropBase: '#07080b',
    dropSpecular: 'rgba(255, 255, 255, 0.85)',
    dropRimViolet: 'rgba(155, 89, 255, 0.45)',
    blacklightViolet: '#7a2cff',
    blacklightIndigo: '#3b0fff',
    blacklightCyan: '#00f0ff',
    magnetNorth: '#ef4444',
    magnetSouth: '#3b82f6',
    magnetBody: '#cbd5e1',
    channelBg: 'rgba(12, 15, 20, 0.85)',
    channelBorder: 'rgba(255, 255, 255, 0.12)',
  },

  // Eases
  eases: {
    viscous: 'power3.out',
    eruption: 'back.out(2.2)',
    recoil: 'elastic.out(1, 0.45)',
    anticipation: 'power2.in',
    flood: 'power4.inOut',
    reverse: 'power2.inOut',
  },
} as const;

export const MeshFlowConfig = {
  // Grid lattice
  grid: {
    defaultSpacing: 32,        // Spacing between dots in px
    marginCells: 1,            // Extra cells drawn outside viewport
    maxDPR: 2,                 // Cap devicePixelRatio to save mobile GPU
  },

  // The One Gaussian singularity
  gaussian: {
    defaultSigma: 160,         // Radius parameter in px (spread of well)
    defaultK: 0.78,            // Displacement pull factor (must be <= 0.90)
    cutoffSigmaMultiplier: 4,  // Beyond 4 * sigma, g(r) < 0.00034 -> no displacement
  },

  // Alpha, line width, dot radius
  appearance: {
    restAlpha: 0.05,           // Almost invisible at rest (prompt specifies 0.04 - 0.06)
    activeAlpha: 0.48,         // Brightness at the singularity center
    restDotRadius: 1.2,        // Radius of resting dots in px
    activeDotRadius: 3.2,      // Radius of dots pulled into the singularity
    restLineWidth: 0.75,       // Line width of resting grid lines
    activeLineWidth: 1.8,      // Line width of lines near the singularity
    alphaBands: 6,             // Number of quantized stroke/fill batching bins
    subdivisionThreshold: 0.14,// Where g > threshold, subdivide line into 3 sub-points
  },

  // Singularity dynamics and lag
  motion: {
    lagDamping: 0.16,          // QuickTo lag factor behind pointer
    dwellTime: 0.8,            // Seconds of resting cursor to reach maximum well depth
    dwellBonus: 0.22,          // Extra strength added during dwell
    releaseDuration: 1.1,      // Duration for elastic rebound when pointer leaves
    anchorHandoverDuration: 0.4,// Duration to smoothly tween anchor back to pointer
  },

  // Theming defaults (read from CSS variables, with fallbacks)
  theming: {
    light: {
      dot: 'rgba(22, 26, 31, 0.8)',
      line: 'rgba(22, 26, 31, 0.5)',
      accent: 'rgba(122, 44, 255, 0.4)',
    },
    dark: {
      dot: 'rgba(244, 241, 234, 0.8)',
      line: 'rgba(244, 241, 234, 0.5)',
      accent: 'rgba(175, 120, 255, 0.5)',
    },
  },
} as const;
