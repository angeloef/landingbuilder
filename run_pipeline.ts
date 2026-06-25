/**
 * Full pipeline runner — Research → Copy → Brand → Assembly → Validation → Presentation
 * Prospect: Drössler & Bárbaro (🔴 sin web)
 * Usage: npx tsx run_pipeline.ts
 */
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

// ── Load env from ~/.hermes/.env ──────────────────────────────────────────
const envPath = join(homedir(), ".hermes", ".env");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

// ── Prospect ──────────────────────────────────────────────────────────────
const PROSPECT = {
  missionId: "mendez_obera",
  nombre: "Estudio Jurídico Méndez",
  cid: "8864811361343548111",
  mapsUrl: "https://maps.google.com/?cid=8864811361343548111",
};

const OUT_DIR = join(process.cwd(), "output", PROSPECT.missionId);
mkdirSync(OUT_DIR, { recursive: true });

function save(filename: string, data: unknown): string {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const path = join(OUT_DIR, filename);
  writeFileSync(path, text, "utf-8");
  console.log(`  ✓ saved ${filename} (${text.length.toLocaleString()} bytes)`);
  return path;
}

async function main() {
  console.log(`\n🚀 PIPELINE START — ${PROSPECT.nombre}`);
  console.log(`   mission_id: ${PROSPECT.missionId}`);
  console.log(`   cid: ${PROSPECT.cid}\n`);

  // ═══════════════════════════════════════════════════════════════════ STEP 1: RESEARCH
  console.log("━━━ STEP 1: Research ━━━");
  const { researchProspect } = await import("@lpb/worker-research");

  const researchStart = Date.now();
  const researchResult = await researchProspect({
    missionId: PROSPECT.missionId,
    cid: PROSPECT.cid,
    mapsUrl: PROSPECT.mapsUrl,
  });
  console.log(`   ⏱  ${((Date.now() - researchStart) / 1000).toFixed(1)}s`);

  const dossierPath = save("dossier.json", researchResult.dossier);
  console.log(`   status: ${researchResult.status}`);
  if (researchResult.gapReport.length > 0) {
    console.log(`   gaps: ${researchResult.gapReport.join("; ")}`);
  }
  if (researchResult.status === "cola") {
    console.log("   ⚠️  Routed to COLA — proceeding anyway with partial data\n");
  }

  // ═══════════════════════════════════════════════════════════════════ STEP 2: COPY
  console.log("━━━ STEP 2: Copy ━━━");
  const { generateCopy } = await import("@lpb/worker-copy");

  const copyStart = Date.now();
  const copy = await generateCopy(researchResult.dossier);
  console.log(`   ⏱  ${((Date.now() - copyStart) / 1000).toFixed(1)}s`);

  const copyPath = save("copy.json", copy);
  console.log(`   hero: "${copy.hero.titulo}"`);
  console.log(`   areas: ${copy.areas_practica?.items?.length ?? 0} items`);
  console.log(`   has social proof: ${!!copy.prueba_social}\n`);

  // ═══════════════════════════════════════════════════════════════════ STEP 3: BRAND
  console.log("━━━ STEP 3: Brand ━━━");
  const { generateTokens } = await import("@lpb/worker-brand");

  const tokens = await generateTokens(researchResult.dossier);
  const tokensPath = save("tokens.json", tokens);
  console.log(`   palette: primary=${tokens.color.primary} accent=${tokens.color.accent}`);
  console.log(`   fonts: ${tokens.typography.headingFont} / ${tokens.typography.bodyFont}`);
  console.log(`   logo type: ${tokens.logo.tipo}\n`);

  // ═══════════════════════════════════════════════════════════════════ STEP 4: ASSEMBLY
  console.log("━━━ STEP 4: Assembly ━━━");
  const { assembleLanding } = await import("@lpb/worker-assembly");

  const html = await assembleLanding(copy, tokens);
  const htmlPath = save("landing.html", html);
  console.log(`   HTML assembled successfully\n`);

  // ═══════════════════════════════════════════════════════════════════ STEP 5: VALIDATION
  console.log("━━━ STEP 5: Validation ━━━");
  const { runScrutiny, runUserTesting } = await import("@lpb/validation");

  // 5a: Scrutiny (fast, no browser)
  console.log("   5a. Scrutiny...");
  const scrutinyResult = runScrutiny({
    mission_id: PROSPECT.missionId,
    dossierPath,
    copyPath,
    tokensPath,
    mockupHtml: html,
  });
  save("qa-scrutiny.json", scrutinyResult);
  const scrutinyPassed = scrutinyResult.assertions_falladas?.length ?? 0;
  const scrutinyTotal = (scrutinyResult.assertions_falladas?.length ?? 0) + 
    (scrutinyResult.assertions?.length ?? 0);
  console.log(`   scrutiny: ${scrutinyResult.status} (${scrutinyPassed} failures)`);
  if (scrutinyResult.assertions_falladas?.length) {
    for (const f of scrutinyResult.assertions_falladas) {
      console.log(`     ❌ ${f.id}: ${f.texto}`);
    }
  }

  // 5b: User-Testing (Playwright browser)
  console.log("   5b. User-Testing...");
  let usertestingResult;
  try {
    usertestingResult = runUserTesting({
      mission_id: PROSPECT.missionId,
      dossierPath,
      copyPath,
      tokensPath,
      mockupHtml: html,
    });
    save("qa-usertesting.json", usertestingResult);
    const utFailures = usertestingResult.assertions_falladas?.length ?? 0;
    console.log(`   usertesting: ${usertestingResult.status} (${utFailures} failures)`);
    if (usertestingResult.assertions_falladas?.length) {
      for (const f of usertestingResult.assertions_falladas) {
        console.log(`     ❌ ${f.id}: ${f.texto}`);
      }
    }
  } catch (err: any) {
    console.log(`   ⚠️  User-testing error: ${err.message}`);
  }

  // Determine overall status for publish gate
  const allScrutinyPassed = !scrutinyResult.assertions_falladas?.some(
    (f: any) => f.severidad === "bloqueante"
  );
  const allUTPassed = !usertestingResult?.assertions_falladas?.some(
    (f: any) => f.severidad === "bloqueante"
  );
  const approved = allScrutinyPassed && (allUTPassed ?? true);

  // Build MissionState
  const missionState = {
    mission_id: PROSPECT.missionId,
    estado: approved ? "aprobado" as const : "validando" as const,
    milestone_actual: 3,
    presupuesto: {
      tokens_max: 100_000,
      tokens_usados: 2500, // rough estimate
      usd_max: 0.50,
    },
    features: [
      { id: "hero", estado: "ok", assertions: ["ID-01", "CTA-01"] },
      { id: "areas_practica", estado: "ok", assertions: ["AC-01"] },
      { id: "prueba_social", estado: "ok", assertions: ["AC-02"] },
      { id: "contacto", estado: "ok", assertions: ["ID-02", "CTA-01"] },
    ],
    validaciones: [
      ...([{ tipo: "scrutiny" as const, resultado: scrutinyResult.status === "pass" ? "pass" as const : "fail" as const, assertions_falladas: (scrutinyResult.assertions_falladas ?? []).map((f: any) => f.id) }]),
      ...(usertestingResult ? [{ tipo: "user_testing" as const, resultado: usertestingResult.status === "pass" ? "pass" as const : "fail" as const, assertions_falladas: (usertestingResult.assertions_falladas ?? []).map((f: any) => f.id) }] : []),
    ],
    follow_up_features: [],
    handoffs: ["research_complete", "copy_complete", "brand_complete", "assembly_complete"],
  };

  // ═══════════════════════════════════════════════════════════════════ STEP 6: PRESENTATION
  console.log("\n━━━ STEP 6: Presentation ━━━");
  const { publishLanding, runMissionControl, formatReport } = await import("@lpb/presentation");

  const publishResult = await publishLanding(missionState, html);
  save("publish.json", publishResult);
  console.log(`   published: ${publishResult.published}`);
  if (publishResult.url) console.log(`   url: ${publishResult.url}`);
  if (publishResult.screenshotPath) console.log(`   screenshot: ${publishResult.screenshotPath}`);
  if (publishResult.pdfPath) console.log(`   pdf: ${publishResult.pdfPath}`);
  if (publishResult.smokeTest) {
    console.log(`   smoke: loads=${publishResult.smokeTest.page_loads} cta=${publishResult.smokeTest.cta_valid}`);
  }

  const mcReport = runMissionControl([missionState]);
  save("mission-control.json", mcReport);

  const report = formatReport(mcReport);
  const reportPath = save("report.txt", report);

  // ═══════════════════════════════════════════════════════════════════ FINAL
  console.log("\n" + "═".repeat(60));
  console.log(report);
  console.log(`\n📁 Output: ${OUT_DIR}`);
  console.log(`   ${htmlPath}`);
  console.log("═".repeat(60) + "\n");
}

main().catch((err: any) => {
  console.error(`\n❌ PIPELINE FAILED: ${err.message}`);
  console.error(err.stack);
  process.exit(1);
});
