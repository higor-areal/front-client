---
name: Ingresso Livre
description: Pure monochrome dark obsidian ticketing interface engineered for link-first event entry and step-by-step authentication.
colors:
  accent-primary: "#fafafa"
  accent-ink: "#09090b"
  accent-hover: "#e4e4e7"
  accent-active: "#d4d4d8"
  bg-canvas: "#09090b"
  bg-nav: "#0c0c0f"
  bg-surface: "#121215"
  bg-input: "#0a0a0d"
  bg-subtle: "#1c1c21"
  bg-hover: "#18181c"
  ink-primary: "#fafafa"
  ink-secondary: "#a1a1aa"
  ink-muted: "#8e8e98"
  border-subtle: "#222228"
  border-default: "#2e2e36"
  border-strong: "#4a4a55"
  state-error: "#f87171"
  state-error-ink: "#fecaca"
  state-error-bg: "rgba(239, 68, 68, 0.12)"
  state-error-border: "rgba(248, 113, 113, 0.35)"
  state-success: "#4ade80"
  state-success-ink: "#bbf7d0"
  state-success-bg: "rgba(34, 197, 94, 0.12)"
  state-success-border: "rgba(74, 222, 128, 0.32)"
  state-warning: "#fbbf24"
  state-warning-bg: "rgba(245, 158, 11, 0.12)"
  state-warning-border: "rgba(251, 191, 36, 0.32)"
typography:
  headline:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  code-digit:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: '"tnum"'
  brand:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.02em"
  input:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: '"tnum"'
  body:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.45
  caption:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.45
  tag:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  pill: "999px"
spacing:
  2xs: "4px"
  xs: "8px"
  sm: "10px"
  md: "12px"
  base: "16px"
  lg: "18px"
  xl: "20px"
  2xl: "22px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.md}"
    height: "48px"
    width: "100%"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-primary-active:
    backgroundColor: "{colors.accent-active}"
  button-oauth:
    backgroundColor: "{colors.bg-hover}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    height: "46px"
    width: "100%"
  button-oauth-hover:
    backgroundColor: "{colors.bg-subtle}"
  button-secondary:
    backgroundColor: "{colors.bg-hover}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    height: "44px"
    width: "100%"
  button-secondary-hover:
    backgroundColor: "{colors.bg-subtle}"
  input-text:
    backgroundColor: "{colors.bg-input}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.input}"
    rounded: "{rounded.md}"
    height: "46px"
    padding: "0 14px"
  input-text-error:
    backgroundColor: "{colors.state-error-bg}"
  code-cell:
    backgroundColor: "{colors.bg-input}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.code-digit}"
    rounded: "{rounded.md}"
    height: "52px"
  code-cell-compact:
    height: "50px"
  code-cell-error:
    backgroundColor: "{colors.state-error-bg}"
  code-cell-disabled:
    backgroundColor: "{colors.bg-subtle}"
    textColor: "{colors.ink-muted}"
  contact-chip:
    backgroundColor: "{colors.bg-input}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "10px 13px"
  step-bar:
    backgroundColor: "{colors.border-subtle}"
    rounded: "{rounded.pill}"
    width: "22px"
    height: "4px"
  step-bar-active:
    backgroundColor: "{colors.accent-primary}"
  segmented-track:
    backgroundColor: "{colors.bg-input}"
    rounded: "{rounded.md}"
    padding: "4px"
  segmented-thumb:
    backgroundColor: "{colors.bg-subtle}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    height: "36px"
  auth-stack:
    width: "360px"
  event-pill:
    backgroundColor: "{colors.bg-surface}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  top-bar:
    height: "56px"
    padding: "0 24px"
  alert-error:
    backgroundColor: "{colors.state-error-bg}"
    textColor: "{colors.state-error-ink}"
    rounded: "{rounded.md}"
    padding: "11px 13px"
  alert-success:
    backgroundColor: "{colors.state-success-bg}"
    textColor: "{colors.state-success-ink}"
    rounded: "{rounded.md}"
    padding: "13px 14px"
---

# Design System: Ingresso Livre

## Overview

**Creative North Star: "Monocromo Puro"**

Ingresso Livre is a customer-facing ticketing storefront crafted at the precision bar of Sympla, Shotgun, Stripe Checkout, Linear, and Vercel. Buyers land directly from shared event links ready to inspect tickets and complete purchase; the dark obsidian stage acts like a calm, high-contrast nocturnal box office where the interface stays strictly achromatic so the Ingresso Livre brand icon feels native and every event's artwork stands out without chromatic collision.

The visual world layers tight charcoal elevation steps (`#09090b` canvas, `#0c0c0f` navigation, `#121215` working cards, `#0a0a0d` recessed input wells) separated by crisp `1px` graphite hairlines (`#222228`, `#2e2e36`, `#4a4a55`), anchored by pure white (`#fafafa`) primary actions with obsidian ink (`#09090b`). Authentication flows across focused, single-responsibility step routes (`/entrar`, `/entrar/pin`, `/cadastro/verificar`, `/cadastro/nome`, `/cadastro/pin`, `/recuperar-pin`), explicitly refusing cluttered all-in-one auth modals, decorative brand accents, neon dark-mode glows, and premature billing questions before checkout.

**Key Characteristics:**
- Open obsidian canvas (`#09090b`) with borderless centered `360px` step column — zero outer auth cards or full-width bordered navbars.
- Pure white primary actions (`#fafafa`) paired with obsidian ink (`#09090b`) so every screen carries one unmistakable focal point without chromatic noise.
- Crisp charcoal controls (`#121215`) framed by `1px` graphite hairlines (`#222228`, `#2e2e36`, `#4a4a55`) and monochrome white focus rings (`rgba(250, 250, 250, 0.16)`).
- Tabular Inter typography so Brazilian phone numbers (`+55`), 4-digit PINs, 6-digit verification codes, and ticket totals align without jitter.
- Centered `40×40px` framed Ingresso Livre icon, single-line event pill (`Festival Horizonte · 2 ingressos`), quiet corner back navigation, and hairline step bars (`24×3px`).

## Colors

An achromatic dark obsidian-to-white tonal architecture where chromatic color appears strictly in translucent semantic state banners and third-party OAuth marks.

### Primary
- **Pure White Action** (`#fafafa` / `--accent-primary`): Primary CTA button fills, inverted event monogram badge fill, active step progress pills, inline action links (`.textBtn`, `.contactChipAction`, `.resendBtn`), active input focus borders, and global `:focus-visible` outlines.
- **Obsidian Ink** (`#09090b` / `--accent-ink`): High-contrast text placed on `--accent-primary` surfaces (primary button labels and event monogram codes).
- **Silver Hover** (`#e4e4e7` / `--accent-hover`): Hover fill for primary buttons and hover ink for inline action links.
- **Zinc Pressed** (`#d4d4d8` / `--accent-active`): Active press state for primary buttons.

### Neutral
- **Obsidian Canvas** (`#09090b` / `--bg-canvas`): Full-viewport page ground and browser viewport `themeColor`.
- **Nocturne Bar** (`#0c0c0f` / `--bg-nav`): Fixed top navigation bar sitting one step above the canvas.
- **Charcoal Surface** (`#121215` / `--bg-surface`): Elevated primary task containers (`.card` and `.eventStrip`).
- **Recessed Well** (`#0a0a0d` / `--bg-input`): Sunken fill for text input shells, 4/6-digit code cells, segmented channel tracks, and flat `ContactChip` summaries.
- **Slate Elevated** (`#1c1c21` / `--bg-subtle`): Active segmented-control thumb, top-bar back button hover fill, `Exemplo` tag pill fill, hover wash for Google/secondary buttons, and disabled code cell fill.
- **Graphite Control** (`#18181c` / `--bg-hover`): Resting background fill for secondary outlined actions (`.googleBtn` and `.secondaryBtn`).
- **Chalk White** (`#fafafa` / `--ink-primary`): Headings, body values, form labels, input text, active segmented buttons, carets, and selection foreground.
- **Ash Zinc** (`#a1a1aa` / `--ink-secondary`): Subtitles, metadata lines, inactive segmented buttons, `+55` phone prefix, back links, and muted utility buttons.
- **Smoke Gray** (`#8e8e98` / `--ink-muted`, aliased as `--ink-placeholder`): Input placeholders, `ou` divider copy, and disabled control text.
- **Hairline Dim** (`#222228` / `--border-subtle`): Container edges (`.nav`, `.card`, `.eventStrip`, `.contactChip`, `.segmented`, `.exampleTag`), inactive step bars, `+55` prefix separator, horizontal dividers, `.metaList` rules, and disabled control borders.
- **Hairline Default** (`#2e2e36` / `--border-default`): Resting interactive borders on text inputs, 4/6-digit code cells, Google and secondary buttons, the `30×30px` brand icon frame, and scrollbar thumbs.
- **Hairline Strong** (`#4a4a55` / `--border-strong`): Hover borders on inputs, code cells, and outlined buttons, plus filled code cell borders.

### Semantic States
- **Coral Error** (`#f87171` / `--state-error`), **Blush Error Ink** (`#fecaca` / `--state-error-ink`), **Crimson Glass** (`rgba(239, 68, 68, 0.12)` / `--state-error-bg`), **Coral Border** (`rgba(248, 113, 113, 0.35)` / `--state-error-border`): Field validation copy, invalid input and code cell fills/borders, error alert banners (paired with `rgba(248, 113, 113, 0.22)` `--state-error-ring` focus halos).
- **Mint Success** (`#4ade80` / `--state-success`), **Pastel Mint Ink** (`#bbf7d0` / `--state-success-ink`), **Emerald Glass** (`rgba(34, 197, 94, 0.12)` / `--state-success-bg`), **Mint Border** (`rgba(74, 222, 128, 0.32)` / `--state-success-border`): Confirmation icons and success status banners in `AuthSuccessPanel`.
- **Amber Warning** (`#fbbf24` / `--state-warning`), **Amber Glass** (`rgba(245, 158, 11, 0.12)` / `--state-warning-bg`), **Amber Border** (`rgba(251, 191, 36, 0.32)` / `--state-warning-border`): Dark-surface warning tokens staged on `:root` in `globals.css` for upcoming checkout or reservation notices; not yet consumed on auth routes.

### Named Rules
**The Pure Monochrome Authority Rule.** Reserve color strictly for semantic feedback (error, success, warning), third-party OAuth logos, and event artwork. Every chrome surface, hairline, typography step, and primary CTA stays strictly achromatic (`#09090b` to `#fafafa`). Audit test: hide event imagery and OAuth marks and verify the entire chrome reads in pure neutral grayscale.

**The Recessed Well Rule.** Interactive entry surfaces (`.inputShell`, `CodeInput` cells, `.segmented` tracks, and `.contactChip`) step darker (`#0a0a0d`) than their host `.card` (`#121215`) so buyers read inputs as recessed slots carved into the card rather than floating boxes competing with primary buttons.

## Typography

**UI & Numeral Font:** Inter (loaded via `next/font/google` in weights `400`, `500`, `600`, and `700` with `display: "swap"`), falling back to `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`. Inter's balanced x-height and crisp tabular numerals keep Portuguese copy, `+55` phone masks, 4-digit PINs, 6-digit OTPs, step counters, and currency totals razor-sharp on dark backgrounds with antialiasing enabled.

### Hierarchy
- **Headline** (`700`, `1.5rem` / `24px` desktop and `1.375rem` / `22px` at `<= 520px`, `1.2` line-height, `-0.025em` tracking): Single-step card title (`Entre ou crie sua conta`, `Digite seu PIN`, `Confirme seu WhatsApp`).
- **Code Digit** (`600`, `1.375rem` / `22px` desktop; at `<= 480px`, `1.5rem` / `24px` for 4-digit PIN and `1.375rem` / `22px` for 6-digit compact OTP, `1` line-height, `tabular-nums`): Centered numeric slots inside `CodeInput`.
- **Brand** (`700`, `1rem` / `16px`, `1.5` line-height, `-0.02em` tracking): `Ingresso Livre` wordmark paired beside the `30×30px` brand icon in `.nav`.
- **Input & Primary CTA** (`400` for inputs / `600` for primary CTA, `0.9375rem` / `15px`, `1.5` line-height, `tabular-nums` on inputs): Active text input values and full-width white submission labels.
- **Body** (`400` prose / `500–600` interactive, `0.875rem` / `14px`, `1.5` line-height): Card subtitles, `.contactChipText`, top-bar back trigger, event title, `+55` prefix, success alerts, and Google/secondary button labels.
- **Label & Control** (`600`, `0.8125rem` / `13px`, `1.45` line-height): Field labels, segmented switch buttons, `.inlineBack` triggers, `.resendRow`/`.resendBtn`, event total stats, metadata rows, and error alerts.
- **Caption & Meta** (`500–600`, `0.75rem` / `12px`, `1.4–1.45` line-height): Field validation errors, `.stepLabel` (`1/3`), `.contactChipAction`, inline `.textBtn` actions (`Mostrar`, `Esqueci meu PIN`), `ou` divider, event date/venue line, and inverted event monogram (`700`, `0.04em` tracking).
- **Tag** (`600`, `0.6875rem` / `11px`, `1.4` line-height): Compact status pills such as `Exemplo` on preview event strips.

### Named Rules
**The Tabular Precision Rule.** Apply `font-variant-numeric: tabular-nums` to every numeric input, `+55` phone prefix, 4/6-digit `CodeInput` cell, `ContactChip` value, step tracker counter (`1/3`), resend countdown (`Reenviar em 30s`), reservation stat, and confirmation value so digits never shift width during live entry or ticking timers.

## Layout

The application shell is a full-height flex column (`min-height: 100dvh`) pairing a borderless `56px` utility top bar (`.topBar` — corner `← Voltar` link/button and optional `24×3px` step progress bars) with an open-canvas centered column (`.stack`, `max-width: 360px`) directly over `#09090b`. No outer auth card box or full-width bordered navbar wraps the flow. Centered above each step heading sit the `40×40px` Ingresso Livre brand icon and an optional single-line `.eventLine` pill when arriving via `?event=...`. Multi-step routes (`/entrar` -> `/entrar/pin` or `/cadastro/verificar` -> `/cadastro/nome` -> `/cadastro/pin` or `/recuperar-pin`) maintain steady horizontal and vertical rhythm across both desktop and mobile (`<= 520px`).

**Observed Breakpoints:**
- `max-width: 520px` (`mobile-shell`): `.nav` compacts from `64px` (`0 32px` padding) to `56px` (`0 16px` padding); `.main` switches to `justify-content: flex-start` with `18px 16px 32px` padding and `12px` gap; `.card` tightens from `32px` padding (`16px` radius) to `24px 20px` (`12px` radius); `.heading` steps from `1.5rem` to `1.375rem`; `.eventStrip` tightens to `12px 14px`, shrinks `.eventBadge` from `42px` to `36px`, and wraps `.eventRight` into a full-width row beneath a `1px solid #222228` divider.
- `max-width: 480px` (`mobile-code`): 6-digit `.grid6` gap tightens from `8px` to `6px`; 4-digit `.cell` grows from `52px` to `54px` (`1.5rem` numerals) while 6-digit `.cellCompact` adjusts from `50px` to `48px` (`1.375rem` numerals) so six slots fit cleanly without overflow on `360px–390px` screens.

**Spacing Rhythm:** Compact functional increments — `4px` (segmented track inset), `5px` (step progress bar gap), `7px` (label-to-input field gap), `8px` (6-digit code grid gap, button icon gap, meta list row gap), `10px` (4-digit code grid gap, OAuth icon gap, step tracker gap), `12px` (event strip internal gap, card top-row gap, divider gap), `16px` (event-to-card stack gap, mobile gutters, resend row top margin), `18px` (form stack gap, divider vertical margin), `20px` (card top-row, contact chip, and segmented control bottom margin), `22px` (subtitle bottom margin), and `32px` (desktop card padding and desktop nav horizontal padding).

## Elevation & Depth

On `#09090b`, depth comes first from tonal separation (`#09090b` canvas -> `#0c0c0f` nav -> `#121215` surface, with `#0a0a0d` recessed wells and `#1c1c21` active thumbs) and `1px` graphite borders (`#222228`, `#2e2e36`, `#4a4a55`). True black ambient shadows lift only the primary card, sibling event strip, and active segmented thumb; internal chips (`.contactChip`), buttons, and alerts stay flat with zero nested shadow.

**Shadow Vocabulary:**
- **Micro Lift (`--shadow-xs`):** `0 1px 2px rgba(0, 0, 0, 0.35)` — grounds the sibling `.eventStrip` and the elevated `#1c1c21` thumb inside the recessed segmented track.
- **Card Ambient (`--shadow-card`):** `0 20px 48px -8px rgba(0, 0, 0, 0.52), 0 4px 12px -2px rgba(0, 0, 0, 0.32)` — floats the centered `440px` `#121215` step card subtly above the `#09090b` canvas.
- **Accent Focus Ring:** `0 0 0 3px rgba(250, 250, 250, 0.16)` (`--accent-ring`) — crisp soft white halo around focused `.inputShell` and `CodeInput` cells alongside a `1px solid #fafafa` border; standalone controls use `:focus-visible` with `outline: 2px solid #fafafa` and `2px` offset.
- **Error Focus Ring:** `0 0 0 3px rgba(248, 113, 113, 0.22)` (`--state-error-ring`) — replaces the white halo when focusing an invalid input shell or code cell.

### Named Rules
**The Hairline-Over-Glow Rule.** Never add luminous colored drop shadows or outer glows around dark-mode cards or buttons. Define surface edges with `1px` graphite hairlines (`#222228` for containers, `#2e2e36` for interactive controls) and reserve translucent focus rings (`rgba(250, 250, 250, 0.16)`) strictly for active keyboard/input focus.

## Shapes

Corner radii step cleanly from compact badges up to outer cards:
- **Small (`8px` / `--radius-sm`):** `30×30px` Ingresso Livre brand icon frame (`.brandIconImg`), `42px`/`36px` event monogram badge (`.eventBadge`), top-bar ghost button (`.navBack`), and segmented control slider/buttons (`.segmentSlider`, `.segmentBtn`).
- **Medium (`10px` / `--radius-md`):** All core form and action surfaces — `.inputShell`, `CodeInput` cells, `.contactChip`, `.segmented` track, `.primaryBtn`, `.googleBtn`, `.secondaryBtn`, `.alertError`, and `.alertSuccess`.
- **Large (`12px` / `--radius-lg`):** Compact sibling containers (`.eventStrip`) and mobile `.card` at `<= 520px`.
- **Extra-Large (`16px` / `--radius-xl`):** Desktop authentication `.card` container.
- **Pill (`999px`):** Step tracker progress bars (`.stepBar`, `22×4px`) and status tags (`.exampleTag`).

**Brand Mark & Iconography:** The top bar displays the official raster Ingresso Livre brand icon (`/brand-icon.png`, `30×30px`, `8px` radius, `1px solid #2e2e36`). All functional UI icons (`ArrowLeftIcon`, `EyeIcon`, `EyeOffIcon`, `AlertCircleIcon`, `CheckCircleIcon`, `SpinnerIcon`) are inline SVGs on a `24×24` viewBox using `currentColor`, `fill="none"`, `1.8–2.2` stroke width, and round caps/joins. Only `GoogleLogoIcon` carries multi-color filled brand paths.

## Components

### Primary Button
Full-width pure white submit button carrying unmistakable contrast against the `#121215` charcoal card.
- **Anatomy & Tokens:** `100%` width, `48px` height, `10px` radius (`--radius-md`), `#fafafa` fill, `#09090b` label (`0.9375rem`, weight `600`), `8px` gap for leading `16px` `SpinnerIcon`.
- **States:** Hover shifts fill to `#e4e4e7` (`150ms` `--ease-out-expo`); active shifts to `#d4d4d8` with `translateY(1px)`; disabled drops to `0.65` opacity with `not-allowed` cursor; `:focus-visible` draws a `2px solid #fafafa` outline with `2px` offset.

### Google OAuth & Secondary Buttons
Dark graphite outlined buttons for third-party Google sign-in and post-flow fallback actions.
- **Anatomy & Tokens:** `100%` width, `46px` height (`.googleBtn`) or `44px` height (`.secondaryBtn`), `10px` radius, `#18181c` (`--bg-hover`) fill, `1px solid #2e2e36` (`--border-default`), `#fafafa` label (`0.875rem`, weight `600`), `10px` gap for `18px` `GoogleLogoIcon` (or `8px` in `.secondaryBtn`).
- **States:** Hover elevates fill to `#1c1c21` (`--bg-subtle`) and border to `#4a4a55` (`--border-strong`); disabled drops `.googleBtn` to `0.65` opacity or shifts `.secondaryBtn` to `#8e8e98` ink with `#222228` border. Inline utility triggers (`.textBtn`, `.resendBtn`) use transparent fills, `#fafafa` semibold ink (`#e4e4e7` + underline on hover), or `#a1a1aa` muted ink (`.textBtnMuted` for PIN visibility toggle, shifting to `#fafafa` on hover).

### Segmented Channel Switch
Recessed two-option toggle on `/entrar` allowing instant switching between `WhatsApp` (default) and `E-mail`.
- **Anatomy & Tokens:** Two-column CSS grid inside a `#0a0a0d` (`--bg-input`) track (`10px` radius, `1px solid #222228`, `4px` padding, `margin-bottom: 20px`). Each button is `36px` tall (`8px` radius) with `0.8125rem` semibold text (`#a1a1aa` inactive, `#fafafa` active). A pointer-inert `#1c1c21` (`--bg-subtle`) thumb (`8px` radius, `--shadow-xs`, `width: calc(50% - 4px)`) slides via `translateX(100%)` over `200ms` `--ease-out-expo`.
- **States:** Inactive hover brightens label text to `#fafafa`; `aria-pressed` communicates active state; motion collapses under `prefers-reduced-motion: reduce`.

### WhatsApp / Text Input
Recessed single-line input shell supporting live Brazilian `+55` phone formatting, e-mail entry, and full-name input (`/cadastro/nome`).
- **Anatomy & Tokens:** `46px` height, `10px` radius, `#0a0a0d` (`--bg-input`) fill, `1px solid #2e2e36` (`--border-default`). Optional `.prefix` (`+55`) adds `0 12px 0 14px` padding, `0.875rem` semibold tabular `#a1a1aa` text, and a `1px solid #222228` right divider. Inner `<input>` uses `0 14px` padding, `0.9375rem` tabular `#fafafa` ink, `#fafafa` caret, and `#8e8e98` placeholder.
- **States:** Hover brightens border to `#4a4a55`; `:focus-within` sets border to `#fafafa` and adds `0 0 0 3px rgba(250, 250, 250, 0.16)`; error sets `#f87171` border, `rgba(239, 68, 68, 0.12)` fill, and `0 0 0 3px rgba(248, 113, 113, 0.22)` focus halo paired with a `0.75rem` `#f87171` message below; disabled mutes text to `#8e8e98`.

### 4-Digit & 6-Digit CodeInput
Unified numeric slot array powering 4-digit fixed PIN steps (`/entrar/pin`, `/cadastro/pin`, `/recuperar-pin`) and 6-digit OTP verification steps (`/cadastro/verificar`, `/recuperar-pin`).
- **Anatomy & Tokens:** Equal-column CSS grid — 4-digit `.grid4` (`repeat(4, minmax(0, 1fr))`, `10px` gap, `52px` desktop / `54px` mobile `<= 480px`, `1.375rem` / `1.5rem` mobile) or 6-digit `.grid6` (`repeat(6, minmax(0, 1fr))`, `8px` desktop / `6px` mobile gap, `50px` `.cellCompact` desktop / `48px` mobile, `1.375rem`). Cells use `10px` radius, `#0a0a0d` fill, `1px solid #2e2e36`, centered weight `600` tabular `#fafafa` numerals, full-code paste distribution, arrow navigation, backspace retreat, and optional `masked` password mode.
- **States:** Hover and filled (`.cellFilled`) brighten border to `#4a4a55`; focus sets `#fafafa` border and `0 0 0 3px rgba(250, 250, 250, 0.16)` halo; error switches to `#f87171` border, `rgba(239, 68, 68, 0.12)` fill, and coral focus halo; disabled uses `#1c1c21` fill, `#8e8e98` ink, and `#222228` border.

### ContactChip
Flat, recessed summary strip inside follow-up step cards displaying the buyer's confirmed WhatsApp or e-mail with a single edit link.
- **Anatomy & Tokens:** Flex row (`justify-content: space-between`, `12px` gap), `10px 13px` padding, `10px` radius, `#0a0a0d` (`--bg-input`) fill, `1px solid #222228` (`--border-subtle`), `margin-bottom: 20px`, zero nested shadow. Left `.contactChipText` renders truncated `0.875rem` semibold tabular `#fafafa`; right `.contactChipAction` renders `0.75rem` semibold `#fafafa` (`Trocar` or `Corrigir`), hovering to `#e4e4e7` with underline.

### AuthShell Step Tracker & Top Row
Compact card header row anchoring back navigation on the left and linear step pills on the right during multi-step registration and PIN recovery.
- **Anatomy & Tokens:** `.cardTopRow` sits inside `.card` (`margin-bottom: 20px`) with `.inlineBack` (`14px` `ArrowLeftIcon` + `0.8125rem` semibold `#a1a1aa` text, shifting to `#fafafa` on hover) and right-aligned `.stepTracker` (`10px` gap). Progress bars render `22×4px` pills (`999px` radius, `5px` gap) in `#222228` inactive and `#fafafa` active (`200ms` `--ease-out-expo`), paired with a `0.75rem` semibold tabular `#a1a1aa` fraction (`1/3`, `2/3`, `3/3`).

### Event Context Strip
Compact link-aware summary container pinned directly above the auth card whenever the buyer arrived from an event link (`?event=...`).
- **Anatomy & Tokens:** `100%` width up to `440px`, `12px` radius (`--radius-lg`), `#121215` fill, `1px solid #222228`, `13px 16px` padding (`12px 14px` at `<= 520px`), `--shadow-xs`. Pairs an inverted `42×42px` (`36×36px` mobile) `#fafafa` monogram square (`8px` radius, `#09090b` `0.75rem` bold uppercase text) with truncated `#fafafa` event title, optional `Exemplo` pill (`#1c1c21` fill, `1px solid #222228`, `999px` radius), `#a1a1aa` date/venue caption, and right-aligned tabular total/ticket count.

### Top Navigation Bar & Authentication Card
Restrained nocturnal header (`#0c0c0f`) paired with the centered `440px` step container (`#121215`).
- **Anatomy & Tokens:** `.nav` is `64px` tall (`56px` at `<= 520px`), `#0c0c0f` fill, `1px solid #222228` bottom border, `0 32px` padding (`0 16px` mobile), pairing the `30×30px` framed `/brand-icon.png` icon and `Ingresso Livre` wordmark with an optional `.navBack` button (`#a1a1aa` -> `#fafafa` on `#1c1c21` hover). `.card` caps at `440px`, uses `16px` radius (`12px` mobile), `#121215` fill, `1px solid #222228`, `32px` padding (`24px 20px` mobile), and `--shadow-card`. Post-auth preview summaries render `.metaList` (`1px solid #222228` top/bottom borders, `12px 0` padding, `8px` row gap).

### Inline Status Alerts
Translucent semantic glass banners rendered inside `.card` for validation failures, API errors, and confirmation states.
- **Anatomy & Tokens:** Flex row (`9px–10px` gap), `10px` radius, `1px` translucent border. `.alertError` uses `11px 13px` padding, `rgba(239, 68, 68, 0.12)` fill, `rgba(248, 113, 113, 0.35)` border, `#f87171` `AlertCircleIcon`, and `#fecaca` `0.8125rem` text (`role="alert"`). `.alertSuccess` uses `13px 14px` padding, `rgba(34, 197, 94, 0.12)` fill, `rgba(74, 222, 128, 0.32)` border, `#4ade80` `CheckCircleIcon`, and `#bbf7d0` `0.875rem` text (`role="status"`).

## Do's and Don'ts

### Do:
- **Do** preserve the Monocromo Puro tonal stack (`#09090b` canvas, `#0c0c0f` nav, `#121215` card surface, `#0a0a0d` recessed input wells) separated by `1px` graphite borders (`#222228` / `#2e2e36` / `#4a4a55`).
- **Do** use `#fafafa` (`--accent-primary`) with `#09090b` (`--accent-ink`) for primary submit buttons so every screen maintains high-contrast monochrome authority.
- **Do** keep `font-variant-numeric: tabular-nums` on `+55` phone fields, 4/6-digit `CodeInput` slots, `ContactChip` values, step counters, cooldown timers, ticket counts, and prices.
- **Do** keep multi-step auth screens focused on one task per route, anchoring buyer context with `ContactChip`, `stepProgress`, and the sibling `eventStrip` when `?event=...` is present.
- **Do** keep interactive controls at touch-safe heights (`44px–54px`) and honor `prefers-reduced-motion: reduce` across all transitions and animations.
- **Do** use inline rounded-stroke SVGs (`1.8–2.2` stroke width on a `24×24` viewBox) for UI iconography while keeping `/brand-icon.png` as the canonical Ingresso Livre top-bar mark.

### Don't:
- **Don't** introduce colored brand accents, gradients, or neon glows on chrome surfaces, buttons, or cards; let event artwork carry color.
- **Don't** place nested shadows on internal elements like `ContactChip`, inputs, alerts, or secondary buttons; keep them flat with hairline borders.
- **Don't** add decorative eyebrows, kickers, or promotional banners above step headings that push core inputs below the fold on `390×844` mobile screens.
- **Don't** request CPF or address during `/cadastro/*` steps; defer billing and personal details to checkout and profile.
- **Don't** use system emoji or raw glyph characters in place of inline SVG icons.
