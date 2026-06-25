import { createProvider } from "@lpb/contracts";
import type { Dossier } from "@lpb/contracts";
import { Copy } from "@lpb/contracts";
import { buildPrompt } from "./prompt.js";

export type { Dossier, Copy };

/**
 * Sanitizes raw LLM output before Zod validation.
 * - Invalid emails are deleted rather than causing a parse failure.
 * - Phone numbers are cleaned of non-digit characters (except +()- and spaces).
 * - Default values are provided for missing CTA and contact title.
 */
function sanitizeCopy(raw: any): any {
  const copy = { ...raw };

  // Validate email — delete if invalid
  if (copy.contacto?.email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(copy.contacto.email)) {
      console.warn(
        `[worker-copy] Invalid email removed: "${copy.contacto.email}"`,
      );
      delete copy.contacto.email;
    }
  }

  // Clean phone numbers — strip non-digit chars except +()- and spaces
  if (copy.contacto?.telefono) {
    copy.contacto.telefono = copy.contacto.telefono
      .replace(/[^\d+()\-\s]/g, "")
      .trim();
  }
  if (copy.contacto?.whatsapp) {
    copy.contacto.whatsapp = copy.contacto.whatsapp
      .replace(/[^\d+()\-\s]/g, "")
      .trim();
  }

  // Default CTA text if missing or too short
  if (!copy.hero?.cta_texto || copy.hero.cta_texto.trim().length < 3) {
    copy.hero = { ...copy.hero, cta_texto: "Consultar por WhatsApp" };
  }

  // Ensure required fields exist
  if (!copy.contacto?.titulo) {
    copy.contacto = { ...copy.contacto, titulo: "Contacto" };
  }

  return copy;
}

/**
 * Generates copy.json from a dossier.
 * Guardrail: prueba_social is stripped unless dossier has real reviews (AC-02).
 * Uses configured LLM provider (DEEPSEEK_API_KEY, ANTHROPIC_API_KEY, or OPENAI_API_KEY).
 */
export async function generateCopy(dossier: Dossier): Promise<Copy> {
  const provider = createProvider();
  const model = process.env.LLM_MODEL || undefined;
  const { system, user } = buildPrompt(dossier);

  const response = await provider.chat(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    { maxTokens: 1024, model },
  );

  // Parse and sanitize the response
  const cleaned = response.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  const rawJson = JSON.parse(cleaned);
  const sanitized = sanitizeCopy(rawJson);
  const raw = Copy.parse(sanitized);

  // ponytail: hard guardrail — LLM output cannot override this; AC-02 compliance.
  const hasRealReviews = (dossier.prueba_social?.resenas ?? []).length > 0;
  if (!hasRealReviews) {
    const { prueba_social: _dropped, ...rest } = raw;
    return rest as Copy;
  }

  return raw;
}
