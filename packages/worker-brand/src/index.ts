import type { Dossier, Tokens } from "@lpb/contracts";
import { extractFromSite } from "./extract.js";
import { fallbackTokens } from "./fallback.js";

export type { Dossier, Tokens } from "@lpb/contracts";

/**
 * Generates design tokens (Tokens) from a Dossier.
 *
 * Strategy:
 * - If dossier.estado_web === "web_propia": attempt brand extraction
 *   from the prospect's website (currently a stub).
 * - For all other cases (or if extraction fails): return the default
 *   legal palette + SVG monogram (BR-01 compliant).
 */
export async function generateTokens(dossier: Dossier): Promise<Tokens> {
  const nombre = dossier.entidad.nombre.valor;

  // If prospect has a real website, try extraction
  if (dossier.estado_web === "web_propia") {
    try {
      return await extractFromSite(dossier);
    } catch (e) {
      // Fall through to fallback
    }
  }

  return fallbackTokens(dossier.mission_id, nombre);
}
