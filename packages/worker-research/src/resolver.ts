import type { ResearchInput } from "./types.js";

/** Extract numeric CID from a maps.google.com/?cid=NNN URL. */
export function extractCid(url: string): string | null {
  const m = url.match(/[?&]cid=(\d+)/);
  return m ? m[1] : null;
}

/**
 * Normalize any form of input to a public Google Maps URL.
 * No API calls — purely URL construction from input fields.
 * Throws if no usable input is found (caller routes to cola).
 */
export function resolveToMapsUrl(input: ResearchInput): string {
  if (input.mapsUrl) return input.mapsUrl;
  if (input.cid) return `https://www.google.com/maps/place/?cid=${input.cid}`;
  if (input.placeId)
    return `https://www.google.com/maps/place/?place_id=${input.placeId}`;

  throw new Error("ResearchInput must include placeId, cid, or mapsUrl.");
}
