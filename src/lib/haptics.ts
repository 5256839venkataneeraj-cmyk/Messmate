/**
 * haptics.ts – Haptic feedback wrapper
 */

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}

export function vibrate(pattern: number | number[] = 10) {
  if (!hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // silently fail — haptics not critical
    }
  }
}

export function triggerHaptic(pattern: number | number[] = 10) {
  vibrate(pattern);
}

export function hapticLight() {
  vibrate(10);
}

export function hapticMedium() {
  vibrate(20);
}

export function hapticSuccess() {
  vibrate([10, 50, 20]);
}

export function hapticError() {
  vibrate([30, 20, 30]);
}
