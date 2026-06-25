/**
 * usertesting.ts — User-Testing Validator (Playwright-based, UI/UX checks).
 *
 * Checks:
 *   1. Render — page loads without console errors
 *   2. CTA — WhatsApp/tel buttons resolve to real numbers
 *   3. Responsive — renders at mobile (375px) and desktop (1280px)
 *   4. Contrast — basic WCAG AA contrast ratio calculation
 *   5. Screenshot capture (if possible)
 *
 * If Playwright is not installed or fails, reports gracefully (no crash).
 */

import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

import { QABuilder, type QAResult } from "./qa.js";
import { checkContrastAA } from "./contrast.js";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ValidationInput {
  mission_id: string;
  dossierPath?: string;
  tokensPath?: string;
  copyPath?: string;
  mockupHtml?: string;
}

interface TokenColors {
  text: string;
  surface: string;
  primary: string;
  secondary?: string;
  accent?: string;
}

// ── Helpers ─────────────────────────────────────────────────────────────────────

/** Try to load tokens from path for color checking. */
function tryLoadTokens(tokensPath?: string): TokenColors | null {
  if (!tokensPath) return null;
  try {
    const raw = readFileSync(tokensPath, "utf-8");
    const tokens = JSON.parse(raw);
    if (tokens?.color) {
      return tokens.color;
    }
    return null;
  } catch {
    return null;
  }
}

// ── Main validator ──────────────────────────────────────────────────────────────

/**
 * Run the User-Testing validator with a browser.
 * If Playwright is unavailable or fails, reports a graceful skip.
 */
export async function runUserTesting(input: ValidationInput): Promise<QAResult> {
  const qa = new QABuilder(input.mission_id, "user_testing", "deepseek-v4-flash");

  // Try loading tokens for contrast checks even without Playwright
  const tokenColors = tryLoadTokens(input.tokensPath);

  // ── Try to import Playwright and launch browser ─────────────────────────

  let browser;
  try {
    // Dynamic import so this doesn't crash if Playwright isn't installed
    const { chromium } = await import("playwright");
    browser = await chromium.launch({ headless: true });
  } catch {
    qa.addIssue(
      "Playwright unavailable (not installed or no browser binaries) — visual/UI tests skipped",
    );
    // Still run what we can: contrast check from tokens
    if (tokenColors) {
      runContrastChecks(qa, tokenColors);
    }
    qa.recordCommand("usertesting:playwright-check", 1);
    return qa.build();
  }

  qa.recordCommand("usertesting:launch-browser", 0);

  // ── 1. Render check — load page without console errors ─────────────────

  const page = await browser.newPage();
  const consoleErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  page.on("pageerror", (err: Error) => {
    consoleErrors.push(`Page error: ${err.message}`);
  });

  try {
    // ── Resolve URL ──────────────────────────────────────────────────────

    let url: string;
    if (input.mockupHtml && input.mockupHtml.startsWith("http")) {
      url = input.mockupHtml;
    } else if (input.mockupHtml && !input.mockupHtml.startsWith("<")) {
      // Treat as a file path
      url = `file://${resolve(input.mockupHtml)}`;
    } else if (input.mockupHtml) {
      // Inline HTML — write to temp file and load it
      const tmpDir = mkdtempSync(join(tmpdir(), "usertesting-"));
      const tmpFile = join(tmpDir, "index.html");
      writeFileSync(tmpFile, input.mockupHtml, "utf-8");
      url = `file://${tmpFile}`;
    } else {
      qa.addIssue("No mockup HTML provided — cannot render page");
      qa.recordCommand("usertesting:render-check", 1);
      await browser.close();
      return qa.build();
    }

    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

    if (consoleErrors.length > 0) {
      consoleErrors.forEach((err) => {
        qa.failAssertion("UT-01", `Console error: ${err}`, "alta");
      });
    } else {
      qa.addIssue("Page loaded without console errors");
    }

    // ── 2. CTA check — WhatsApp/tel resolve to real numbers ──────────────

    const ctaElements = await page.$$(
      'a[href*="whatsapp"], a[href*="tel:"], a[href*="wa.me"]',
    );
    if (ctaElements.length === 0) {
      qa.failAssertion("UT-02", "No CTA buttons (WhatsApp/tel) found on page", "alta");
    } else {
      for (const el of ctaElements) {
        const href = await el.getAttribute("href");
        if (href) {
          if (href.startsWith("tel:")) {
            const number = href.replace("tel:", "").trim();
            if (!/^\+?\d{7,15}$/.test(number.replace(/[\s\-()]/g, ""))) {
              qa.failAssertion(
                "UT-02",
                `Suspicious phone number in CTA: ${href}`,
                "alta",
              );
            }
          } else if (href.includes("whatsapp") || href.includes("wa.me")) {
            // Extract phone number from WhatsApp URL
            const match = href.match(/\/send\?phone=(\d+)/);
            const waMatch = href.match(/wa\.me\/(\d+)/);
            const number = match?.[1] || waMatch?.[1];
            if (!number || number.length < 7) {
              qa.failAssertion(
                "UT-02",
                `Suspicious WhatsApp number in CTA: ${href}`,
                "alta",
              );
            }
          }
        }
      }
      qa.addIssue(`Found ${ctaElements.length} CTA buttons`);
    }

    // ── 3. Responsive check ──────────────────────────────────────────────

    // Mobile viewport (375px)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    const mobileOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > 375;
    });
    if (mobileOverflow) {
      qa.failAssertion("UT-03", "Horizontal overflow at 375px (mobile)", "alta");
    } else {
      qa.addIssue("Mobile viewport (375px) renders without overflow");
    }

    // Desktop viewport (1280px)
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(500);
    const desktopOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > 1280;
    });
    if (desktopOverflow) {
      qa.failAssertion("UT-03", "Horizontal overflow at 1280px (desktop)", "media");
    } else {
      qa.addIssue("Desktop viewport (1280px) renders without overflow");
    }

    // ── 5. Screenshot capture ───────────────────────────────────────────

    try {
      const screenshotDir = join(process.cwd(), ".screenshots", input.mission_id);
      mkdirSync(screenshotDir, { recursive: true });
      const screenshotPath = join(screenshotDir, "desktop.png");
      await page.screenshot({ path: screenshotPath, fullPage: true });
      qa.addIssue(`Screenshot saved to ${screenshotPath}`);

      // Also mobile screenshot
      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(300);
      const mobileScreenshot = join(screenshotDir, "mobile.png");
      await page.screenshot({ path: mobileScreenshot, fullPage: true });
      qa.addIssue(`Mobile screenshot saved to ${mobileScreenshot}`);
    } catch (e) {
      qa.addIssue(`Screenshot capture failed: ${e}`);
    }

    // ── 4. Contrast check — from tokens ─────────────────────────────────

    if (tokenColors) {
      runContrastChecks(qa, tokenColors);
    }

    await browser.close();
    qa.recordCommand("usertesting:all-checks", 0);
  } catch (e) {
    qa.addIssue(`User-testing error: ${e}`);
    qa.recordCommand("usertesting:error", 1);
    if (browser) await browser.close();
  }

  return qa.build();
}

// ── Contrast helper (used both with and without Playwright) ────────────────────

function runContrastChecks(qa: QABuilder, colors: TokenColors): void {
  // text on surface
  const textOnSurface = checkContrastAA(colors.text, colors.surface);
  if (textOnSurface) {
    if (!textOnSurface.passes) {
      qa.failAssertion(
        "UT-04",
        `Text-on-surface contrast ${textOnSurface.ratio.toFixed(2)}:1 — fails AA (needs ≥ 4.5:1)`,
        "alta",
      );
    } else {
      qa.addIssue(
        `Text-on-surface contrast ${textOnSurface.ratio.toFixed(2)}:1 — passes AA`,
      );
    }
  }

  // primary text on surface (for CTAs)
  const primary = colors.primary;
  const primaryOnSurface = checkContrastAA(primary, colors.surface);
  if (primaryOnSurface) {
    if (!primaryOnSurface.passes) {
      qa.failAssertion(
        "UT-04",
        `Primary-on-surface contrast ${primaryOnSurface.ratio.toFixed(2)}:1 — fails AA (needs ≥ 4.5:1)`,
        "media",
      );
    } else {
      qa.addIssue(
        `Primary-on-surface contrast ${primaryOnSurface.ratio.toFixed(2)}:1 — passes AA`,
      );
    }
  }

  // white text on primary (common CTA pattern)
  const whiteOnPrimary = checkContrastAA("#ffffff", primary);
  if (whiteOnPrimary) {
    if (!whiteOnPrimary.passes) {
      qa.failAssertion(
        "UT-04",
        `White-on-primary contrast ${whiteOnPrimary.ratio.toFixed(2)}:1 — fails AA`,
        "media",
      );
    }
  }
}
