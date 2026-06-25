import type { MissionState } from "@lpb/contracts";

export interface PublishResult {
  mission_id: string;
  published: boolean;
  reason?: string;
  url?: string;
  screenshotPath?: string;
  pdfPath?: string;
  smokeTest?: { cta_valid: boolean; page_loads: boolean };
}

/**
 * Publish an approved landing page.
 *
 * 1. GATE: only missions with estado === "aprobado" are published.
 * 2. Screenshot via Playwright (optional — graceful fallback if unavailable).
 * 3. PDF  via Playwright (optional — graceful fallback if unavailable).
 * 4. URL: placeholder since no hosting provider is configured.
 * 5. Smoke test: if Playwright available, verify page loads + CTA exists.
 *
 * @param missionState  The mission's state document
 * @param mockupHtml    The full HTML string of the landing page
 * @returns PublishResult
 */
export async function publishLanding(
  missionState: MissionState,
  mockupHtml: string,
): Promise<PublishResult> {
  const { mission_id, estado } = missionState;

  // ── Gate ──────────────────────────────────────────────────────────────
  if (estado !== "aprobado") {
    return {
      mission_id,
      published: false,
      reason: "Mission not approved",
    };
  }

  // ── Default result (placeholder URL) ──────────────────────────────────
  const url = `https://landing.example.com/${mission_id}`;
  const result: PublishResult = {
    mission_id,
    published: true,
    url,
  };

  // ── Attempt screenshot + PDF via Playwright (optional) ────────────────
  let playwright: any;
  try {
    playwright = await import("playwright");
  } catch {
    // Playwright not installed — graceful degradation
    return result;
  }

  let browser: any;
  try {
    browser = await playwright.chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.setContent(mockupHtml, { waitUntil: "networkidle" });

    // Screenshot
    const ssPath = `/tmp/${mission_id}_screenshot.png`;
    await page.screenshot({ path: ssPath, fullPage: true });
    result.screenshotPath = ssPath;

    // PDF
    const pdfPath = `/tmp/${mission_id}_landing.pdf`;
    await page.pdf({ path: pdfPath, format: "A4" });
    result.pdfPath = pdfPath;

    // Smoke test — check page loads and CTA exists
    const ctaExists = await page.locator("a, button, [class*='cta'], [class*='CTA'], [href*='tel:'], [href*='wa.me']").first().count();
    result.smokeTest = {
      page_loads: true,
      cta_valid: ctaExists > 0,
    };
  } catch {
    // Playwright runtime error — graceful, we already have the URL
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  return result;
}
