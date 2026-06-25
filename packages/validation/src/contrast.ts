/**
 * contrast.ts — Pure TypeScript WCAG AA contrast ratio calculator.
 *
 * No browser dependencies. Uses the WCAG 2.1 formula:
 *   - Relative luminance: L = 0.2126*R + 0.7152*G + 0.0723*B
 *   - Each channel is sRGB linearized
 *   - Contrast ratio: (L1 + 0.05) / (L2 + 0.05)
 */

// ── sRGB linearization ─────────────────────────────────────────────────────────

/**
 * Linearize a single sRGB channel (0–1 range).
 *   If c ≤ 0.04045 → c / 12.92
 *   Else          → ((c + 0.055) / 1.055) ^ 2.4
 */
function linearize(channel: number): number {
  if (channel <= 0.04045) {
    return channel / 12.92;
  }
  return Math.pow((channel + 0.055) / 1.055, 2.4);
}

// ── Relative luminance ─────────────────────────────────────────────────────────

/**
 * Compute WCAG relative luminance from an (r, g, b) tuple.
 * Each value must be in the range 0–1 (already normalized).
 * Formula: L = 0.2126*R + 0.7152*G + 0.0722*B
 * (WCAG 2.1 spec uses 0.0722 for the blue coefficient)
 */
export function relativeLuminance(r: number, g: number, b: number): number {
  return (
    0.2126 * linearize(r) +
    0.7152 * linearize(g) +
    0.0722 * linearize(b)
  );
}

/**
 * Parse a hex color string (#RGB or #RRGGBB) to an (r, g, b) tuple in 0–1 range.
 * Returns null if the string is not a valid hex color.
 */
export function hexToRgb(
  hex: string,
): { r: number; g: number; b: number } | null {
  if (typeof hex !== "string") return null;
  const cleaned = hex.replace(/^#/, "");
  // Validate: exactly 3 or 6 hex characters
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  if (cleaned.length === 3) {
    const [r, g, b] = cleaned;
    return {
      r: parseInt(r + r, 16) / 255,
      g: parseInt(g + g, 16) / 255,
      b: parseInt(b + b, 16) / 255,
    };
  }
  if (cleaned.length === 6) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16) / 255,
      g: parseInt(cleaned.slice(2, 4), 16) / 255,
      b: parseInt(cleaned.slice(4, 6), 16) / 255,
    };
  }
  return null;
}

// ── Contrast ratio ─────────────────────────────────────────────────────────────

/**
 * Compute the WCAG contrast ratio between two relative luminance values.
 * Ratio = (L1 + 0.05) / (L2 + 0.05) where L1 ≥ L2.
 */
export function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Compute the contrast ratio between two hex colors.
 */
export function contrastRatioFromHex(hex1: string, hex2: string): number | null {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return null;
  const l1 = relativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = relativeLuminance(rgb2.r, rgb2.g, rgb2.b);
  return contrastRatio(l1, l2);
}

// ── WCAG AA checks ─────────────────────────────────────────────────────────────

/**
 * Check if a contrast ratio passes WCAG AA for normal text (≥ 4.5:1).
 */
export function passesAANormal(ratio: number): boolean {
  return ratio >= 4.5;
}

/**
 * Check if a contrast ratio passes WCAG AA for large text (≥ 3:1).
 * Large text is defined as ≥18pt or ≥14pt bold.
 */
export function passesAALarge(ratio: number): boolean {
  return ratio >= 3.0;
}

/**
 * Convenience: check two hex colors against WCAG AA normal text threshold.
 * Returns null if a color string is invalid.
 */
export function checkContrastAA(
  foreground: string,
  background: string,
): { ratio: number; passes: boolean; largePasses: boolean } | null {
  const ratio = contrastRatioFromHex(foreground, background);
  if (ratio === null) return null;
  return {
    ratio,
    passes: passesAANormal(ratio),
    largePasses: passesAALarge(ratio),
  };
}
