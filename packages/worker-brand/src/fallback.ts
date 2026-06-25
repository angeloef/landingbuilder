/**
 * Default legal/professional palette + SVG monogram generator.
 * Used when real brand extraction is unavailable or fails.
 * BR-01: monograma for fallback, real only if extracted from site.
 */

import type { Tokens } from "@lpb/contracts";

export const LEGAL_PALETTE = {
  primary: "#1a365d",   // deep navy blue
  secondary: "#2b6cb0", // medium blue
  surface: "#ffffff",
  text: "#1a202c",      // dark gray
  accent: "#c5a24b",    // gold — legal accent
} as const;

/**
 * Generate a self-contained SVG monogram from a company name.
 * Takes initials from the entity name, renders them centered
 * in a rounded square using primary + surface colors.
 */
export function makeMonogram(name: string, primary: string): string {
  const initials = extractInitials(name);
  const fontSize = initials.length > 2 ? 20 : 26;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">`,
    `<rect width="80" height="80" rx="16" fill="${primary}"/>`,
    `<text x="40" y="40" dominant-baseline="central" text-anchor="middle"`,
    ` font-family="Georgia,serif" font-size="${fontSize}"`,
    ` font-weight="bold" fill="#ffffff">${esc(initials)}</text>`,
    `</svg>`,
  ].join("");
}

/**
 * Build a fallback Tokens object (BR-01 compliant monogram).
 */
export function fallbackTokens(
  mission_id: string,
  nombre: string,
): Tokens {
  const primary = LEGAL_PALETTE.primary;
  return {
    mission_id,
    color: {
      primary,
      secondary: LEGAL_PALETTE.secondary,
      surface: LEGAL_PALETTE.surface,
      text: LEGAL_PALETTE.text,
      accent: LEGAL_PALETTE.accent,
    },
    typography: {
      headingFont: "Playfair Display",
      bodyFont: "Inter",
    },
    logo: {
      tipo: "monograma",
      valor: makeMonogram(nombre, primary),
    },
    radius: "8px",
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

// Common legal/professional Spanish prefixes to skip in monogram extraction
const LEGAL_PREFIXES = new Set([
  "estudio", "jurídico", "juridico", "bufete", "abogados",
  "abogada", "abogado", "consultora", "consultoría", "consultoria",
  "despacho", "dr", "dra", "dardo", "lic", "licenciado", "licenciada",
]);

function extractInitials(name: string): string {
  // Strip non-letter characters but keep Spanish/European accented chars
  const cleaned = name.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ\s]/g, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);

  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  // Filter out common legal prefixes to get the meaningful firm name
  const meaningful = words.filter(
    (w) => !LEGAL_PREFIXES.has(w.toLowerCase()),
  );

  if (meaningful.length === 0) {
    // All words were prefixes — fall back to original words
    return extractFromPool(words);
  }
  if (meaningful.length === 1) {
    // Single-word meaningful name (e.g. "Koziarski") → first 2 chars
    return meaningful[0].slice(0, 2).toUpperCase();
  }

  return extractFromPool(meaningful);
}

/**
 * Extract initials from a pool of 2+ words:
 * take first letter of first two significant (>2 char) words.
 */
function extractFromPool(words: string[]): string {
  const sig = words.filter((w) => w.length > 2);
  const pool = sig.length >= 2 ? sig : words;
  return pool
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
