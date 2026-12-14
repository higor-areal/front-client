---
version: 1
slug: "src-app-login-page-tsx"
primary_target: "src/app/login/page.tsx"
related_targets: []
---

# Surface Brief: Login (`src/app/login/page.tsx`)

- **Mode:** Operate
- **Scope:** Customer authentication gate (`Entrar`, `Criar conta`, `Esqueci meu PIN`) supporting WhatsApp + 4-digit fixed PIN (default), E-mail + 4-digit fixed PIN, and Google sign-in, with optional compact event context from a direct event link.
- **Audience & Job:** End-user ticket buyer arriving mid-checkout (`evento -> tickets -> login -> checkout`) or directly for `meu perfil`, needing fast, low-friction sign-in without losing their event or selected tickets.
- **Proof & Constraints:** Real auth flow wired to a configurable backend API client (`src/lib/auth-api.ts`); synthetic demo event shown only when previewed via `?event=...` and clearly labeled as example data; never ask for CPF or address at quick signup.
- **Craft Bar:** Sympla / Shotgun (fast Brazilian ticketing flow) and Stripe Checkout / Linear / Vercel (form precision, hierarchy, and restraint).
- **Open Decisions:** Final backend endpoint URLs/payloads/error codes, brand name/logo, and production hosting target.

## Direction contract

- **THESIS:** A frictionless, link-aware checkout-gate login where WhatsApp + 4-digit PIN takes first-class focus inside a crisp category-standard layout, refusing generic email-and-password SaaS modals that drop the buyer's event context.
- **OWN-WORLD:** Cool porcelain-slate ground (`#F8FAFC`), pure white surface (`#FFFFFF`), deep slate ink (`#0F172A`), crisp hairline borders (`#E2E8F0` / `#CBD5E1`), single committed cobalt action accent (`#2563EB`), semantic emerald/amber/crimson states, Inter UI sans with tabular numerals, and a restrained top event-context pill paired with a single-column centered card.
- **STORY:** The buyer confirms at a glance that their event and tickets are still held, enters WhatsApp (or switches to E-mail) and their 4-digit PIN (or taps Google / switches to quick signup or PIN recovery), and proceeds immediately to checkout or profile.
- **FIRST VIEWPORT:** Minimal 64px top bar (brand mark + back link), compact 440px-max event summary pill (when an event link reference is present), and centered 440px-max white auth card housing the WhatsApp/E-mail segmented switch, formatted phone input, four individual tabular PIN cells, full-width cobalt primary CTA, hairline Google button, and inline mode switch — all visible above the fold on both desktop (1440×900) and mobile (390×844).
- **FORM:** Category standard (`canon`, `.impeccable/mocks/decision/canon.html`), chosen directly from the direction round (`seed:64ed6f83724cdd9c`), built code-led at Sympla/Shotgun and Stripe Checkout/Linear/Vercel craft level.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
