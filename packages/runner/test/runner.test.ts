import { describe, it, expect } from "vitest";

describe("runner dependencies", () => {
  it("can import all packages", async () => {
    const { generateCopy } = await import("@lpb/worker-copy");
    const { generateTokens } = await import("@lpb/worker-brand");
    const { assembleLanding } = await import("@lpb/worker-assembly");
    const { runScrutiny } = await import("@lpb/validation");
    const { publishLanding, runMissionControl } = await import(
      "@lpb/presentation"
    );

    expect(generateCopy).toBeDefined();
    expect(generateTokens).toBeDefined();
    expect(assembleLanding).toBeDefined();
    expect(runScrutiny).toBeDefined();
    expect(publishLanding).toBeDefined();
    expect(runMissionControl).toBeDefined();
  });
});
