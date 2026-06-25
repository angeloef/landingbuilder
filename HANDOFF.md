# Handoff — Landing Page Builder ✅ COMPLETO

> Última actualización: 2026-06-24
> Implementado por: Claude Code (P0+P1) + Hermes Agent (P2+P3)
> Estado: TODOS los planes implementados. Build y tests pasando en todos los paquetes.

## Estado final del proyecto

| Plan | Área | Prioridad | Estado | Quién |
|---|---|---|---|---|
| contracts-schemas | contracts | P0 | ✅ completed | Claude |
| orchestration-core | orchestration | P1 | ✅ completed | Claude |
| worker-research | worker/research | P1 | ✅ completed — **refactored** | Claude → Hermes |
| worker-copy | worker/copy | P2 | ✅ completed | Claude |
| worker-brand | worker/brand | P2 | ✅ completed | Hermes |
| validation-harness | validation | P2 | ✅ completed — **patched** | Hermes |
| worker-assembly | worker/assembly | P3 | ✅ completed — **patched** | Hermes |
| presentation | presentation | P3 | ✅ completed — **test patched** | Hermes |

## Paquetes implementados

| Paquete | Tests | Descripción |
|---|---|---|
| @lpb/contracts | 17 ✅ | Zod schemas + JSON Schema + fixtures |
| @lpb/orchestrator | 7 ✅ | Bookkeeping, state, gating, CLI |
| @lpb/worker-research | 5 ✅ | Playwright Maps scraper → dossier.json (sin Google API key) |
| @lpb/worker-copy | 5 ✅ | Claude-generated landing copy |
| @lpb/worker-brand | 11 ✅ | Design tokens + monograma SVG |
| @lpb/worker-assembly | 10 ✅ | HTML static assembler (`<header>` semántico) |
| @lpb/validation | 32 ✅ | Scrutiny + user-testing validators (acepta anclas internas) |
| @lpb/presentation | 20 ✅ | Publish gating + Mission Control v1 |

**Total tests: 108/108 pasando**

## Refactors 2026-06-24 (Hermes Agent)

### worker-research: Google Places API → Playwright Maps scraper
- `places.ts`: Reemplazado `fetchPlaceDetails(id, apiKey)` por `scrapePlaceDetails(mapsUrl)` — abre Google Maps en Chromium headless, extrae nombre/dirección/tel/web/rating/reseñas del DOM. Limpia íconos unicode de los datos extraídos.
- `resolver.ts`: Eliminado `resolveToPlaceId(input, apiKey)` (Geocoding API). Reemplazado por `resolveToMapsUrl(input)` — síncrono, sin API calls.
- `index.ts`: Eliminada la dependencia de `GOOGLE_PLACES_API_KEY`.
- Requiere: Playwright + `libnspr4 libnss3 libasound2t64` en WSL.

### worker-assembly: header semántico
- `hero.ts`: `<section id="hero">` → `<header id="header">` (mejora semántica HTML5 + pasa validación SC-05).

### validation: acepta anclas internas
- `scrutiny.ts`: `#contacto`, `#hero`, etc. ya no se marcan como "suspicious links". Solo `javascript:` y anchors malformados.
- `usertesting.test.ts`: Mock de Playwright para tests de graceful degradation (Playwright ahora instalado en WSL).
- `publish.test.ts`: Mock de Playwright en tests de estructura y degradation.

### Runner scripts (nuevos)
- `packages/runner/src/full-pipeline.ts`: Pipeline completo Research→Copy→Brand→Assembly→Validation→Presentation. Uso: `npx tsx src/full-pipeline.ts <mission_id> --cid <cid>`
- `packages/runner/src/run-from-dossier.ts`: Pipeline desde dossier existente (sin Research). Uso: `npx tsx src/run-from-dossier.ts <mission_id>`

## Cobertura de assertions del contrato

| Assertion | Feature | Paquete | Estado |
|---|---|---|---|
| ID-01, ID-02 | identidad | assembly | ✅ |
| AC-01 | veracidad (fact-check) | validation | ✅ |
| AC-02 | veracidad (no fake reviews) | assembly | ✅ |
| LG-01 | legal (no claims falsos) | copy + assembly | ✅ |
| BR-01 | marca (no logo inventado) | brand | ✅ |
| CTA-01 | funcional (WhatsApp real) | assembly | ✅ |
| UX-01, UX-02 | render + a11y | validation | ✅ |
| CP-01 | completitud (degradación) | assembly | ✅ |
| PR-01 | presentable | presentation | ✅ |

11/11 assertions cubiertas.

## Arquitectura (Rev 2 — Missions)

```
L0: Campaign Setup (spec + contrato + reglas)
L1: Fleet Orchestrator (itera prospectos, estado compartido)
L2: Misión por prospecto (serial interno):
     Research → Copy → Brand/Tokens → Assembly → Scrutiny → User-Testing
L3: Presentation (URL + screenshot + PDF + Mission Control)
```

## Pipeline ejecutado (Drössler & Bárbaro)

Resultado de una misión completa end-to-end:

| Paso | Tiempo | Resultado |
|------|--------|-----------|
| Research (Maps scrape) | 3.7s | Tel: 03751 56-4507, Dir: Av. José Ingenieros 531, Oberá |
| Copy (LLM) | 3.4s | Hero + 4 áreas + contacto real |
| Brand | <1s | Monograma "DB", paleta navy/gold |
| Assembly | <1s | HTML 9.7KB responsive |
| Scrutiny | <1s | PASS — 5/5 checks |
| User-Testing | ~2s | PASS — 0 errores, contraste AA 16:1, mobile+desktop OK |
| Presentation | ~2s | PUBLISHED — screenshot + PDF + smoke test OK |

Output: `output/drossler_barbaro_obera/` → landing.html, dossier.json, copy.json, tokens.json, qa-*.json, screenshot.png, landing.pdf

## Comandos

```
cd "C:\Users\angelo\Documents\alemai\landing page builder"
pnpm install
pnpm -r build      # Build all packages
pnpm -r test       # Run all tests (108/108)

# Run full pipeline for a prospect:
cd packages/runner
npx tsx src/full-pipeline.ts <mission_id> --cid <google_maps_cid> --maps-url "<url>"

# Run pipeline from existing dossier:
npx tsx src/run-from-dossier.ts <mission_id>
```
