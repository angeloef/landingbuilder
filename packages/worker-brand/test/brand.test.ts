import { describe, it, expect, vi } from "vitest";
import { generateTokens } from "../src/index.js";
import { Tokens } from "@lpb/contracts";
import { makeMonogram, LEGAL_PALETTE, fallbackTokens } from "../src/fallback.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Dossier } from "@lpb/contracts";

// ── Fixture loader ───────────────────────────────────────────────────────────

const fixturesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "contracts",
  "fixtures",
);

function loadFixture(name: string): Dossier {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8")) as Dossier;
}

const flosi = () => loadFixture("dossier.flosi.json");
const drossler = () => loadFixture("dossier.drossler.json");
const koziarski = () => loadFixture("dossier.koziarski.json");

// ── Monogram helper tests ────────────────────────────────────────────────────

describe("makeMonogram", () => {
  it("extracts initials from multi-word name with & symbol", () => {
    const svg = makeMonogram("Flosi & Asociados", "#1a365d");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    // "Flosi & Asociados": sig words = ["Flosi", "Asociados"] → "FA"
    expect(svg).toContain("FA");
  });

  it("extracts initials from single-word name", () => {
    const svg = makeMonogram("Koziarski", "#1a365d");
    expect(svg).toContain("<svg");
    // Single word → first 2 chars: "KO"
    expect(svg).toContain("KO");
  });

  it("handles accented characters", () => {
    const svg = makeMonogram("Drössler & Bárbaro", "#1a365d");
    expect(svg).toContain("<svg");
    // "Drössler" → "D", "Bárbaro" → "B" → "DB"
    expect(svg).toContain("DB");
  });

  it("escapes XML special chars in monogram text", () => {
    const svg = makeMonogram("<test> & \"foo\"", "#1a365d");
    // Should not contain raw <, >, &
    expect(svg).not.toContain("<test>");
    expect(svg).not.toContain("&");
    // Two significant words "test" and "foo" → initials "TF"
    expect(svg).toContain("TF");
  });
});

// ── generateTokens tests ─────────────────────────────────────────────────────

describe("generateTokens", () => {
  it("prospect with web_propia → calls extraction (stub returns fallback, doesn't crash)", async () => {
    const f = flosi();
    const tokens = await generateTokens(f);
    const parsed = Tokens.parse(tokens);
    expect(parsed.mission_id).toBe("flosi_obera");
    // Stub returns fallback palette for now
    expect(parsed.color.primary).toBe(LEGAL_PALETTE.primary);
    expect(parsed.color.surface).toBe(LEGAL_PALETTE.surface);
  });

  it("prospect without web (sin_web) → receives legal default palette + monogram", async () => {
    const d = drossler();
    const tokens = await generateTokens(d);
    const parsed = Tokens.parse(tokens);

    expect(parsed.mission_id).toBe("drossler_obera");
    // BR-01: logo.tipo === "monograma"
    expect(parsed.logo.tipo).toBe("monograma");
    expect(parsed.logo.valor).toContain("<svg");
    expect(parsed.logo.valor).toContain("</svg>");

    // Default palette values
    expect(parsed.color.primary).toBe("#1a365d");
    expect(parsed.color.secondary).toBe("#2b6cb0");
    expect(parsed.color.surface).toBe("#ffffff");
    expect(parsed.color.text).toBe("#1a202c");

    // Typography defaults
    expect(parsed.typography.headingFont).toBe("Playfair Display");
    expect(parsed.typography.bodyFont).toBe("Inter");
  });

  it("monogram SVG contains correct initials from dossier.entidad.nombre.valor", async () => {
    // Flosi & Asociados → initials "FA"
    const f = flosi();
    const tokens = await generateTokens(f);
    expect(tokens.logo.valor).toContain("FA");

    // Drössler & Bárbaro → initials "DB"
    const d = drossler();
    const tokens2 = await generateTokens(d);
    expect(tokens2.logo.valor).toContain("DB");

    // Koziarski (single word) → initials "KO" (first 2 chars)
    const k = koziarski();
    const tokens3 = await generateTokens(k);
    expect(tokens3.logo.valor).toContain("KO");
  });

  it("output validates against Tokens.parse() (Zod)", async () => {
    const f = flosi();
    const d = drossler();
    const tokens1 = await generateTokens(f);
    const tokens2 = await generateTokens(d);

    // These will throw if invalid; we also check they parse
    expect(() => Tokens.parse(tokens1)).not.toThrow();
    expect(() => Tokens.parse(tokens2)).not.toThrow();
  });

  it("BR-01 compliance: logo.tipo is monograma when fallback used (never real)", async () => {
    const d = drossler();
    const tokens = await generateTokens(d);
    expect(tokens.logo.tipo).toBe("monograma");

    const k = koziarski();
    const tokens2 = await generateTokens(k);
    expect(tokens2.logo.tipo).toBe("monograma");

    // Also for flosi (web_propia) — stub returns fallback
    const f = flosi();
    const tokens3 = await generateTokens(f);
    expect(tokens3.logo.tipo).toBe("monograma");
  });

  it("color hex values are valid hex colors", async () => {
    const hexRegex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

    const f = flosi();
    const d = drossler();
    const t1 = await generateTokens(f);
    const t2 = await generateTokens(d);

    for (const tokens of [t1, t2]) {
      expect(tokens.color.primary).toMatch(hexRegex);
      expect(tokens.color.surface).toMatch(hexRegex);
      expect(tokens.color.text).toMatch(hexRegex);
      // optional fields may be present in fallback
      if (tokens.color.secondary) expect(tokens.color.secondary).toMatch(hexRegex);
      if (tokens.color.accent) expect(tokens.color.accent).toMatch(hexRegex);
    }
  });

  it("typography fonts are valid strings", async () => {
    const f = flosi();
    const d = drossler();
    const t1 = await generateTokens(f);
    const t2 = await generateTokens(d);

    for (const tokens of [t1, t2]) {
      expect(typeof tokens.typography.headingFont).toBe("string");
      expect(tokens.typography.headingFont.length).toBeGreaterThan(0);
      expect(typeof tokens.typography.bodyFont).toBe("string");
      expect(tokens.typography.bodyFont.length).toBeGreaterThan(0);
    }
  });
});
