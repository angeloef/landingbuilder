/**
 * contrast.test.ts — Tests for the pure TS WCAG AA contrast calculator.
 */

import { describe, it, expect } from "vitest";
import {
  relativeLuminance,
  hexToRgb,
  contrastRatio,
  contrastRatioFromHex,
  passesAANormal,
  passesAALarge,
  checkContrastAA,
} from "../src/contrast.js";

describe("hexToRgb", () => {
  it("parses 6-digit hex", () => {
    expect(hexToRgb("#ffffff")).toEqual({ r: 1, g: 1, b: 1 });
    expect(hexToRgb("#000000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgb("#ff0000")).toEqual({ r: 1, g: 0, b: 0 });
  });

  it("parses 3-digit hex", () => {
    expect(hexToRgb("#fff")).toEqual({ r: 1, g: 1, b: 1 });
    expect(hexToRgb("#000")).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgb("#f00")).toEqual({ r: 1, g: 0, b: 0 });
  });

  it("returns null for invalid hex", () => {
    expect(hexToRgb("")).toBeNull();
    expect(hexToRgb("#gggggg")).toBeNull();
    expect(hexToRgb("not-a-color")).toBeNull();
    expect(hexToRgb("xyz")).toBeNull();
  });
});

describe("relativeLuminance", () => {
  it("white is 1.0", () => {
    // Linearized: each channel = 1.0
    expect(relativeLuminance(1, 1, 1)).toBeCloseTo(1.0, 4);
  });

  it("black is 0.0", () => {
    expect(relativeLuminance(0, 0, 0)).toBeCloseTo(0.0, 4);
  });
});

describe("contrastRatio", () => {
  it("white on black is 21:1", () => {
    const ratio = contrastRatio(1.0, 0.0);
    expect(ratio).toBeCloseTo(21.0, 4);
  });

  it("white on white is 1:1", () => {
    const ratio = contrastRatio(1.0, 1.0);
    expect(ratio).toBeCloseTo(1.0, 4);
  });

  it("black on black is 1:1", () => {
    const ratio = contrastRatio(0.0, 0.0);
    expect(ratio).toBeCloseTo(1.0, 4);
  });
});

describe("contrastRatioFromHex", () => {
  it("white (#ffffff) on black (#000000) is 21:1", () => {
    const ratio = contrastRatioFromHex("#ffffff", "#000000");
    expect(ratio).toBeCloseTo(21.0, 4);
  });

  it("same colors is 1:1", () => {
    const ratio = contrastRatioFromHex("#ffffff", "#ffffff");
    expect(ratio).toBeCloseTo(1.0, 4);
  });

  it("returns null for invalid hex", () => {
    expect(contrastRatioFromHex("#fff", "not-a-color")).toBeNull();
  });
});

describe("WCAG AA passes", () => {
  it("21:1 passes AA normal text", () => {
    expect(passesAANormal(21)).toBe(true);
  });

  it("4.5:1 passes AA normal text (boundary)", () => {
    expect(passesAANormal(4.5)).toBe(true);
  });

  it("4.49:1 fails AA normal text", () => {
    expect(passesAANormal(4.49)).toBe(false);
  });

  it("3:1 passes AA large text (boundary)", () => {
    expect(passesAALarge(3.0)).toBe(true);
  });

  it("2.99:1 fails AA large text", () => {
    expect(passesAALarge(2.99)).toBe(false);
  });
});

describe("checkContrastAA", () => {
  it("white on black passes everything", () => {
    const result = checkContrastAA("#ffffff", "#000000");
    expect(result).not.toBeNull();
    expect(result!.ratio).toBeCloseTo(21.0, 4);
    expect(result!.passes).toBe(true);
    expect(result!.largePasses).toBe(true);
  });

  it("returns null for invalid colors", () => {
    expect(checkContrastAA("#fff", "not-a-color")).toBeNull();
  });

  it("returns null for invalid hex characters", () => {
    expect(checkContrastAA("#xyz", "#fff")).toBeNull();
    expect(checkContrastAA("#gggggg", "#fff")).toBeNull();
  });

  it("light gray on white fails AA", () => {
    // Light gray #cccccc on white #ffffff
    const result = checkContrastAA("#cccccc", "#ffffff");
    expect(result).not.toBeNull();
    // Expected ratio ~1.64:1 — well below 4.5:1
    expect(result!.ratio).toBeLessThan(4.5);
    expect(result!.passes).toBe(false);
    expect(result!.largePasses).toBe(false);
  });
});
