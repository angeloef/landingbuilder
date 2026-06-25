import { describe, it, expect } from "vitest";
import type { MissionState } from "@lpb/contracts";
import { runMissionControl } from "../src/missionControl.js";
import { formatReport } from "../src/report.js";

// ── Fixtures ──────────────────────────────────────────────────────────────

const m1: MissionState = {
  mission_id: "m1-aprobada",
  estado: "aprobado",
  milestone_actual: 3,
  presupuesto: { tokens_max: 500000, tokens_usados: 320000, usd_max: 10 },
  features: [
    { id: "F-001", estado: "ok", assertions: ["AC-01", "AC-02"] },
    { id: "F-002", estado: "ok", assertions: ["CP-01", "CP-02"] },
  ],
  validaciones: [
    { tipo: "scrutiny", resultado: "pass" },
    { tipo: "user_testing", resultado: "pass" },
  ],
  follow_up_features: [],
  handoffs: [
    { de: "worker-brand", para: "worker-copy", estado: "ok", timestamp: "2025-06-01T10:00:00Z" },
    { de: "worker-copy", para: "worker-assembly", estado: "ok", timestamp: "2025-06-01T12:00:00Z" },
  ],
};

const m2: MissionState = {
  mission_id: "m2-ejecutando",
  estado: "ejecutando",
  milestone_actual: 1,
  presupuesto: { tokens_max: 300000, tokens_usados: 145000, usd_max: 6 },
  features: [
    { id: "F-003", estado: "ok", assertions: ["AC-01"] },
    { id: "F-004", estado: "en_progreso", assertions: ["CP-03"] },
    { id: "F-005", estado: "pendiente", assertions: ["UX-01"] },
  ],
  validaciones: [],
  follow_up_features: ["UX-01 (contraste de color)"],
  handoffs: [
    { de: "worker-brand", para: "worker-copy", estado: "ok", timestamp: "2025-06-02T08:00:00Z" },
  ],
};

const m3: MissionState = {
  mission_id: "m3-en-cola",
  estado: "en_cola",
  milestone_actual: 0,
  presupuesto: { tokens_max: 200000, tokens_usados: 50000, usd_max: 4 },
  features: [],
  validaciones: [],
  follow_up_features: [],
  handoffs: [],
};

const m4: MissionState = {
  mission_id: "m4-fallo-scrutiny",
  estado: "validando",
  milestone_actual: 2,
  presupuesto: { tokens_max: 400000, tokens_usados: 200000, usd_max: 8 },
  features: [
    { id: "F-006", estado: "ok", assertions: ["AC-01"] },
    { id: "F-007", estado: "fail", assertions: ["UX-02"] },
  ],
  validaciones: [
    { tipo: "scrutiny", resultado: "fail", assertions_falladas: ["UX-02"] },
  ],
  follow_up_features: ["UX-02 (contraste de color)"],
  handoffs: [],
};

// ── Tests ─────────────────────────────────────────────────────────────────

describe("runMissionControl — aggregation", () => {
  it("counts missions correctly by state", () => {
    const report = runMissionControl([m1, m2, m3, m4]);
    expect(report.resumen.total).toBe(4);
    expect(report.resumen.aprobados).toBe(1);
    expect(report.resumen.ejecutando).toBe(1);
    expect(report.resumen.en_cola).toBe(1);
    expect(report.resumen.validando).toBe(1);
    expect(report.resumen.presentados).toBe(0);
  });

  it("calculates feature completeness correctly", () => {
    const report = runMissionControl([m1, m2, m3, m4]);
    // m1: 2/2 ok, m2: 1/3 ok, m3: 0/0 (0), m4: 1/2 ok
    // Total: (2+1+0+1) / (2+3+0+2) = 4/7 ≈ 57%
    expect(report.resumen.tasa_completitud).toBe(57);
  });

  it("sums budget across missions", () => {
    const report = runMissionControl([m1, m2, m3]);
    // 320000 + 145000 + 50000 = 515000
    expect(report.resumen.presupuesto_total_usado).toBe(515000);
  });

  it("builds per-mission summaries", () => {
    const report = runMissionControl([m1, m2, m3]);
    expect(report.misiones).toHaveLength(3);

    const m1summary = report.misiones.find((m) => m.mission_id === "m1-aprobada")!;
    expect(m1summary.completitud).toBe(100); // 2/2
    expect(m1summary.assertions_pendientes).toHaveLength(0);
    expect(m1summary.presupuesto_usado).toBe(320000);
    expect(m1summary.ultimo_handoff_status).toBe("ok");

    const m2summary = report.misiones.find((m) => m.mission_id === "m2-ejecutando")!;
    expect(m2summary.completitud).toBe(33); // 1/3 ≈ 33%
    expect(m2summary.assertions_pendientes).toEqual(["CP-03", "UX-01"]);
    expect(m2summary.presupuesto_usado).toBe(145000);
  });
});

describe("runMissionControl — review queue", () => {
  it("identifies missions with failed validations", () => {
    const report = runMissionControl([m1, m2, m3, m4]);
    expect(report.cola_revision).toHaveLength(2); // m2 (follow_up) + m4 (failed validation + follow_up)
    const ids = report.cola_revision.map((m) => m.mission_id);
    expect(ids).toContain("m2-ejecutando");
    expect(ids).toContain("m4-fallo-scrutiny");
  });
});

describe("runMissionControl — edge cases", () => {
  it("handles empty input gracefully", () => {
    const report = runMissionControl([]);
    expect(report.resumen.total).toBe(0);
    expect(report.resumen.aprobados).toBe(0);
    expect(report.resumen.tasa_completitud).toBe(0);
    expect(report.resumen.presupuesto_total_usado).toBe(0);
    expect(report.misiones).toHaveLength(0);
    expect(report.cola_revision).toHaveLength(0);
  });

  it("handles missions with zero features", () => {
    const report = runMissionControl([m3]);
    const m3summary = report.misiones[0];
    expect(m3summary.completitud).toBe(0);
    expect(m3summary.assertions_pendientes).toHaveLength(0);
  });
});

describe("formatReport", () => {
  it("produces a formatted text report without errors", () => {
    const report = runMissionControl([m1, m2, m3, m4]);
    const text = formatReport(report);

    expect(text).toContain("MISSION CONTROL");
    expect(text).toContain("Resumen");
    expect(text).toContain("Total misiones:    4");
    expect(text).toContain("Aprobados");
    expect(text).toContain("En cola");
    expect(text).toContain("Ejecutando");
    expect(text).toContain("Validando");
    expect(text).toContain("Completitud global:");
    expect(text).toContain("Presupuesto usado:");
    expect(text).toContain("m1-aprobada");
    expect(text).toContain("m2-ejecutando");
    expect(text).toContain("Cola de revisión");
    expect(text).toContain("UX-01");
    expect(text).toContain("UX-02");
  });

  it("handles empty report gracefully", () => {
    const report = runMissionControl([]);
    const text = formatReport(report);
    expect(text).toContain("MISSION CONTROL");
    expect(text).toContain("Total misiones:    0");
    expect(text).not.toContain("Cola de revisión"); // no review queue items
  });
});

describe("integration — full pipeline with fixtures", () => {
  it("processes all 3 fixture missions without errors", () => {
    const states = [m1, m2, m3];
    const report = runMissionControl(states);
    const text = formatReport(report);

    expect(report.resumen.total).toBe(3);
    expect(report.misiones).toHaveLength(3);
    expect(text).toContain("m1-aprobada");
    expect(text).toContain("m2-ejecutando");
    expect(text).toContain("m3-en-cola");

    // m2 has follow_up_features → in review queue
    expect(report.cola_revision).toHaveLength(1);
    expect(report.cola_revision[0].mission_id).toBe("m2-ejecutando");
  });
});
