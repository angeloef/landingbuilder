#!/usr/bin/env tsx
/** One-off: generate dossier.json for a sin-web prospect via Maps scrape (no LLM). */
import { researchProspect } from "@lpb/worker-research";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const missionId = process.argv[2];
const cid = process.argv[3];
if (!missionId || !cid) {
  console.error("Usage: tsx src/gen-dossier.ts <mission_id> <cid>");
  process.exit(1);
}
const mapsUrl = `https://maps.google.com/?cid=${cid}`;
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "output", missionId);
mkdirSync(outDir, { recursive: true });

const r = await researchProspect({ missionId, cid, mapsUrl });
writeFileSync(join(outDir, "dossier.json"), JSON.stringify(r.dossier, null, 2));
console.log("STATUS:", r.status);
console.log("GAPS:", r.gapReport.join("; ") || "none");
console.log(JSON.stringify(r.dossier, null, 2));
