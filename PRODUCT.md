# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (React + TypeScript) — hosting still undecided.

## Users

End-user ticket buyers (`customer`) arriving via a direct shared link that references a specific event (shows, parties, talks, and general events), aiming to inspect the event and purchase tickets quickly on desktop or mobile browsers.

## Product Purpose

Enable end users to open an event directly through a reference link and buy tickets online through a straightforward, modern, and simple customer-facing experience. Success means buyers can go from clicking an event link to completing login and ticket purchase without friction or confusion.

## Positioning

Customer-side ticketing storefront centered on direct link-to-event entry and a clean, uncluttered buying flow for general events. Further competitive differentiators beyond directness and simplicity remain open decisions.

## Operating Context

Buyers typically enter from an external link carrying an event identifier/reference (for example, shared by an organizer or via messaging/social links) rather than browsing a marketplace first. The frontend (`front-client`) communicates with an in-house backend API that is actively being built alongside the client.

## Capabilities and Constraints

- **Scope:** Customer-facing web client (`front-client`) for ticket sales; organizer/admin tooling is outside this repo.
- **Customer journey:** `evento` (via link with event reference) → `tickets` (popup or dedicated screen, separate search API from event details) → **login check / auth gate** → `checkout` (PIX and credit card) → purchase approved or denied screen → `meu perfil` (my tickets, saved cards, PIN/password change, personal data: address, CPF).
- **API integration (auth ready):** Step-by-step smart-entry authentication flow across dedicated routes:
  - `/entrar` (minimalist single entry: WhatsApp +55 default, E-mail, or Google; calls `POST /auth/check-contact` to route existing vs new buyers)
  - `/entrar/pin` (existing customer: 4-digit fixed PIN + "Esqueci meu PIN" -> `POST /auth/login`)
  - `/cadastro/verificar` -> `/cadastro/nome` -> `/cadastro/pin` (new customer 3-step flow: 6-digit OTP verification via WhatsApp/e-mail -> full name, deferring CPF and address to checkout/profile -> create 4-digit PIN -> `POST /auth/register`)
  - `/recuperar-pin` (6-digit OTP verification -> set new 4-digit PIN -> `POST /auth/reset-pin`)
  - Remaining backend endpoints (event details, ticket tiers/batches, checkout/payment, profile/my tickets) are under active development.
- **Open / undecided facts:** Exact backend endpoint URLs/payload schemas/error codes for login, signup, and PIN recovery; public multi-event catalog/home (if any); fee/refund policies; production hosting target.

## Brand Commitments

- **Brand name:** Ingresso Livre (visual brand icon at `src/app/favicon.ico` and `public/brand-icon.png`).
- **Standing visual commitment (canon, dark monochrome):** **Monocromo Puro** — deep obsidian dark theme (`#09090b` canvas, `#121215` surface, `#fafafa` high-contrast primary actions, recessed `#0a0a0d` inputs, Inter tabular typography) executed at **Sympla / Shotgun + Stripe Checkout / Linear / Vercel** craft bar so the brand icon feels native and every event's artwork stands out without color collision.

## Evidence on Hand

- Greenfield repository with no existing UI code, real event catalog, brand assets, copy, or pricing data yet.
- **Do not fabricate:** Real event names, dates, venues, ticket prices, fees, sales counts, testimonials, or legal/refund policies without user confirmation.

## Product Principles

1. **Link-first entry:** The shared event link is the primary doorway — land the buyer directly on the referenced event with immediate clarity.
2. **Low-friction customer journey:** Prioritize simplicity and clear next actions across event review, login, and ticket purchase.
3. **Incremental API readiness:** Build against the existing login API first and keep data boundaries clean so upcoming backend endpoints plug in cleanly as they ship.
4. **No invented product facts:** Keep undecided business rules, brand details, and event data explicitly placeholder/open until confirmed.
