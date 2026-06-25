/**
 * Brand extraction from a website — stub implementation.
 *
 * Currently returns the default palette with a log message.
 * Structured as a modular module so a real Playwright-based
 * extraction can be plugged in later (swap the body with
 * real Playwright calls, or use prompt.ts for Claude-based
 * extraction).
 */

import { fallbackTokens, LEGAL_PALETTE } from "./fallback.js";
import type { Dossier, Tokens } from "@lpb/contracts";

/**
 * Extract brand assets from a prospect's live website.
 *
 * CURRENTLY A STUB — logs "extraction not implemented — using fallback"
 * and returns the default legal palette + monogram.
 *
 * When the real extraction is ready:
 * 1. Remove this body
 * 2. Import/extract the website URL from dossier.place_id or a passed URL
 * 3. Use Playwright (or an LLM via prompt.ts) to extract:
 *    - Primary color (most used)
 *    - Surface/background color
 *    - Text color
 *    - Logo (URL or SVG)
 *    - Typography information
 * 4. Fall back to LEGAL_PALETTE for any missing values
 */
export async function extractFromSite(dossier: Dossier): Promise<Tokens> {
  console.log("[worker-brand] extraction not implemented — using fallback");
  return fallbackTokens(dossier.mission_id, dossier.entidad.nombre.valor);
}
