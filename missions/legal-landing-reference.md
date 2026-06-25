# Misión — Landing Page legal de calidad referencia (autónoma, sin intervención)

> Objetivo: producir, end-to-end y sin intervención humana, una landing page
> completa para un estudio jurídico, con **calidad visual y estructural comparable
> a las dos referencias** analizadas. El framework existente (Research → Copy →
> Brand → Assembly → Validation → Presentation) ejecuta; este documento es el
> brief y el criterio de parada.

## Cómo se ejecuta

```
cd packages/runner
npx tsx src/full-pipeline.ts <mission_id> --cid <cid> --maps-url "<url>"
# o, si ya hay dossier:
npx tsx src/run-from-dossier.ts <mission_id>
```

Output esperado en `output/<mission_id>/`: `landing.html`, `dossier.json`,
`copy.json`, `tokens.json`, `qa-*.json`, `screenshot.png`, `landing.pdf`, `report.txt`.

El loop es autónomo: genera → valida (scrutiny + user-testing) → si falla algún
bloqueante o no alcanza el criterio de parada, ajusta worker-copy/brand/assembly
y reejecuta. **Para recién cuando se cumple el criterio de parada.**

---

## Referencias analizadas (2026-06-24, vía Playwright)

### A. armandohernandezlaw.com — Miami Criminal Defense
- **Tipografía**: display serif `Cormorant Garamond` + cuerpo sans `Montserrat`.
- **Paleta**: fondo claro, acentos azul petróleo `rgb(54,153,196)` / navy, texto `#343434`.
- **Flujo de secciones** (este es el patrón a replicar):
  1. Hero oscuro con imagen de fondo + headline de autoridad ("Put the experience of a former State Prosecutor on your side") + subhead + CTA.
  2. Franja de **awards/badges** (trust signals).
  3. Bloque **intro** (quién + propuesta de valor) con imagen lateral.
  4. **"When should you hire..."** — contenido educativo + sellos de premios.
  5. **Case Results** — "Proven Track Record", grid de wins (Not Guilty / Dismissed).
  6. **As Seen On TV** — logos de prensa.
  7. **Committed to Excellence** — párrafo de respaldo.
  8. **Cases We Handle** — grid de áreas de práctica (cards).
  9. **Individualized Service** — diferenciadores.
  10. **Why Choose Our Firm** — lista de bullets con íconos (20+ años, free review, 24/7…).
  11. **Reviews** — testimonios destacados sobre fondo oscuro.
  12. **Contact** — headline + formulario + teléfono, fondo oscuro.
  13. Footer con NAP, schema LegalService, disclaimer legal.

### B. goldbergandrosen.com — Miami Personal Injury
- **Tipografía**: display serif `Playfair` / `bagatela` + sans.
- **Paleta**: **dark luxury** — navy profundo `rgb(6,35,61)`, negro `#1a1a1a`, secciones alternando claro `#f1f1f1` / oscuro.
- **Flujo**:
  1. Hero con foto de los abogados + "Billions Recovered Nationwide / Thousands of satisfied clients".
  2. **"Our Results Speak For Themselves"** — grid grande de cifras ($18.5M, $1.2B Surfside, $23M…). Números enormes = ancla visual.
  3. Logos de prensa (Rolling Stone, etc.).
  4. **Bio de abogados** (Judd / Brett Rosen) con foto + CTA.
  5. **Areas of Practice** — cards (Aviation, Motor Vehicle…).
  6. Bloque "The Difference" sobre fondo navy.
  7. **Testimonials** — "5 Stars From Over 1000 Reviews", carrusel de reviews.
  8. In The News.
  9. Footer con NAP + "24/7" + teléfono prominente.

### Síntesis del estándar de calidad (lo que ambas comparten)
- **Dirección visual: dark luxury legal.** Navy/negro + un acento metálico (gold/teal), serif de display con carácter, sans legible de cuerpo. Nada de "gris sobre blanco plano".
- **Jerarquía por contraste de escala**: headlines grandes serif, cifras/resultados como ancla visual.
- **Secciones alternando fondo claro/oscuro** para ritmo, no padding uniforme.
- **Trust signals densos**: premios, prensa, resultados cuantificados, nº de reviews.
- **Prueba social real** (testimonios citados) — nunca inventada (AC-02).
- **CTA repetido**: teléfono + "Free Case Review" / formulario, varias veces.
- **Footer completo**: NAP, schema.org LegalService, disclaimer.

---

## Especificación de marca para esta misión (tokens objetivo)

Que `worker-brand` produzca tokens en esta línea (ajustar al estudio real del dossier):

- `color.primary`: navy profundo (ej. `#06233d` / `oklch(28% 0.06 250)`).
- `color.accent`: metálico — gold `#c9a14a` o teal `#3699c4`.
- `color.surface` claro `#f4f4f4`, `color.dark` `#1a1a1a`.
- `font.display`: serif con carácter (Cormorant Garamond / Playfair Display).
- `font.body`: sans legible (Montserrat / Inter).
- `logo.tipo`: monograma con iniciales (ya soportado por worker-brand). **No inventar logo figurativo** (BR-01).

---

## Estructura objetivo de la landing (worker-copy + worker-assembly)

Replicar el flujo de las referencias, **degradando con gracia** cuando falte dato (CP-01):

1. `<header id="header">` Hero: nombre del estudio + claim de autoridad + subhead + CTA (tel/WhatsApp real).
2. Trust strip: años de experiencia / nº de casos / disponibilidad (solo datos verificados o inferidos marcados).
3. Áreas de práctica: grid de cards.
4. Resultados / diferenciadores: cifras o bullets de "por qué elegirnos".
5. Prueba social: testimonios **reales del dossier** (si no hay, omitir la sección, no inventar).
6. Contacto: NAP real + formulario + CTA, fondo oscuro.
7. Footer: NAP, horario, schema LegalService, disclaimer legal.

---

## Imágenes placeholder (NUEVO requisito)

Usar **imágenes libres / sin licencia** (free-to-use, no attribution) y profesionales, acordes al tema legal/lujo sobrio:

- **Fuentes permitidas**: Unsplash Source, Pexels, Picsum — vía hotlink directo, p. ej.:
  - Hero / fondo: `https://images.unsplash.com/...` (oficina de abogados, columnas de tribunal, biblioteca jurídica, skyline corporativo).
  - Retrato/equipo: foto profesional neutra.
  - Texturas/fondos oscuros para secciones navy.
- **Criterio**: tono sobrio, corporativo, coherente con la paleta dark-luxury. Evitar imágenes alegres/stock genérico de "handshake".
- Cada `<img>` con `width`/`height` explícitos, `alt` descriptivo, `loading="lazy"` salvo el hero (`fetchpriority="high"`).
- **No** representar como reales premios/medios/clientes que no estén en el dossier (AC-01/AC-02). Las imágenes son ilustrativas; los datos, verificados.

> Implementación: que `worker-assembly` inserte URLs de placeholder por rol
> (hero, área, retrato) desde una pequeña tabla de URLs free-use, no hardcodee una sola.

---

## Criterio de parada (evaluación)

El loop **para** cuando se cumplen TODAS:

1. **Gates verdes**: scrutiny PASS y user-testing PASS (0 bloqueantes). Cobertura de assertions 11/11 (ID-01/02, AC-01/02, LG-01, BR-01, CTA-01, UX-01/02, CP-01, PR-01).
2. **Estructura**: la landing tiene como mínimo hero + áreas + contacto + footer semánticos, en el flujo de referencia.
3. **Calidad visual comparable a las referencias** — checklist (≥ 8/10):
   - [ ] Dirección dark-luxury legal coherente (navy/negro + acento metálico).
   - [ ] Pairing serif display + sans cuerpo aplicado.
   - [ ] Secciones alternan fondo claro/oscuro (ritmo, no plano).
   - [ ] Jerarquía por escala (headline grande, cifras como ancla).
   - [ ] Cards de áreas de práctica con estados hover/focus diseñados.
   - [ ] Trust signals presentes (experiencia / casos / disponibilidad).
   - [ ] Imágenes free-use profesionales y acordes al tema, con dimensiones explícitas.
   - [ ] CTA repetido y funcional (tel/WhatsApp real del dossier).
   - [ ] Contraste AA (verificado por user-testing).
   - [ ] Footer completo con NAP + schema + disclaimer.
   - [ ] No se ve como template Tailwind/genérico por defecto.
4. **Publish**: `publishResult.published === true`, screenshot + PDF generados, smoke test `page_loads && cta_valid`.

Verificación visual final: abrir `output/<mission_id>/screenshot.png` (o la HTML con
Playwright) y comparar contra `ref-armando-full.jpeg` / `ref-goldberg-full.jpeg`.
Si el checklist visual < 8/10, ajustar tokens/assembly y reejecutar. **No parar antes.**

---

## Notas

- Datos del prospecto: pasar `--cid` / `--maps-url` reales, o colocar un `dossier.json` en `output/<mission_id>/` y usar `run-from-dossier.ts`.
- Nunca inventar reviews, premios, ni claims legales (AC-01, AC-02, LG-01). Ante falta de dato → degradar, no fabricar.
- Imágenes = ilustrativas y free-use; los hechos = verificados del dossier.
