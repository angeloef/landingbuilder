/**
 * scrutiny.test.ts — Tests for the Scrutiny validator.
 *
 * Since scrutiny reads files from disk, we write temp fixtures for each test.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runScrutiny } from "../src/scrutiny.js";

interface TestContext {
  tmpdir: string;
  dossierPath: string;
  copyPath: string;
  tokensPath: string;
  htmlPath: string;
}

function makeContext(): TestContext {
  const dir = mkdtempSync(join(tmpdir(), "scrutiny-test-"));
  return {
    tmpdir: dir,
    dossierPath: join(dir, "dossier.json"),
    copyPath: join(dir, "copy.json"),
    tokensPath: join(dir, "tokens.json"),
    htmlPath: join(dir, "index.html"),
  };
}

function cleanup(ctx: TestContext) {
  rmSync(ctx.tmpdir, { recursive: true, force: true });
}

function validDossier(overrides = {}) {
  return {
    mission_id: "test-001",
    entidad: {
      nombre: { valor: "Bufete Legal", clase: "VERIFICADO-OBLIG", source: "web", confidence: 0.95, fecha: "2025-01-01" },
      tipo: { valor: "abogado", clase: "VERIFICADO-OPC", source: "web", confidence: 0.9, fecha: "2025-01-01" },
    },
    ubicacion: {
      ciudad: { valor: "Madrid", clase: "VERIFICADO-OBLIG", source: "web", confidence: 0.99, fecha: "2025-01-01" },
      zona: { valor: "Centro", clase: "VERIFICADO-OPC", source: "web", confidence: 0.8, fecha: "2025-01-01" },
    },
    contacto: {
      telefono: { valor: "+34910000000", clase: "VERIFICADO-OBLIG", source: "web", confidence: 0.95, fecha: "2025-01-01" },
    },
    ...overrides,
  };
}

function validCopy() {
  return {
    mission_id: "test-001",
    hero: {
      titulo: "Abogados expertos",
      subtitulo: "30 años de experiencia",
      cta_texto: "Llama ahora",
    },
    contacto: {
      titulo: "Contacto",
      telefono: "+34910000000",
    },
    meta: {
      title: "Bufete Legal Madrid",
      description: "Los mejores abogados en Madrid",
    },
  };
}

function validTokens() {
  return {
    mission_id: "test-001",
    color: {
      primary: "#1a237e",
      secondary: "#ff6f00",
      surface: "#ffffff",
      text: "#212121",
    },
    typography: {
      headingFont: "Roboto",
      bodyFont: "Open Sans",
    },
    logo: {
      tipo: "monograma",
      valor: "BL",
    },
  };
}

function validHtml() {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><title>Test</title></head>
<body>
<header id="header"><h1>Hero</h1></header>
<section id="hero"><h2>Welcome</h2></section>
<footer id="footer"><p>Footer</p></footer>
<section id="cta"><a href="tel:+34910000000">Call</a></section>
<section id="contacto"><p>Contact</p></section>
</body>
</html>`;
}

describe("runScrutiny — valid artifacts", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = makeContext();
    writeFileSync(ctx.dossierPath, JSON.stringify(validDossier()), "utf-8");
    writeFileSync(ctx.copyPath, JSON.stringify(validCopy()), "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");
    writeFileSync(ctx.htmlPath, validHtml(), "utf-8");
  });

  afterEach(() => cleanup(ctx));

  it("passes with all valid artifacts", () => {
    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
      mockupHtml: ctx.htmlPath,
    });

    expect(result.mission_id).toBe("test-001");
    expect(result.validator).toBe("scrutiny");
    expect(result.status).toBe("pass");
    expect(result.assertions_falladas).toHaveLength(0);
  });
});

describe("runScrutiny — invalid artifacts", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = makeContext();
  });

  afterEach(() => cleanup(ctx));

  it("fails with missing dossier", () => {
    writeFileSync(ctx.copyPath, JSON.stringify(validCopy()), "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath, // doesn't exist
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-01")).toBe(true);
  });

  it("fails with malformed copy JSON", () => {
    writeFileSync(ctx.dossierPath, JSON.stringify(validDossier()), "utf-8");
    writeFileSync(ctx.copyPath, "not valid json", "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-02")).toBe(true);
  });

  it("fails when copy has missing required fields", () => {
    const badCopy = { mission_id: "test-001" }; // missing hero, contacto
    writeFileSync(ctx.dossierPath, JSON.stringify(validDossier()), "utf-8");
    writeFileSync(ctx.copyPath, JSON.stringify(badCopy), "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
    });

    expect(result.status).toBe("fail");
    // Schema validation should catch missing hero
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-02")).toBe(true);
  });
});

describe("runScrutiny — fact checking", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = makeContext();
    writeFileSync(ctx.copyPath, JSON.stringify(validCopy()), "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");
  });

  afterEach(() => cleanup(ctx));

  it("fails when dossier has non-VERIFICADO fields", () => {
    const badDossier = validDossier({
      entidad: {
        nombre: { valor: "Bufete", clase: "INFERIDO", source: "ai", confidence: 0.5, fecha: "2025-01-01" },
      },
    });
    writeFileSync(ctx.dossierPath, JSON.stringify(badDossier), "utf-8");

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-07")).toBe(true);
  });
});

describe("runScrutiny — HTML checks", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = makeContext();
    writeFileSync(ctx.dossierPath, JSON.stringify(validDossier()), "utf-8");
    writeFileSync(ctx.copyPath, JSON.stringify(validCopy()), "utf-8");
    writeFileSync(ctx.tokensPath, JSON.stringify(validTokens()), "utf-8");
  });

  afterEach(() => cleanup(ctx));

  it("catches missing DOCTYPE in HTML", () => {
    writeFileSync(ctx.htmlPath, "<html><body><p>no doctype</p></body></html>", "utf-8");

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
      mockupHtml: ctx.htmlPath,
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-04")).toBe(true);
  });

  it("catches suspicious links in HTML", () => {
    writeFileSync(
      ctx.htmlPath,
      `<!DOCTYPE html>
<html><head></head><body>
<a href="javascript:void(0)">bad</a>
<a href="#">anchor</a>
<section id="hero"><p>hero</p></section>
</body></html>`,
      "utf-8",
    );

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
      mockupHtml: ctx.htmlPath,
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-06")).toBe(true);
  });

  it("catches missing sections", () => {
    writeFileSync(
      ctx.htmlPath,
      `<!DOCTYPE html>
<html><head></head><body><p>minimal</p></body></html>`,
      "utf-8",
    );

    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: ctx.dossierPath,
      copyPath: ctx.copyPath,
      tokensPath: ctx.tokensPath,
      mockupHtml: ctx.htmlPath,
    });

    expect(result.status).toBe("fail");
    // Should fail on missing hero (alta) and other sections
    expect(result.assertions_falladas.some((a) => a.assertion_id === "SC-05")).toBe(true);
  });
});

describe("runScrutiny — graceful with missing files", () => {
  it("reports partial results when only dossier is available", () => {
    const result = runScrutiny({
      mission_id: "test-001",
      dossierPath: "/nonexistent/dossier.json",
    });

    expect(result.status).toBe("fail");
    expect(result.assertions_falladas.length).toBeGreaterThan(0);
    expect(result.issues.length).toBeGreaterThanOrEqual(0);
  });
});
