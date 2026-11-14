/**
 * Pure mathematical helpers for Rosensweig instability spike generation,
 * Gaussian singularity displacement, and SVG path reconstruction.
 */

// Simple fast pseudo-random / noise generator based on angle and time
export function pseudoNoise(angle: number, seed: number, time: number): number {
  const val = Math.sin(angle * 7.13 + seed * 13.37 + time * 2.1) * 0.4 +
              Math.sin(angle * 19.41 - seed * 5.71 + time * 3.7) * 0.35 +
              Math.cos(angle * 3.17 + time * 1.2) * 0.25;
  return Math.max(0, (val + 1) * 0.5); // 0.0 to 1.0
}

/**
 * Generates an SVG path for the Rosensweig ferrofluid droplet with radial spikes.
 * Uses cubic Beziers so the spikes have sharp needle tips and wide, liquid-meniscus bases.
 */
export function generateRosensweigSpikesPath(
  cx: number,
  cy: number,
  baseRadius: number,
  spikeHeight: number,
  count: number,
  time: number,
  directionalBiasAngle: number | null = null,
  directionalBiasStrength: number = 0
): string {
  if (spikeHeight <= 0.1) {
    // Return smooth circle
    return `M ${cx - baseRadius} ${cy} A ${baseRadius} ${baseRadius} 0 1 0 ${cx + baseRadius} ${cy} A ${baseRadius} ${baseRadius} 0 1 0 ${cx - baseRadius} ${cy} Z`;
  }

  const points: { x: number; y: number; tipX?: number; tipY?: number }[] = [];
  const angleStep = (Math.PI * 2) / count;

  let path = '';

  for (let i = 0; i < count; i++) {
    const angle = i * angleStep;
    const nextAngle = (i + 1) * angleStep;
    const midAngle = angle + angleStep * 0.5;

    // Noise modulation
    const noise = pseudoNoise(angle, i, time);

    // Directional bias toward the magnet
    let bias = 1;
    if (directionalBiasAngle !== null && directionalBiasStrength > 0) {
      const angleDiff = Math.abs(Math.atan2(Math.sin(midAngle - directionalBiasAngle), Math.cos(midAngle - directionalBiasAngle)));
      const proximity = Math.max(0, 1 - angleDiff / (Math.PI * 0.65));
      bias = 1 + proximity * directionalBiasStrength * 2.2;
    }

    const currentSpikeLen = spikeHeight * (0.65 + noise * 0.7) * bias;
    const tipR = baseRadius + currentSpikeLen;

    // Base point at valley
    const v1X = cx + Math.cos(angle) * (baseRadius * 0.96);
    const v1Y = cy + Math.sin(angle) * (baseRadius * 0.96);

    // Spike tip
    const tipX = cx + Math.cos(midAngle) * tipR;
    const tipY = cy + Math.sin(midAngle) * tipR;

    // Next base point at valley
    const v2X = cx + Math.cos(nextAngle) * (baseRadius * 0.96);
    const v2Y = cy + Math.sin(nextAngle) * (baseRadius * 0.96);

    // Control points for organic curved spike flank
    const cp1X = cx + Math.cos(angle + angleStep * 0.2) * (baseRadius + currentSpikeLen * 0.25);
    const cp1Y = cy + Math.sin(angle + angleStep * 0.2) * (baseRadius + currentSpikeLen * 0.25);

    const cp2X = cx + Math.cos(midAngle - angleStep * 0.08) * (tipR * 0.92);
    const cp2Y = cy + Math.sin(midAngle - angleStep * 0.08) * (tipR * 0.92);

    const cp3X = cx + Math.cos(midAngle + angleStep * 0.08) * (tipR * 0.92);
    const cp3Y = cy + Math.sin(midAngle + angleStep * 0.08) * (tipR * 0.92);

    const cp4X = cx + Math.cos(nextAngle - angleStep * 0.2) * (baseRadius + currentSpikeLen * 0.25);
    const cp4Y = cy + Math.sin(nextAngle - angleStep * 0.2) * (baseRadius + currentSpikeLen * 0.25);

    if (i === 0) {
      path += `M ${v1X.toFixed(2)} ${v1Y.toFixed(2)} `;
    }

    // Curve up to spike tip, then curve down to next valley
    path += `C ${cp1X.toFixed(2)} ${cp1Y.toFixed(2)}, ${cp2X.toFixed(2)} ${cp2Y.toFixed(2)}, ${tipX.toFixed(2)} ${tipY.toFixed(2)} `;
    path += `C ${cp3X.toFixed(2)} ${cp3Y.toFixed(2)}, ${cp4X.toFixed(2)} ${cp4Y.toFixed(2)}, ${v2X.toFixed(2)} ${v2Y.toFixed(2)} `;
  }

  path += 'Z';
  return path;
}

/**
 * Generates the expanding spiked flood path that erupts outward to cover the entire viewport.
 */
export function generateFloodSpikePath(
  cx: number,
  cy: number,
  radius: number,
  time: number,
  spikeCount: number = 44
): string {
  if (radius <= 1) return '';

  const angleStep = (Math.PI * 2) / spikeCount;
  let path = '';

  for (let i = 0; i < spikeCount; i++) {
    const angle = i * angleStep;
    const nextAngle = (i + 1) * angleStep;
    const midAngle = angle + angleStep * 0.5;

    // Irregular undulating outer spikes for organic liquid shockwave
    const noise = pseudoNoise(angle, i * 2, time * 1.5);
    const spikeAmp = Math.min(radius * 0.35, 120) * (0.7 + noise * 0.6);
    const tipR = radius + spikeAmp;

    const v1X = cx + Math.cos(angle) * (radius * 0.92);
    const v1Y = cy + Math.sin(angle) * (radius * 0.92);

    const tipX = cx + Math.cos(midAngle) * tipR;
    const tipY = cy + Math.sin(midAngle) * tipR;

    const v2X = cx + Math.cos(nextAngle) * (radius * 0.92);
    const v2Y = cy + Math.sin(nextAngle) * (radius * 0.92);

    if (i === 0) {
      path += `M ${v1X.toFixed(1)} ${v1Y.toFixed(1)} `;
    }

    path += `Q ${cx + Math.cos(angle + angleStep * 0.25) * (radius + spikeAmp * 0.35)} ${cy + Math.sin(angle + angleStep * 0.25) * (radius + spikeAmp * 0.35)}, ${tipX.toFixed(1)} ${tipY.toFixed(1)} `;
    path += `Q ${cx + Math.cos(nextAngle - angleStep * 0.25) * (radius + spikeAmp * 0.35)} ${cy + Math.sin(nextAngle - angleStep * 0.25) * (radius + spikeAmp * 0.35)}, ${v2X.toFixed(1)} ${v2Y.toFixed(1)} `;
  }

  path += 'Z';
  return path;
}

/**
 * The One Gaussian falloff function.
 * g(r) = exp(-r^2 / (2 * sigma^2))
 */
export function calculateGaussian(rSq: number, twoSigmaSq: number): number {
  return Math.exp(-rSq / twoSigmaSq);
}

/**
 * Parses a CSS hex or rgb/rgba string into [r, g, b, a].
 */
export function parseCssColor(colorStr: string): [number, number, number, number] {
  if (!colorStr) return [0, 0, 0, 1];
  const trimmed = colorStr.trim();

  // Hex
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((c) => c + c).join('');
    }
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    return [r, g, b, 1];
  }

  // rgba or rgb
  const match = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (match) {
    return [
      parseInt(match[1], 10) || 0,
      parseInt(match[2], 10) || 0,
      parseInt(match[3], 10) || 0,
      match[4] !== undefined ? parseFloat(match[4]) : 1,
    ];
  }

  return [0, 0, 0, 1];
}
