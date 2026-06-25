export interface BrandAssets {
  primary?: string;
  secondary?: string;
  surface?: string;
  accent?: string;
  logoUrl?: string;
}

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isHex(v: string): boolean {
  return HEX_RE.test(v);
}

/**
 * Extract brand assets from a live website via Playwright.
 * Returns partial — caller must apply fallbacks for any missing fields.
 */
export async function scrapeBrandAssets(url: string): Promise<BrandAssets> {
  // ponytail: dynamic import keeps Playwright out of process when not needed
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });

    const assets = await page.evaluate((): BrandAssets => {
      const root = document.documentElement;
      const styles = getComputedStyle(root);

      // 1. CSS custom property heuristics (most common naming conventions)
      const cssVarCandidates: Record<keyof BrandAssets, string[]> = {
        primary: [
          "--color-primary",
          "--primary",
          "--brand-primary",
          "--main-color",
          "--theme-primary",
        ],
        secondary: [
          "--color-secondary",
          "--secondary",
          "--brand-secondary",
          "--theme-secondary",
        ],
        surface: [
          "--color-surface",
          "--surface",
          "--color-background",
          "--background",
        ],
        accent: [
          "--color-accent",
          "--accent",
          "--highlight",
          "--color-highlight",
        ],
        logoUrl: [],
      };

      function pick(keys: string[]): string | undefined {
        for (const k of keys) {
          const v = styles.getPropertyValue(k).trim();
          if (v) return v;
        }
        return undefined;
      }

      // 2. Fallback: sample from visible header/nav elements
      function sampleBg(selector: string): string | undefined {
        const el = document.querySelector(selector);
        if (!el) return undefined;
        const bg = getComputedStyle(el).backgroundColor;
        // Convert rgb(r,g,b) to hex
        const m = bg.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
        if (!m) return undefined;
        const hex = (
          "#" +
          [m[1], m[2], m[3]]
            .map((n) => parseInt(n).toString(16).padStart(2, "0"))
            .join("")
        );
        // Skip pure black/white (default resets)
        return hex === "#000000" || hex === "#ffffff" ? undefined : hex;
      }

      const primary =
        pick(cssVarCandidates.primary) ??
        sampleBg("header") ??
        sampleBg("nav") ??
        sampleBg('[class*="header"]') ??
        sampleBg('[class*="nav"]');

      const secondary = pick(cssVarCandidates.secondary);
      const surface = pick(cssVarCandidates.surface);
      const accent = pick(cssVarCandidates.accent);

      // 3. og:image for real logo
      const ogImg = document.querySelector<HTMLMetaElement>(
        'meta[property="og:image"]',
      );
      const logoUrl = ogImg?.content ?? undefined;

      return { primary, secondary, surface, accent, logoUrl };
    });

    // Sanitize: only keep valid hex values (CSS vars may return non-hex)
    return {
      primary: assets.primary && isHex(assets.primary) ? assets.primary : undefined,
      secondary:
        assets.secondary && isHex(assets.secondary) ? assets.secondary : undefined,
      surface: assets.surface && isHex(assets.surface) ? assets.surface : undefined,
      accent: assets.accent && isHex(assets.accent) ? assets.accent : undefined,
      logoUrl: assets.logoUrl,
    };
  } finally {
    await browser.close();
  }
}
