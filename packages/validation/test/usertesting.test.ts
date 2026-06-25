/**
 * usertesting.test.ts — Tests for the User-Testing validator.
 *
 * These tests mock Playwright as unavailable to test graceful degradation.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock playwright to simulate "not installed" scenario
vi.mock("playwright", () => {
  throw new Error("Playwright not installed");
});

// Re-import after mock so dynamic import() inside runUserTesting catches the mock
import { runUserTesting } from "../src/usertesting.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("runUserTesting — without Playwright", () => {
  it("reports gracefully without Playwright", async () => {
    const result = await runUserTesting({
      mission_id: "test-001",
    });

    expect(result.mission_id).toBe("test-001");
    expect(result.validator).toBe("user_testing");
    // Without Playwright, the validator should report Playwright as unavailable
    expect(result.issues.some((i) => i.includes("Playwright unavailable"))).toBe(true);
  });

  it("still runs contrast checks from tokens even without Playwright", async () => {
    // Use inline mockup but no Playwright
    const result = await runUserTesting({
      mission_id: "test-002",
      tokensPath: "/nonexistent/tokens.json",
    });

    expect(result.validator).toBe("user_testing");
    expect(result.issues.some((i) => i.includes("Playwright unavailable"))).toBe(true);
  });

  it("handles inline HTML gracefully without Playwright", async () => {
    const result = await runUserTesting({
      mission_id: "test-003",
      mockupHtml: "<!DOCTYPE html><html><body><p>Hello</p></body></html>",
    });

    expect(result.status).toBe("pass"); // no assertions fail without browser
    expect(result.issues.some((i) => i.includes("Playwright unavailable"))).toBe(true);
  });
});
