#!/usr/bin/env tsx
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..", "..", "..");

async function main() {
  const missionId = process.argv[2];
  if (!missionId) {
    console.error("Usage: npx tsx src/cli.ts <mission_id>");
    console.error("Example: npx tsx src/cli.ts flosi_obera");
    process.exit(1);
  }

  console.log(`\n🚀 Landing Page Builder — Pipeline para: ${missionId}\n`);

  // Setup output directory
  const outputDir = join(process.cwd(), "output", missionId);
  if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

  // Phase 1: Load dossier from contracts fixtures
  let dossierPath = join(
    projectRoot,
    "packages/contracts/fixtures",
    `dossier.${missionId}.json`,
  );
  if (!existsSync(dossierPath)) {
    const shortId = missionId.replace(/_obera$/, "");
    dossierPath = join(
      projectRoot,
      "packages/contracts/fixtures",
      `dossier.${shortId}.json`,
    );
  }
  if (!existsSync(dossierPath)) {
    dossierPath = join(
      projectRoot,
      "packages/contracts/fixtures",
      `${missionId}.json`,
    );
  }

  console.log(`📁 Cargando dossier: ${dossierPath}`);
  const dossier = JSON.parse(readFileSync(dossierPath, "utf-8"));

  // Phase 2: Copy
  console.log("✍️  Generando copy...");
  const { generateCopy } = await import("@lpb/worker-copy");
  const copy = await generateCopy(dossier);
  const copyPath = join(outputDir, "copy.json");
  writeFileSync(copyPath, JSON.stringify(copy, null, 2));
  console.log(`   ✅ Copy generado (${copy.hero.titulo})`);

  // Phase 3: Brand/Tokens
  console.log("🎨 Generando design tokens...");
  const { generateTokens } = await import("@lpb/worker-brand");
  const tokens = await generateTokens(dossier);
  const tokensPath = join(outputDir, "tokens.json");
  writeFileSync(tokensPath, JSON.stringify(tokens, null, 2));
  console.log(`   ✅ Tokens (logo: ${tokens.logo.tipo}, primary: ${tokens.color.primary})`);

  // Phase 4: Assembly
  console.log("🏗️  Ensamblando landing page...");
  const { assembleLanding } = await import("@lpb/worker-assembly");
  const html = await assembleLanding(copy, tokens);
  const outputPath = join(outputDir, "index.html");
  writeFileSync(outputPath, html);
  console.log(`   ✅ HTML generado (${html.length} chars)`);

  // Phase 5: Validation (scrutiny only)
  console.log("🔍 Validando (scrutiny)...");
  const { runScrutiny } = await import("@lpb/validation");
  const qaResult = runScrutiny({
    mission_id: missionId,
    dossierPath,
    copyPath,
    tokensPath,
    mockupHtml: outputPath,
  });
  console.log(
    `   ${qaResult.status === "pass" ? "✅" : "❌"} Scrutiny: ${qaResult.status}`,
  );
  if (qaResult.assertions_falladas.length > 0) {
    for (const fail of qaResult.assertions_falladas) {
      console.log(`      - ${fail.assertion_id}: ${fail.descripcion}`);
    }
  }

  // Phase 6: Mission Control short report
  console.log("\n═══════════════════════════════════════════");
  console.log(" PIPELINE COMPLETO");
  console.log("═══════════════════════════════════════════");
  console.log(`  Misión:    ${missionId}`);
  console.log(`  HTML:      ${outputPath}`);
  console.log(`  Scrutiny:  ${qaResult.status}`);
  console.log(`  Provider:  ${process.env.LLM_PROVIDER || "auto-detect"}`);
  if (process.env.DEEPSEEK_API_KEY) console.log(`  API:       DeepSeek`);
  if (process.env.ANTHROPIC_API_KEY) console.log(`  API:       Anthropic`);
  if (process.env.OPENAI_API_KEY) console.log(`  API:       OpenAI`);
  console.log("═══════════════════════════════════════════\n");
}

main().catch((err) => {
  console.error("❌ Pipeline failed:", err);
  process.exit(1);
});
