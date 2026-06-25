/** Generate a simple SVG monogram from a company name. */
export function makeMonogram(name: string, primary: string): string {
  const initials = extractInitials(name);
  // ponytail: inline SVG, no lib needed for a circle + text
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">`,
    `<circle cx="40" cy="40" r="40" fill="${primary}"/>`,
    `<text x="40" y="40" dominant-baseline="central" text-anchor="middle"`,
    ` font-family="Georgia,serif" font-size="${initials.length > 2 ? 20 : 26}"`,
    ` font-weight="bold" fill="#ffffff">${esc(initials)}</text>`,
    `</svg>`,
  ].join("");
}

function extractInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  // First letter of first two significant words (skip short stopwords)
  const sig = words.filter((w) => w.length > 2);
  const pool = sig.length >= 2 ? sig : words;
  return pool
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
