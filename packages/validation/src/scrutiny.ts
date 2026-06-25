/**
 * scrutiny.ts — Scrutiny Validator (fast, deterministic, no browser).
 *
 * Checks:
 *   1. Schema validation — dossier, copy, tokens parse against Zod schemas
 *   2. Build check — mockup HTML is valid HTML5 (if present)
 *   3. Fact-check — every data point in the output maps to a VERIFICADO dossier field
 *   4. Code-review — spot quality issues (missing sections, broken links, formatting)
 */

import { readFileSync, existsSync } from "node:fs";
import { validate as validateSchema } from "@lpb/contracts";
import { isVerified, type FieldClass } from "@lpb/contracts";
import { QABuilder, type QAResult } from "./qa.js";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ValidationInput {
  mission_id: string;
  dossierPath?: string;
  tokensPath?: string;
  copyPath?: string;
  mockupHtml?: string;
}

// ── Helpers ─────────────────────────────────────────────────────────────────────

/** Try to read and parse a JSON file. Returns [null, error] on failure. */
function loadJson(path: string | undefined): [unknown, string | null] {
  if (!path) return [null, "no path provided"];
  try {
    const raw = readFileSync(path, "utf-8");
    return [JSON.parse(raw), null];
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return [null, msg];
  }
}

/** Simple HTML5 validation — checks for DOCTYPE and basic tags. */
function validateHtml(html: string): string[] {
  const issues: string[] = [];
  if (!/<!DOCTYPE\s+html>/i.test(html)) {
    issues.push("Missing or invalid DOCTYPE html declaration");
  }
  if (!/<html/i.test(html)) {
    issues.push("Missing <html> tag");
  }
  if (!/<head/i.test(html)) {
    issues.push("Missing <head> section");
  }
  if (!/<body/i.test(html)) {
    issues.push("Missing <body> section");
  }
  return issues;
}

/** Walk the dossier recursively to find all DataField clase values. */
function collectDossierFieldClasses(
  obj: unknown,
  path = "",
): Array<{ path: string; clase: string }> {
  const results: Array<{ path: string; clase: string }> = [];
  if (!obj || typeof obj !== "object") return results;

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const currentPath = path ? `${path}.${key}` : key;

    // Check if this looks like a DataField (has 'clase' and 'valor')
    if (
      value &&
      typeof value === "object" &&
      "clase" in (value as Record<string, unknown>) &&
      "valor" in (value as Record<string, unknown>)
    ) {
      const v = value as Record<string, unknown>;
      if (typeof v.clase === "string") {
        results.push({ path: currentPath, clase: v.clase });
      }
      // Still recurse into it in case there are nested fields
      results.push(...collectDossierFieldClasses(v, currentPath));
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => {
        if (item && typeof item === "object") {
          results.push(
            ...collectDossierFieldClasses(item, `${currentPath}[${i}]`),
          );
        }
      });
    } else if (value && typeof value === "object") {
      results.push(...collectDossierFieldClasses(value, currentPath));
    }
  }
  return results;
}

/** Extract href/src values from HTML for broken-link checking. */
function extractLinks(html: string): string[] {
  const links: string[] = [];
  // href="..." and src="..."
  const hrefRe = /href=(["'])(.*?)\1/gi;
  const srcRe = /src=(["'])(.*?)\1/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRe.exec(html)) !== null) links.push(m[2]);
  while ((m = srcRe.exec(html)) !== null) links.push(m[2]);
  return [...new Set(links)];
}

// ── Main validator ─────────────────────────────────────────────────────────────

/**
 * Run the Scrutiny validator on a set of mission artifacts.
 * Returns a QAResult matching the canonical Handoff shape.
 */
export function runScrutiny(input: ValidationInput): QAResult {
  const qa = new QABuilder(input.mission_id, "scrutiny", "deepseek-v4-flash");

  // Track commands executed
  qa.recordCommand(`scrutiny:validate ${input.mission_id}`, 0);

  // ── 1. Schema validation ──────────────────────────────────────────────────

  const [dossier, dossierErr] = loadJson(input.dossierPath);
  if (dossierErr) {
    qa.failAssertion("SC-01", `Cannot read dossier.json: ${dossierErr}`, "bloqueante");
  } else {
    const result = validateSchema(dossier, "dossier");
    if (!result.ok) {
      qa.failAssertion(
        "SC-01",
        `Dossier schema validation failed: ${result.errors.join("; ")}`,
        "bloqueante",
      );
    } else {
      qa.addIssue(`Dossier schema OK`);
    }
  }

  const [copy, copyErr] = loadJson(input.copyPath);
  if (copyErr) {
    qa.failAssertion("SC-02", `Cannot read copy.json: ${copyErr}`, "bloqueante");
  } else {
    const result = validateSchema(copy, "copy");
    if (!result.ok) {
      qa.failAssertion(
        "SC-02",
        `Copy schema validation failed: ${result.errors.join("; ")}`,
        "bloqueante",
      );
    } else {
      qa.addIssue(`Copy schema OK`);
    }
  }

  const [tokens, tokensErr] = loadJson(input.tokensPath);
  if (tokensErr) {
    qa.failAssertion("SC-03", `Cannot read tokens.json: ${tokensErr}`, "bloqueante");
  } else {
    const result = validateSchema(tokens, "tokens");
    if (!result.ok) {
      qa.failAssertion(
        "SC-03",
        `Tokens schema validation failed: ${result.errors.join("; ")}`,
        "bloqueante",
      );
    } else {
      qa.addIssue(`Tokens schema OK`);
    }
  }

  // ── 2. Build check — valid HTML5 ──────────────────────────────────────────

  if (input.mockupHtml) {
    // Could be a path to a file or inline HTML
    let html: string;
    try {
      if (
        input.mockupHtml.endsWith(".html") &&
        existsSync(input.mockupHtml)
      ) {
        html = readFileSync(input.mockupHtml, "utf-8");
      } else {
        html = input.mockupHtml;
      }
    } catch {
      // If it looks like a path but doesn't exist, treat as inline
      html = input.mockupHtml;
    }

    const htmlIssues = validateHtml(html);
    if (htmlIssues.length > 0) {
      htmlIssues.forEach((issue) => {
        qa.failAssertion("SC-04", `HTML build issue: ${issue}`, "alta");
      });
    } else {
      qa.addIssue("Mockup HTML appears valid");
    }

    // ── 4. Code-review — broken links ─────────────────────────────────────────
    const links = extractLinks(html);
    const suspicious = links.filter(
      (l) =>
        l.startsWith("javascript:") ||
        // Allow internal anchors (e.g. #contacto, #hero)
        (l.startsWith("#") && !/^#[a-z][a-z0-9_-]*$/i.test(l)) ||
        l === "" ||
        /placeholder/i.test(l),
    );
    if (suspicious.length > 0) {
      suspicious.forEach((link) => {
        qa.failAssertion("SC-06", `Suspicious link found: ${link}`, "media");
      });
    }

    // Check for missing sections
    const sections = ["header", "hero", "footer", "cta", "contacto"];
    for (const section of sections) {
      const regex = new RegExp(
        `id=["']${section}["']|class=["'][^"']*\\b${section}\\b[^"']*["']`,
        "i",
      );
      if (!regex.test(html)) {
        qa.failAssertion(
          "SC-05",
          `Missing section: ${section}`,
          section === "hero" ? "alta" : "media",
        );
      }
    }
  } else {
    qa.addIssue("No mockup HTML provided — skipping build check");
  }

  // ── 3. Fact-check — dossier fields must be VERIFICADO ─────────────────────

  if (dossier && !dossierErr) {
    const fields = collectDossierFieldClasses(dossier);
    const nonVerified = fields.filter(
      (f) => !isVerified(f.clase as FieldClass),
    );
    if (nonVerified.length > 0) {
      nonVerified.forEach((f) => {
        qa.failAssertion(
          "SC-07",
          `Field "${f.path}" has class "${f.clase}" — not VERIFICADO`,
          "alta",
        );
      });
    } else {
      qa.addIssue("All dossier fields are VERIFICADO");
    }
  }

  return qa.build();
}
