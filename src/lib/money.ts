/**
 * money.ts – Paise ↔ INR helpers (store as integer paise to avoid float errors)
 */

/** Format paise as INR string with en-IN locale */
export function formatINR(paise: number, options?: { compact?: boolean }): string {
  const rupees = paise / 100;
  if (options?.compact) {
    if (Math.abs(rupees) >= 1_00_000) {
      return `₹${(rupees / 1_00_000).toFixed(1)}L`;
    }
    if (Math.abs(rupees) >= 1_000) {
      return `₹${(rupees / 1_000).toFixed(1)}K`;
    }
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rupees);
}

/** Convert rupees (number, possibly float) to paise as integer */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Convert paise to rupees */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/** Parse a user input string to paise (handles decimals) */
export function parseInputToPaise(input: string): number | null {
  const val = parseFloat(input.replace(/[^0-9.]/g, ''));
  if (isNaN(val) || val < 0) return null;
  return Math.round(val * 100);
}

/** Clamp a paise value to a safe range */
export function clampPaise(paise: number, min = 0, max = 10_000_00_00): number {
  return Math.max(min, Math.min(max, paise));
}
