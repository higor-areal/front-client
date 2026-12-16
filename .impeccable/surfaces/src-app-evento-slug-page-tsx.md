---
version: 1
slug: "src-app-evento-slug-page-tsx"
primary_target: "src/app/evento/[slug]/page.tsx"
related_targets: []
---

# Surface Brief: Event Page (`src/app/evento/[slug]/page.tsx`)

- **Mode:** Persuade
- **Scope:** Public event landing page (`/evento/[slug]`) accessed via direct shared link, showcasing the event cover, essential metadata (date/time, venue, organizer), details, optional lineup, producer block (avatar, name, Instagram Follow button, ratings/events/followers metrics), venue address with map image, help/support footer, fixed top-left profile shortcut, and an on-demand ticket-batch popup/sheet fetched from a separate tickets API that hands off directly to `/entrar`.
- **Audience & Job:** Ticket buyer tapping a shared event link on mobile or desktop, needing immediate visual confidence about the event, fast scanning of date/venue/producer credibility, and zero-friction entry into selecting ticket batches.
- **Proof & Constraints:** Inherits the established `Monocromo Puro` dark world (`DESIGN.md`); real event data wired via `src/lib/event-api.ts` (separate endpoints for event details and ticket batches); preview/demo event (`ev-4821`) clearly marked as example data without fabricating unverified commercial claims.
- **Open Decisions:** Final backend API URLs and JSON field names for `GET /events/:slug` and `GET /events/:slug/tickets`, lineup schema (future), and real checkout route.

## Direction contract

- **THESIS:** A nocturnal cinema-framed event page where the event artwork supplies the sole burst of color over pure obsidian `#09090b`, refusing cluttered marketplace banners and delivering an immediate, on-demand ticket-batch sheet one tap away.
- **OWN-WORLD:** Inherited `Monocromo Puro` (`DESIGN.md`): `#09090b` canvas, `#121215` panels, `#222228`/`#2e2e36` 1px hairlines, `#fafafa` primary CTA with `#09090b` ink, Inter tabular typography, and full-bleed event cover fading cleanly into `#09090b`.
- **STORY:** The visitor opens the shared event link, immediately sees the event atmosphere, title, schedule, venue, and pure white `Escolher ingressos` action, trusts the producer and address below, opens the on-demand ticket sheet to pick quantities, and moves seamlessly into `/entrar` with their event and ticket selection preserved.
- **FIRST VIEWPORT:** Fixed `42×42px` top-left profile icon over a full-bleed widescreen event cover (`440px` desktop / `360px` mobile) vignetting smoothly into `#09090b`, anchoring `NOME DO EVENTO`, schedule/venue/organizer summary, and the high-contrast white `Escolher ingressos` primary button above the fold, with the Details and Producer columns starting cleanly below the hairline rule.
- **FORM:** Full-Bleed Cinema Hero + Centered Sheet (`event-cinema`, `.impeccable/mocks/decision/event-cinema.html`), dealt candidate index 2 of 6 (`seed:d73d28b8c075e073`), built code-led inside the established `Monocromo Puro` world.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
