/**
 * Optional: LLM prompt for Claude-based brand extraction.
 * 
 * If we switch to LLM-based extraction (e.g., sending a website
 * screenshot to Claude for color + logo analysis), this module
 * holds the system/user prompts.
 * 
 * Not used while the stub is in place.
 */

export const BRAND_EXTRACTION_SYSTEM_PROMPT = `You are a brand asset extractor. Given a screenshot or description of a website, extract:
- Primary color (most prominent brand color, hex)
- Secondary color (supporting brand color, hex, optional)
- Surface/background color (hex)
- Text color (hex)
- Accent color (hex, optional)
- Logo URL or description
- Typography: heading font (name), body font (name)

Return as JSON. Use null for missing optional fields.`;

export const BRAND_EXTRACTION_USER_PROMPT = (url: string) =>
  `Analyze the brand assets from this website: ${url}`;
