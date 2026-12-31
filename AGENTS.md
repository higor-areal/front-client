# AGENTS.md — Ingresso Livre (`front-client`)

Guia de trabalho, regras obrigatórias, testes e contrato de API para agentes atuando neste repositório.

---

## 1. Sobre o projeto

- **Produto:** `front-client` — site do cliente (página de evento, escolha de ingressos, login/cadastro/recuperação de PIN, checkout e perfil/meus ingressos) da **Ingresso Livre**.
- **Stack:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`), CSS Modules + tokens globais em `src/app/globals.css`, deploy em **Cloudflare Workers** via `@opennextjs/cloudflare`.
- **Idioma:** Toda a interface, mensagens de erro, microcopy e commits em **português do Brasil (pt-BR)**.

---

## 2. Referência de Backend e Contrato de API

A fonte da verdade do backend está em `/Users/higor/proj_ingresso_livre`:

- **Exemplos executáveis (`.http`):** `/Users/higor/proj_ingresso_livre/http/customers/` (`catalog.http`, `signup_challenges.http`, `signup.http`, `sessions.http`, `devices.http`, `pin_resets.http`, `tickets.http`, `guest_notices.http`, `orders.http`)
- **Documentação geral:** `/Users/higor/proj_ingresso_livre/docs/frontend.md` e `/Users/higor/proj_ingresso_livre/fluxos.md`. Resumo local em [CONTRATO-DADOS.md](./CONTRATO-DADOS.md).

### Regras de integração

1. **Base URL:** `NEXT_PUBLIC_API_BASE_URL` (produção: `https://cliente-api.ingressolivre.com`).
2. **Cookies `HttpOnly` direto do navegador:**
   - Sempre usar `credentials: "include"` e `cache: "no-store"` nas chamadas de conta/sessão (`src/lib/customer-auth.ts`).
   - Os cookies `customer_device` e `customer_session` são gerenciados pela API (sem proxy BFF).
   - Nunca salvar token, PIN ou telefone cru em `localStorage`.
3. **Telefone brasileiro (9º dígito):**
   - `toE164Br()` em `src/lib/phone.ts` normaliza celulares BR de 10 dígitos inserindo o `9` após o DDD automaticamente (`(92) 9123-4567` → `+5592991234567`), quando o primeiro dígito após o DDD está entre 6 e 9. A API mantém os fixos de 2 a 5 sem alteração.
4. **Pré-verificação de sessão na tela do evento:**
   - `preloadSession()` em `src/lib/customer-auth.ts` verifica a sessão em background já na abertura de `/evento/[slug]` (`EventProfileButton` e `TicketLauncher`), para o clique no perfil ou em **Continuar** rotear direto para `/perfil`, `/checkout` ou `/entrar` sem passar pela tela errada.
5. **Conta, ingressos e avisos** (`src/lib/account-api.ts` e `src/lib/tickets.ts`):
   - A opção `auth` já inclui os ingressos e convites. O perfil agrupa por `event.event_id`, deduplica por `ticket_id` e respeita `period` e `next_cursor` da API. Reiniciar a paginação ao trocar de aba.
   - Consultar o ingresso e pré-carregar os vizinhos no carrossel, mantendo a conta, a lista de ingressos por aba, os avisos, os detalhes e os QRs carregados em cache apenas em memória JS por 10 minutos (desaparecendo ao atualizar a página, sem persistir em `localStorage`/`sessionStorage`, limpando ao sair ou em `401`). Solicitar `GET /customers/tickets/{ticket_id}/qr` somente em evento `published` com ingresso `valid` ou `refund_requested`. Renderizar `qr` em modo byte. Em `404 ticket_qr_not_found`, invalidar o cache e reler a situação. Em `503 ticket_qr_unavailable`, manter o ingresso visível e permitir nova tentativa.
   - Mostrar um convite de Lista free por vez sempre na tela de perfil (`/perfil`), abrindo o modal automaticamente assim que entrar na conta (sem botão intermediário para clicar), sem confirmar a leitura ao listar e sem sobrepor o QR. Links de convite (`/perfil`, `/convite`, `/convite/[slug]`) levam ao login quando deslogado e retornam direto ao `/perfil`. Ao escolher “Ver ingressos”, “Vou perder esse” ou fechar o convite, enviar ao `PUT /customers/guest-notices/{guest_invite_id}/seen` o texto original de `entry_deadline_at`, preservando fuso e microssegundos. Dispensar o aviso mantém os ingressos na conta.
6. **Checkout:** `/orders` só está disponível no backend local. Manter o catálogo real em modo de consulta enquanto os pagamentos estiverem indisponíveis. O checkout de exemplo não deve gerar ingressos reais.

---

## 3. Regras obrigatórias de navegação "Voltar" (`navigateBack`)

**Nunca chame `window.history.back()` diretamente em componentes ou páginas.**

- **Por quê:** `window.history.length` mede o tamanho total da pilha da aba, e **não** se existe uma entrada navegável atrás da posição atual. Após F5, `window.location.replace`, acesso direto em aba existente ou troca de modo mobile no DevTools, `window.history.length > 1` continua verdadeiro, mas `window.history.back()` vira um *no-op* — deixando o botão morto se houver `return` antes do fallback.
- **Como fazer sempre:**
  - Use `BackLink` (`src/components/site/BackLink.tsx`), `AuthShell` (`src/components/AuthShell.tsx`) ou chame `navigateBack(router, fallbackHref)` de `src/lib/navigation.ts`.
  - `navigateBack` verifica `window.history.length <= 1` (vai direto ao `fallbackHref`); caso contrário registra listeners de `popstate` e `pagehide`, chama `window.history.back()` e agenda uma checagem de `220ms`: se a URL mudar (ou `pagehide` disparar), cancela o fallback; se a URL permanecer igual, executa `router.push(fallbackHref)` automaticamente.
  - Nunca condicionar o Voltar a `document.referrer` (quebra em navegação SPA do Next.js).
  - **Pós-login (`/perfil` e `/checkout`):** enquanto o cliente está dentro do fluxo de login/cadastro, o Voltar recua página a página normalmente; após concluir login/cadastro/recuperação de PIN, `markAuthDone()` registra a origem do evento (`saveLastEventPath` em `EventProfileButton`) e `BackLink` (`skipAuthHistory`) retorna direto ao evento sem voltar para telas de login.
- **Guardrail automático:** `tests/navigation.test.mjs` falha o build se qualquer arquivo em `src/` fora de `src/lib/navigation.ts` chamar `history.back()` diretamente ou usar `document.referrer` em `BackLink`/`AuthShell`.

---

## 4. Design System, Mobile/iOS e Interações

- **Design System:** **Monocromo Puro** (ver [DESIGN.md](./DESIGN.md) e `.agent/skills/impeccable/SKILL.md`).
- **Fontes locais:** Inter em `src/app/fonts/` via `next/font/local` (nunca depender do Google Fonts no build).
- **Zero zoom no iOS Safari:** todo `<input>`, `<textarea>` e `<select>` deve ter `font-size >= 16px` (`1rem`).
- **Sem barras de rolagem visíveis:** `src/app/globals.css` oculta scrollbars com `overflow-x: clip` (preservando `position: sticky`).
- **Feedback táctil:** `:active { transform: scale(0.96) }` global + `shake()` em erros e `pop()` em confirmações (`src/lib/feedback.ts`).

---

## 5. Testes obrigatórios e Validação (CI)

Antes de concluir qualquer alteração ou abrir deploy, **é obrigatório** rodar e passar:

1. **`npm test`** — executa a suíte `tests/*.test.mjs` (comportamento de `navigateBack`, guarda arquitetural contra `history.back()` direto, normalização de telefone BR, paginação, estados de ingresso, QR e avisos). **Obrigatório no CI (`.github/workflows/deploy.yml`)**: o deploy no Cloudflare Workers é bloqueado se falhar.
2. **`npm run typecheck`** — `tsc --noEmit` (também obrigatório no CI).
3. **`npm run build`** (ou `npm run build:cf`) — garante compilação e geração de rotas sem erros.
