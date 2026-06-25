import { createProvider } from "@lpb/contracts";
import { SoftData } from "./types.js";

const SYSTEM_PROMPT = `Sos un analista de sitios web de estudios jurídicos argentinos.
Analizá el HTML del sitio y extraé:
- areasPractica: lista de áreas de práctica mencionadas
- tono: "formal" | "moderno" | "tradicional" | "minimalista"
- colorPrimario: color predominante en hex (#rrggbb)
- logoUrl: URL de la imagen del logo (si aparece en og:image o similar)

Respondé SOLO con JSON válido.`;

/** Extract soft data from website HTML using configured LLM provider. */
export async function extractSoftData(html: string): Promise<SoftData> {
  const provider = createProvider();
  const model = process.env.LLM_MODEL || undefined;

  const response = await provider.chat(
    [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `HTML del sitio:\n\n${html.slice(0, 15000)}`,
      },
    ],
    { maxTokens: 512, model },
  );

  // Clean markdown fences if present
  const cleaned = response
    .replace(/^```(?:json)?\s*/, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned) as SoftData;
  } catch {
    return { areasPractica: [] };
  }
}
