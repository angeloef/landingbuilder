import { chromium } from "playwright";
import type { PlaceDetails } from "./types.js";

const SCRAPE_TIMEOUT = 20_000; // 20 seconds

/**
 * Scrape place details from a public Google Maps page using Playwright.
 * Opens the maps URL in headless Chromium and extracts business info from the DOM.
 *
 * @param mapsUrl - Full Google Maps URL (e.g., https://www.google.com/maps/place/?cid=NNN)
 * @returns PlaceDetails — partial data if scraping partially fails, never throws.
 */
export async function scrapePlaceDetails(mapsUrl: string): Promise<PlaceDetails> {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // Navigate and wait for the page to start rendering
    await page.goto(mapsUrl, {
      waitUntil: "domcontentloaded",
      timeout: SCRAPE_TIMEOUT,
    });

    // Give the dynamic sidebar a chance to populate (name is usually in an h1)
    await page.waitForSelector("h1", { timeout: SCRAPE_TIMEOUT }).catch(() => {
      console.error("Maps scrape warning: h1 selector never appeared");
    });

    // Small extra delay for lazy-loaded content
    await page.waitForTimeout(2000);

    // Extract data from the page DOM
    const data = await page.evaluate(() => {
      // --- Name ---
      const name =
        document.querySelector("h1")?.textContent?.trim() ?? "";

      // --- Address ---
      // Try common selectors for address in the sidebar
      let address: string | undefined;
      const addrCandidates = [
        ...document.querySelectorAll(
          'button[data-tooltip], div[data-tooltip], [aria-label*="Dirección"], [aria-label*="Address"]',
        ),
      ];
      for (const el of addrCandidates) {
        const txt = el.textContent?.trim();
        if (txt && txt.length > 10 && /,/.test(txt)) {
          address = txt;
          break;
        }
      }
      // Fallback: look for text that looks like an address in the main pane
      if (!address) {
        const allButtons = document.querySelectorAll("button");
        for (const btn of allButtons) {
          const txt = btn.textContent?.trim() ?? "";
          if (
            txt.length > 15 &&
            /^[\w\s\dáéíóúñ]+/.test(txt) &&
            /,/.test(txt) &&
            !txt.startsWith("http")
          ) {
            address = txt;
            break;
          }
        }
      }

      // --- Phone ---
      let phone: string | undefined;
      const phoneEl =
        document.querySelector(
          'a[href^="tel:"], button[aria-label*="Phone"], button[aria-label*="Teléfono"], [aria-label*="phone" i]',
        ) ??
        // Also try to find by icon class
        [...document.querySelectorAll("button")].find(
          (b) =>
            b.innerHTML.includes("phone") || b.innerHTML.includes("tel"),
        );
      if (phoneEl) {
        const href = phoneEl.getAttribute("href");
        phone = href?.replace(/^tel:/, "").trim() ?? phoneEl.textContent?.trim() ?? undefined;
        // Strip icon/emoji/private-use unicode chars
        if (phone) phone = phone.replace(/[\uE000-\uF8FF\u2600-\u27BF\u{1F300}-\u{1F9FF}]/gu, "").trim();
      }

      // --- Website ---
      let website: string | undefined;
      const webEl = document.querySelector(
        'a[href*="website"], a[data-item-id*="website"], a[href*="http"]:not([href*="google"])',
      ) as HTMLAnchorElement | null;
      if (webEl?.href && !webEl.href.includes("google.com/maps")) {
        website = webEl.href;
      }

      // --- Rating ---
      let rating: number | undefined;
      // Look for the rating text near star icons
      const ratingEl = document.querySelector(
        '[aria-label*="estrellas"], [aria-label*="stars"], span[role="img"]',
      );
      if (ratingEl) {
        const label =
          ratingEl.getAttribute("aria-label") ?? ratingEl.textContent ?? "";
        const match = label.match(/[\d]+[.,]?[\d]*/);
        if (match) rating = parseFloat(match[0].replace(",", "."));
      }
      // Fallback: look for a number next to a star character
      if (rating === undefined) {
        const body = document.body.textContent ?? "";
        const starMatch = body.match(/(\d[.,]?\d)\s*★/);
        if (starMatch) rating = parseFloat(starMatch[1].replace(",", "."));
      }

      // --- User rating count ---
      let userRatingCount: number | undefined;
      const countEl = document.querySelector(
        'button[aria-label*="reseñas"] span, button[aria-label*="reviews"] span, [aria-label*="reseña" i]',
      );
      if (countEl) {
        const txt = countEl.textContent ?? "";
        const nums = txt.match(/[\d,]+/);
        if (nums) userRatingCount = parseInt(nums[0].replace(/,/g, ""));
      }

      // --- Reviews ---
      const reviews: Array<{
        author: string;
        text: string;
        rating?: number;
        publishTime?: string;
      }> = [];

      // Try to scroll reviews into view
      const reviewSection = document.querySelector(
        '[data-review-id], div[role="article"], [class*="review"]',
      );
      if (reviewSection) {
        reviewSection.scrollIntoView({ behavior: "instant", block: "center" });
      }

      // Collect review cards
      const reviewCards = document.querySelectorAll(
        '[data-review-id], div[role="article"], [class*="review-card"], [jsname*="review"]',
      );
      for (const card of reviewCards) {
        const author =
          card
            .querySelector(
              '[class*="author"], .font-title-small, [class*="title"]',
            )
            ?.textContent?.trim() ?? "";
        const text =
          card
            .querySelector('[class*="review-text"], [class*="snippet"], [class*="text"]')
            ?.textContent?.trim() ?? "";

        const reviewRatingEl = card.querySelector(
          '[role="img"], [aria-label*="estrella"], [aria-label*="star"]',
        );
        let reviewRating: number | undefined;
        if (reviewRatingEl) {
          const rLabel =
            reviewRatingEl.getAttribute("aria-label") ??
            reviewRatingEl.textContent ??
            "";
          const rMatch = rLabel.match(/[\d]+[.,]?[\d]*/);
          if (rMatch) reviewRating = parseFloat(rMatch[0].replace(",", "."));
        }

        const timeEl = card.querySelector(
          '[class*="time"], time, [class*="date"], [class*="timestamp"]',
        );
        const publishTime = timeEl?.textContent?.trim() ?? undefined;

        if (author || text) {
          reviews.push({
            author: author || "Anónimo",
            text: text || "",
            rating: reviewRating,
            publishTime,
          });
        }
      }

      return {
        name,
        address,
        phone,
        website,
        rating,
        userRatingCount,
        reviews,
      };
    });

    // Clean icon/emoji/private-use unicode chars from extracted text
    const cleanText = (s?: string) =>
      s ? s.replace(/[\uE000-\uF8FF\u2600-\u27BF\u{1F300}-\u{1F9FF}]/gu, "").trim() : s;

    return {
      placeId: mapsUrl, // Use URL as identifier; downstream can use input.placeId
      name: data.name,
      address: cleanText(data.address),
      phone: cleanText(data.phone),
      website: data.website,
      rating: data.rating,
      userRatingCount: data.userRatingCount,
      reviews: data.reviews,
      photoNames: [],
    };
  } catch (err) {
    console.error(
      `Maps scrape warning: ${err instanceof Error ? err.message : String(err)}`,
    );
    return {
      placeId: mapsUrl,
      name: "",
      address: undefined,
      phone: undefined,
      website: undefined,
      rating: undefined,
      userRatingCount: undefined,
      reviews: [],
      photoNames: [],
    };
  } finally {
    await browser.close();
  }
}
