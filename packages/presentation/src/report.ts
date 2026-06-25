import type { MissionControlReport } from "./missionControl.js";

/**
 * Format a MissionControlReport as a human-readable text table.
 *
 * @param report  The report to format
 * @returns Formatted text string
 */
export function formatReport(report: MissionControlReport): string {
  const { resumen, misiones, cola_revision } = report;

  const lines: string[] = [];

  // ── Header ───────────────────────────────────────────────────────────
  lines.push("═══════════════════════════════════════════");
  lines.push(" MISSION CONTROL — Landing Page Builder");
  lines.push("═══════════════════════════════════════════");
  lines.push("");

  // ── Resumen ──────────────────────────────────────────────────────────
  lines.push("Resumen");
  lines.push(`  Total misiones:    ${resumen.total}`);

  if (resumen.total > 0) {
    const pct = (n: number) => Math.round((n / resumen.total) * 100);
    const bar = (n: number) => {
      const filled = Math.round((n / resumen.total) * 10);
      return "█".repeat(filled) + "░".repeat(10 - filled);
    };

    lines.push(`  Aprobados:         ${resumen.aprobados}  ${bar(resumen.aprobados)} ${pct(resumen.aprobados)}%`);
    lines.push(`  En cola:           ${resumen.en_cola}  ${bar(resumen.en_cola)} ${pct(resumen.en_cola)}%`);
    lines.push(`  Ejecutando:        ${resumen.ejecutando}  ${bar(resumen.ejecutando)} ${pct(resumen.ejecutando)}%`);
    lines.push(`  Validando:         ${resumen.validando}  ${bar(resumen.validando)} ${pct(resumen.validando)}%`);
    lines.push(`  Presentados:       ${resumen.presentados}  ${bar(resumen.presentados)} ${pct(resumen.presentados)}%`);
  }

  lines.push(`  Completitud global: ${resumen.tasa_completitud}%`);
  lines.push(`  Presupuesto usado:  ${formatTokens(resumen.presupuesto_total_usado)} | ${formatUSD(resumen.presupuesto_total_usado)}`);

  lines.push("");

  // ── Misiones detail ──────────────────────────────────────────────────
  lines.push("Misiones");
  lines.push("  ID                      Estado        Compl.  Tokens   Handoff");
  lines.push("  " + "─".repeat(65));

  for (const m of misiones) {
    const id = m.mission_id.padEnd(24).slice(0, 24);
    const estado = m.estado.padEnd(12).slice(0, 12);
    const compl = `${m.completitud}%`.padStart(6);
    const tok = formatShortTokens(m.presupuesto_usado).padStart(8);
    const handoff = (m.ultimo_handoff_status ?? "—").padEnd(8).slice(0, 8);
    lines.push(`  ${id} ${estado} ${compl} ${tok} ${handoff}`);
  }

  lines.push("");

  // ── Review queue ─────────────────────────────────────────────────────
  if (cola_revision.length > 0) {
    lines.push(`Cola de revisión (${cola_revision.length})`);
    for (const m of cola_revision) {
      const reasons: string[] = [];
      if (m.assertions_pendientes.length > 0) {
        for (const a of m.assertions_pendientes) {
          reasons.push(`${a} pendiente`);
        }
      }
      if (reasons.length === 0) {
        reasons.push("requiere atención");
      }
      for (const r of reasons) {
        lines.push(`  ${m.mission_id}  → ${r}`);
      }
    }
    lines.push("");
  }

  lines.push("═══════════════════════════════════════════");

  return lines.join("\n");
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M tokens | $${(tokens * 0.00000375).toFixed(2)} USD`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}K tokens | $${(tokens * 0.00000375).toFixed(2)} USD`;
  }
  return `${tokens} tokens | $${(tokens * 0.00000375).toFixed(2)} USD`;
}

function formatUSD(tokens: number): string {
  const usd = tokens * 0.00000375;
  if (usd >= 1) return `$${usd.toFixed(2)} USD`;
  return `$${usd.toFixed(4)} USD`;
}

function formatShortTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return `${tokens}`;
}
