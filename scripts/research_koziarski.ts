import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { researchProspect } from "@lpb/worker-research";

async function main() {
  const missionId = "koziarski_obera";
  const cid = "9659205943439986436";
  const mapsUrl = `https://maps.google.com/?cid=${cid}`;

  console.log(`🔍 Researching: ${missionId} (CID: ${cid})`);

  const result = await researchProspect({
    missionId,
    cid,
    mapsUrl,
  });

  console.log(`Status: ${result.status}`);
  console.log(`Nombre: ${result.dossier.entidad.nombre.valor}`);
  console.log(`Ciudad: ${result.dossier.ubicacion.ciudad.valor}`);
  console.log(`Teléfono: ${result.dossier.contacto.telefono?.valor ?? "no disponible"}`);
  console.log(`Email: ${result.dossier.contacto.email?.valor ?? "no disponible"}`);
  console.log(`Website: ${result.dossier.contacto.website?.valor ?? "no disponible"}`);
  console.log(`Estado web: ${result.dossier.estado_web}`);
  console.log(`Áreas: ${result.dossier.areas_practica?.valor?.join(", ") ?? "no detectadas"}`);
  console.log(`Reseñas: ${result.dossier.prueba_social?.resenas?.length ?? 0}`);
  console.log(`Gap report: ${result.gapReport.join("; ") || "ninguno"}`);

  // Write dossier to fixtures
  const fixturesDir = join(
    process.cwd(),
    "packages/contracts/fixtures"
  );
  if (!existsSync(fixturesDir)) mkdirSync(fixturesDir, { recursive: true });

  const dossierPath = join(fixturesDir, `dossier.${missionId}.json`);
  writeFileSync(dossierPath, JSON.stringify(result.dossier, null, 2));
  console.log(`\n✅ Dossier saved to: ${dossierPath}`);
}

main().catch((err) => {
  console.error("❌ Research failed:", err);
  process.exit(1);
});
