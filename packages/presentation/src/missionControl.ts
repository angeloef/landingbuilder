import type { MissionState } from "@lpb/contracts";

export interface MissionSummary {
  mission_id: string;
  estado: string;
  completitud: number; // % features done (estado === "ok")
  assertions_pendientes: string[]; // assertion IDs still not passing
  presupuesto_usado: number;
  ultimo_handoff_status?: string;
}

export interface MissionControlReport {
  resumen: {
    total: number;
    aprobados: number;
    presentados: number;
    en_cola: number;
    ejecutando: number;
    validando: number;
    tasa_completitud: number; // % features completed across all missions
    presupuesto_total_usado: number;
  };
  misiones: MissionSummary[];
  cola_revision: MissionSummary[]; // missions needing attention
}

/**
 * Aggregate mission states into a MissionControlReport.
 *
 * Logic:
 * - Count missions by estado
 * - Calculate % completitud: features with estado "ok" / total features
 * - Budget: sum tokens_usados across all
 * - Review queue: missions with failed validations or follow_up_features
 *
 * @param states  Array of MissionState objects
 * @returns MissionControlReport
 */
export function runMissionControl(states: MissionState[]): MissionControlReport {
  let total = states.length;
  let aprobados = 0;
  let presentados = 0;
  let en_cola = 0;
  let ejecutando = 0;
  let validando = 0;

  let totalFeatures = 0;
  let okFeatures = 0;
  let totalTokens = 0;

  const misiones: MissionSummary[] = [];
  const cola_revision: MissionSummary[] = [];

  for (const s of states) {
    // Count by estado
    switch (s.estado) {
      case "aprobado":
        aprobados++;
        break;
      case "presentado":
        presentados++;
        break;
      case "en_cola":
        en_cola++;
        break;
      case "ejecutando":
        ejecutando++;
        break;
      case "validando":
        validando++;
        break;
      // planificando doesn't have a dedicated counter but is counted in total
    }

    // Feature completeness
    const featCount = s.features.length;
    totalFeatures += featCount;
    const featOk = s.features.filter((f) => f.estado === "ok").length;
    okFeatures += featOk;

    // Budget
    totalTokens += s.presupuesto.tokens_usados;

    // Pending assertions — gather assertion IDs from features that are not "ok"
    const pendingAssertions: string[] = [];
    for (const feat of s.features) {
      if (feat.estado !== "ok") {
        for (const a of feat.assertions) {
          pendingAssertions.push(a);
        }
      }
    }

    // Last handoff status
    const lastHandoff =
      s.handoffs.length > 0
        ? (s.handoffs as any[])[s.handoffs.length - 1]?.estado ?? undefined
        : undefined;

    const summary: MissionSummary = {
      mission_id: s.mission_id,
      estado: s.estado,
      completitud: featCount > 0 ? Math.round((featOk / featCount) * 100) : 0,
      assertions_pendientes: pendingAssertions,
      presupuesto_usado: s.presupuesto.tokens_usados,
      ultimo_handoff_status: lastHandoff,
    };

    misiones.push(summary);

    // Review queue: failed validations or follow_up_features
    const hasFailedValidation = s.validaciones.some((v) => v.resultado === "fail");
    const hasFollowUp = s.follow_up_features.length > 0;
    if (hasFailedValidation || hasFollowUp) {
      cola_revision.push(summary);
    }
  }

  const tasa_completitud =
    totalFeatures > 0 ? Math.round((okFeatures / totalFeatures) * 100) : 0;

  return {
    resumen: {
      total,
      aprobados,
      presentados,
      en_cola,
      ejecutando,
      validando,
      tasa_completitud,
      presupuesto_total_usado: totalTokens,
    },
    misiones,
    cola_revision,
  };
}
