import { describe, it, expect, vi } from "vitest";
import type { MissionState } from "@lpb/contracts";

// ── Fixtures ──────────────────────────────────────────────────────────────

const approvedMission: MissionState = {
  mission_id: "test-aprobada",
  estado: "aprobado",
  milestone_actual: 3,
  presupuesto: { tokens_max: 500000, tokens_usados: 320000, usd_max: 10 },
  features: [
    { id: "F-001", estado: "ok", assertions: ["AC-01"] },
    { id: "F-002", estado: "ok", assertions: ["CP-01"] },
  ],
  validaciones: [
    { tipo: "scrutiny", resultado: "pass" },
    { tipo: "user_testing", resultado: "pass" },
  ],
  follow_up_features: [],
  handoffs: [],
};

const ejecutandoMission: MissionState = {
  mission_id: "test-ejecutando",
  estado: "ejecutando",
  milestone_actual: 1,
  presupuesto: { tokens_max: 300000, tokens_usados: 100000, usd_max: 6 },
  features: [{ id: "F-003", estado: "en_progreso", assertions: [] }],
  validaciones: [],
  follow_up_features: [],
  handoffs: [],
};

const enColaMission: MissionState = {
  mission_id: "test-en-cola",
  estado: "en_cola",
  milestone_actual: 0,
  presupuesto: { tokens_max: 200000, tokens_usados: 0, usd_max: 4 },
  features: [],
  validaciones: [],
  follow_up_features: [],
  handoffs: [],
};

const validandoMission: MissionState = {
  mission_id: "test-validando",
  estado: "validando",
  milestone_actual: 2,
  presupuesto: { tokens_max: 400000, tokens_usados: 200000, usd_max: 8 },
  features: [{ id: "F-004", estado: "ok", assertions: ["UX-01"] }],
  validaciones: [{ tipo: "scrutiny", result: "pending" } as any],
  follow_up_features: [],
  handoffs: [],
};

const presentadoMission: MissionState = {
  mission_id: "test-presentado",
  estado: "presentado",
  milestone_actual: 4,
  presupuesto: { tokens_max: 500000, tokens_usados: 400000, usd_max: 10 },
  features: [{ id: "F-005", estado: "ok", assertions: [] }],
  validaciones: [],
  follow_up_features: [],
  handoffs: [],
};

const planificandoMission: MissionState = {
  mission_id: "test-planificando",
  estado: "planificando",
  milestone_actual: 0,
  presupuesto: { tokens_max: 100000, tokens_usados: 0, usd_max: 2 },
  features: [],
  validaciones: [],
  follow_up_features: [],
  handoffs: [],
};

// ── Tests ─────────────────────────────────────────────────────────────────

describe("publishLanding — gating", () => {
  it("approved mission → published=true", async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(approvedMission, "<html><body><h1>Hello</h1></body></html>");
    expect(result.published).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.mission_id).toBe("test-aprobada");
  });

  it('"ejecutando" mission → published=false with reason', async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(ejecutandoMission, "<html></html>");
    expect(result.published).toBe(false);
    expect(result.reason).toBe("Mission not approved");
  });

  it('"en_cola" mission → published=false with reason', async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(enColaMission, "<html></html>");
    expect(result.published).toBe(false);
    expect(result.reason).toBe("Mission not approved");
  });

  it('"validando" mission → published=false with reason', async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(validandoMission, "<html></html>");
    expect(result.published).toBe(false);
    expect(result.reason).toBe("Mission not approved");
  });

  it('"presentado" mission → published=false (already presented)', async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(presentadoMission, "<html></html>");
    expect(result.published).toBe(false);
    expect(result.reason).toBe("Mission not approved");
  });

  it('"planificando" mission → published=false', async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(planificandoMission, "<html></html>");
    expect(result.published).toBe(false);
    expect(result.reason).toBe("Mission not approved");
  });
});

describe("publishLanding — result structure", () => {
  // Mock playwright as unavailable for tests that check graceful degradation
  vi.mock("playwright", () => {
    throw new Error("Playwright not installed");
  });

  it("approved mission returns valid result structure", async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(approvedMission, "<html><body><h1>Hello</h1></body></html>");
    expect(result).toHaveProperty("mission_id");
    expect(result).toHaveProperty("published");
    expect(result).toHaveProperty("url");
    expect(result.url).toContain("landing.example.com");
    // Playwright mocked as unavailable — these should be undefined
    expect(result.screenshotPath).toBeUndefined();
    expect(result.pdfPath).toBeUndefined();
  });

  it("approved mission returns placeholder URL", async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(approvedMission, "<html></html>");
    expect(result.url).toBe("https://landing.example.com/test-aprobada");
  });
});

describe("publishLanding — graceful degradation", () => {
  vi.mock("playwright", () => {
    throw new Error("Playwright not installed");
  });

  it("does not crash when Playwright is unavailable", async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(approvedMission, "<html><body>Hello</body></html>");
    expect(result.published).toBe(true);
    expect(result.url).toBeDefined();
    // Screenshot/PDF paths are undefined when Playwright is absent
    expect(result.screenshotPath).toBeUndefined();
    expect(result.pdfPath).toBeUndefined();
    expect(result.smokeTest).toBeUndefined();
  });
});

describe("publishLanding — identity", () => {
  it("mission_id in result matches input", async () => {
    const { publishLanding } = await import("../src/publish.js");
    const result = await publishLanding(approvedMission, "<html></html>");
    expect(result.mission_id).toBe(approvedMission.mission_id);
  });
});
