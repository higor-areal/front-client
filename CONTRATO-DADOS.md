# Contrato de dados — Ingresso Livre (front do cliente)

Este documento lista **cada chamada** que as telas do site precisam, **o que a tela envia** e **o que a tela espera receber de volta**, campo por campo.

Legenda de situação de cada campo:

- ✅ **já vem** — a API atual já devolve e a tela já usa.
- ❌ **falta** — a tela já sabe mostrar, mas a API não devolve; enquanto não vier, o bloco fica escondido.
- 🆕 **chamada nova** — a chamada inteira ainda não existe na API.
- ⚠️ **chega e não é usado** — vem da API mas nenhuma tela mostra.

Revisado duas vezes contra o código (`src/lib/*.ts`, `src/app/**`, `src/components/**`).

---

## 0. Regras gerais (valem para todas as chamadas)

| Assunto | Regra |
|---|---|
| Dinheiro | Sempre **inteiro em centavos**. `4400` = R$ 44,00. Nunca decimal, nunca string. |
| Datas e horas | Texto ISO 8601 **com fuso**: `2027-01-09T22:00:00-03:00` ou `2027-01-10T01:00:00Z`. A tela converte para o horário de São Paulo. |
| Telefone | Formato E.164 do Brasil: `+55` + DDD + número, só dígitos. Ex.: `+5511984213309` (10 ou 11 dígitos depois do `+55`). |
| CPF | **11 dígitos, sem pontos nem traço**. Ex.: `12345678909`. |
| PIN | **4 dígitos**. Ex.: `"4821"` (texto, para preservar zero à esquerda). |
| Código de verificação | **6 dígitos** enviados por WhatsApp. Ex.: `"093114"`. |
| Identificadores | Texto. O desafio de código tem formato `<prefixo>_<uuid>`, ex.: `sgn_0190d5a2-7c1e-7b8e-9f3a-2d4c5e6f7a8b`. |
| Nomes de campos | A API de eventos já usa `snake_case` (`starts_at`). **Todas as chamadas novas devem seguir `snake_case`** também (o front converte). |
| Erro | Toda falha devolve `{ code, message }`. `code` é fixo (a tela decide o texto e a ação por ele); `message` é opcional, em português, e só é mostrado quando o `code` não é conhecido. |
| Cliente logado | Chamadas marcadas com 🔒 precisam saber **qual cliente está logado** (a sessão aberta no login). Se a sessão não existir ou tiver expirado, devolver `code: "unauthorized"` — a tela manda o cliente para o login e depois o traz de volta. |

---

## 1. Página do evento — `/evento/[slug]`

### 1.1 `obterEvento` — dados completos do evento

**Quando:** ao abrir a página do evento (no servidor do site). Também é usada pelo checkout e deve ser usada pela faixa do evento nas telas de login (ver 3.10).
**Guardada por:** 60 segundos.

**Envia**

| Campo | Tipo | Obrigatório | Exemplo | Regra |
|---|---|---|---|---|
| `slug` | texto | sim | `"festival-horizonte-2027"` | Só letras, números, `-` e `_`, até 64 caracteres. É o que vem no link compartilhado. |

**Recebe — evento**

| Campo | Tipo | Obrig. | Situação | Exemplo | Onde aparece / regra |
|---|---|---|---|---|---|
| `slug` | texto | sim | ✅ | `"festival-horizonte-2027"` | Monta links (checkout, login, compartilhar). |
| `name` | texto | sim | ✅ | `"Festival Horizonte — Edição Noturna"` | Título grande sobre a capa, título da aba, prévia do WhatsApp, resumo do checkout. Até ~80 caracteres para não quebrar em 3+ linhas. |
| `description` | texto | sim | ✅ | `"Uma noite inteira de música…\n\nA casa abre às 22h…"` | Bloco **Detalhes**. Texto puro, **sem HTML/Markdown**. Cada parágrafo separado por **linha em branco** (`\n\n`). Recomendado até ~1.500 caracteres. |
| `starts_at` | data/hora | sim | ✅ | `"2027-01-09T22:00:00-03:00"` | Linha de data: "Sábado, 9 de janeiro de 2027"; horário "Às 22h" ou "Das 22h às 05h". |
| `ends_at` | data/hora | não | ✅ | `"2027-01-10T05:00:00-03:00"` | Se vier, mostra "Das 22h às 05h"; se não, "Às 22h". |
| `cover_url` | URL de imagem | não | ✅ | `"https://cdn…/capa.jpg"` | Capa de tela cheia. **Paisagem, mínimo 1920×1080**, assunto principal no centro (a tela corta topo e base). Sem ela, usa imagem padrão. Também vira a imagem da prévia no WhatsApp. |
| `cover_alt` | texto | não | ❌ | `"Banda no palco de um galpão iluminado"` | Descrição da capa para leitores de tela. |
| `age_rating` | texto | não | ❌ | `"18+"` | Etiqueta abaixo do título. Valores sugeridos: `"Livre"`, `"10+"`, `"12+"`, `"14+"`, `"16+"`, `"18+"`. |
| `price_from_cents` | inteiro (centavos) | não | ❌ | `4400` | "**R$ 44 / a partir**". Deve ser o **menor preço entre os lotes à venda agora**. Se não houver lote à venda, não enviar. |
| `fees_included` | booleano | não | ❌ | `true` | Se `true`, mostra "Taxas inclusas" ao lado do preço. Deve dizer se `price_from_cents` já soma a taxa. |
| `venue` | objeto | sim | ✅ | — | Ver tabela **local** abaixo. |
| `producer` | objeto ou `null` | não | ✅ (parcial) | — | Ver tabela **produtor** abaixo. Se `null`, o bloco Produtor some e a linha "Organizador" também. |
| `lineup` | lista | não | ❌ | — | Ver tabela **lineup** abaixo. Se vazia, o bloco some. |

**Recebe — `venue` (local)**

| Campo | Tipo | Obrig. | Situação | Exemplo | Onde aparece / regra |
|---|---|---|---|---|---|
| `name` | texto | sim | ✅ | `"Galpão Central"` | Linha do local, bloco Local, resumo do checkout. |
| `street` | texto | sim | ✅ | `"Av. Marquês de São Vicente"` | Endereço: "Av. Marquês de São Vicente, 1200, Barra Funda, São Paulo, SP". |
| `number` | texto | não | ✅ | `"1200"` | Junto da rua. |
| `complement` | texto | não | ✅ | `"Galpão 3"` | Depois do número, separado por " · ". |
| `neighborhood` | texto | não | ✅ | `"Barra Funda"` | No endereço. |
| `city` | texto | sim | ✅ | `"São Paulo"` | No endereço, prévia do WhatsApp, resumo do checkout. |
| `uf` | texto (2 letras) | sim | ✅ | `"SP"` | No endereço. |
| `cep` | texto | não | ⚠️ | `"01139-003"` | Não é mostrado hoje. |
| `maps_url` | URL | não | ✅ | `"https://www.google.com/maps/search/?api=1&query=…"` | Link "**Como chegar**" e clique no mapa (abre em nova aba). Sem ele, o link some. |
| `map_image_url` | URL de imagem | não | ✅ | `"https://cdn…/mapa.png"` | Imagem do mapa com pino no **centro**. Enviar mapa **claro e normal** (a tela escurece). Proporção ~16:7, mínimo **1280×560**, centrado no endereço. Sem ela, o mapa some. |
| `map_image_attribution` | texto | não | ❌ | `"© colaboradores do OpenStreetMap"` | Crédito no canto do mapa. **Obrigatório legalmente** quando o mapa vem do OpenStreetMap/Google/Mapbox. |

**Recebe — `producer` (produtor)**

| Campo | Tipo | Obrig. | Situação | Exemplo | Onde aparece / regra |
|---|---|---|---|---|---|
| `id` | texto | sim | ❌ (hoje o front usa `document` ou o nome) | `"prd_0190…"` | Identificador estável do produtor. |
| `display_name` | texto | sim | ✅ | `"Coletivo Horizonte"` | Nome no bloco Produtor e na linha "Organizador" do topo. |
| `instagram_handle` | texto | não | ❌ (hoje o front tira da URL) | `"coletivohorizonte"` | Mostrado como "@coletivohorizonte" abaixo do nome. Sem `@`. Se não vier, mostra "Produtor". |
| `instagram_url` | URL | não | ✅ | `"https://www.instagram.com/coletivohorizonte"` | Botão "**Seguir**" (abre em nova aba). Sem ele, o botão some. |
| `image_url` | URL de imagem | não | ✅ | `"https://cdn…/logo.png"` | Foto/logo **quadrada**, mínimo **120×120**. Sem ela, mostra as iniciais ("CH"). |
| `rating` | número de 0 a 5 | não | ❌ | `4.9` | Estrelas: "**4,9 ★**" (uma casa decimal). Média das avaliações do produtor. |
| `rating_count` | inteiro | não | ❌ | `312` | "312 avaliações" abaixo da nota. Se `rating` vier sem isto, mostra só "avaliações". |
| `events_count` | inteiro | não | ❌ | `14` | "14 eventos" (ou "1 evento"). Quantos eventos o produtor já realizou na plataforma. |
| `followers_count` | inteiro | não | ❌ | `12400` | "**+12,4 mil** seguidores" (formato compacto). De onde vem (Instagram ou seguidores na plataforma) é decisão do backend. |
| `document` | texto | não | ⚠️ (só usado como id provisório) | `"12345678000190"` | **Não é mostrado.** CPF/CNPJ do produtor não deveria ir para o público: remover desta resposta quando `id` existir. |
| `description` | texto | não | ⚠️ | `"Coletivo de música eletrônica…"` | Não é mostrado hoje. |

> Os três números (`rating`, `events_count`, `followers_count`) aparecem lado a lado. Cada um é independente: o que não vier some, e os que vierem se ajustam.

**Recebe — `lineup` (cada item)**

| Campo | Tipo | Obrig. | Situação | Exemplo | Onde aparece / regra |
|---|---|---|---|---|---|
| `name` | texto | sim | ❌ | `"DJ Aurora"` | Nome no cartão quadrado (topo). |
| `image_url` | URL de imagem | não | ❌ | `"https://cdn…/aurora.jpg"` | Foto **quadrada**, mínimo 300×300. Sem ela, mostra as iniciais. |
| `starts_at` | data/hora | não | ❌ | `"2027-01-10T00:30:00-03:00"` | "Às 00h30" na base do cartão. |
| `role` | texto | não | ❌ | `"Headliner"` | Não é mostrado hoje. |

A ordem da lista é a ordem dos cartões.

**Erros**

| `code` | Quando | O que a tela faz |
|---|---|---|
| `event_not_found` | slug não existe ou evento não é público | Tela "Evento não encontrado". |
| qualquer outro | falha interna | Tela de erro com "Tentar de novo". |

---

### 1.2 `listarIngressos` 🆕 — lotes à venda do evento

**Quando:** no navegador, ao abrir o popup "Escolher ingressos" (já começa ao passar o mouse ou tocar no botão). Também no checkout (no servidor), para revalidar preços e disponibilidade.
**Guardada por:** não guardar (sempre atual).
**Precisa de cliente logado:** não.

**Envia**

| Campo | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `slug` | texto | sim | `"festival-horizonte-2027"` |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `currency` | texto | sim | `"BRL"` | Sempre `"BRL"`. |
| `batches` | lista | sim | — | Todos os lotes do evento, **inclusive esgotados, futuros e encerrados** (a tela mostra todos, apagando os indisponíveis). Ordem da lista = ordem na tela. |

**Recebe — cada item de `batches`**

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `id` | texto | sim | `"pista-2"` | Identifica o lote na reserva (vai em `reservarPedido`). Estável. |
| `category` | texto | não | `"Promoções"` | Agrupa os cartões em seções com título. Sem categoria, cai em "Ingressos". |
| `ticket_name` | texto | sim | `"Pista"` | Nome do ingresso no cartão, no resumo do checkout. |
| `batch_label` | texto | sim | `"2º lote"` | "Lote: 2º lote". Se já começar com "Lote", a tela não repete a palavra (ex.: `"Lote único"`). |
| `subtitle` | texto | não | `"Entrada a partir das 22h"` | Linha pequena abaixo do nome. |
| `perks` | lista de textos | não | `["Open bar", "Área VIP"]` | Mostrados juntos "Open bar · Área VIP", só em lote disponível. |
| `description` | texto | não | `"…"` | ⚠️ não é mostrado hoje. |
| `color` | texto | não | `"azul"` | Cor da pulseira desenhada no cartão. Valores aceitos: `azul`, `rosa`, `amarelo`, `verde`, `roxo`, `laranja`, `vermelho`, `preto`. Fora disso, a tela escolhe uma. |
| `price_cents` | inteiro | sim | `8000` | Preço **sem taxa**. |
| `fee_cents` | inteiro | sim | `800` | Taxa de serviço **por ingresso**. A tela mostra e soma `price_cents + fee_cents` (R$ 88,00). |
| `status` | texto | sim | `"available"` | `available` = à venda; `sold_out` = "Esgotado"; `upcoming` = "Abre em 30 dez" (ou "Em breve"); `closed` = "Encerrado". |
| `max_per_order` | inteiro ≥ 1 | sim | `6` | Máximo daquele lote por compra. O botão "+" para nesse número e avisa "Máximo de 6 Pista por pedido". |
| `sales_start_at` | data/hora | não | `"2026-12-30T12:00:00-03:00"` | Para lote `upcoming`: "Abre em 30 dez". |

**Erros**

| `code` | Texto mostrado |
|---|---|
| `event_not_found` | "Não encontramos este evento. Confira o link recebido." |
| `sales_closed` | "As vendas deste evento foram encerradas." |
| `ticket_batch_unavailable` | "Os lotes deste evento não estão disponíveis agora. Tente novamente em alguns minutos." |
| outro | `message`, ou "Não foi possível carregar os ingressos agora." + botão "Tentar de novo". |

**Depois de escolher:** "Continuar" **não chama nada**. A escolha (`id` do lote + quantidade) é guardada no navegador e o cliente vai para o login; depois do login vai para o checkout com `itens=pista-2:2,camarote-1:1`.

---

## 2. Compartilhar evento

Não chama nada. Usa o compartilhar do celular (nome do evento + data curta + link) ou copia o link.

---

## 3. Login e cadastro (somente WhatsApp + PIN)

**Como funciona:** o cliente informa o WhatsApp. Se o aparelho já foi confirmado antes para aquele número, ele só digita o PIN. Se não, recebe um código de 6 dígitos no WhatsApp e escolhe entre "Já tenho conta" (confirmar aparelho) e "Criar conta".

O site guarda (escondido de scripts) três coisas por cliente: a **sessão** (quem está logado), o **token do aparelho** (aparelho já confirmado) e o **telefone do aparelho**.

### 3.1 `iniciarLogin` — tela `/entrar`, botão "Continuar"

Resolvida **dentro do próprio site** (não chama a API): olha se este aparelho já foi confirmado para este telefone.

| Envia | Tipo | Exemplo |
|---|---|---|
| `phone` | E.164 | `"+5511984213309"` |

| Recebe | Tipo | Exemplo | Regra |
|---|---|---|---|
| `next` | `"pin"` ou `"choose"` | `"pin"` | `pin` → vai para `/entrar/pin`. `choose` → mostra os botões "Já tenho conta" / "Criar conta". |

### 3.2 `pedirCodigoAparelho` — "Já tenho conta" (aparelho novo) ✅

Também usado em: "Reenviar" em `/entrar/codigo` (liberado a cada 60 s), e automaticamente quando o PIN é recusado por aparelho desconhecido.

| Envia | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `phone` | E.164 | sim | `"+5511984213309"` |

| Recebe | Tipo | Exemplo | Regra |
|---|---|---|---|
| `challenge_id` | texto | `"sgn_0190d5a2-…"` | Identifica o código enviado. Formato `<prefixo>_<uuid>`. Guardado até o passo do PIN. |

Efeito: envia um código de **6 dígitos** por WhatsApp. (Hoje: `/customers/device-codes`.)

### 3.3 `pedirCodigoCadastro` — "Criar conta" ✅

Também usado em: "Reenviar" em `/cadastro/verificar` (a cada 60 s).

| Envia | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `phone` | E.164 | sim | `"+5511984213309"` |

| Recebe | Tipo | Exemplo |
|---|---|---|
| `challenge_id` | texto | `"sgn_0190d5a2-…"` |

Efeito: envia código de 6 dígitos por WhatsApp. (Hoje: `/customers/signup-codes`.)

### 3.4 Telas de código — `/entrar/codigo` e `/cadastro/verificar`

**Não chamam nada ao digitar.** O código fica guardado e é conferido pela API junto com o PIN (3.6 ou 3.7). Se o código estiver errado, a tela volta para cá com o erro.

### 3.5 `entrar` — `/entrar/pin` (aparelho já confirmado) ✅

| Envia | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `phone` | E.164 | sim | `"+5511984213309"` |
| `pin` | 4 dígitos | sim | `"4821"` |
| `device_token` | texto | sim | (o site envia o token do aparelho que ele guardou) |

| Recebe | Tipo | Exemplo | Regra |
|---|---|---|---|
| `session_token` | texto | — | Sessão do cliente. O site guarda; nunca vai para a página. |
| `expires_in` | inteiro (segundos) | `43200` | Validade da sessão (se não vier, o site usa 12 h). |

(Hoje: `/customers/sessions`.)

### 3.6 `confirmarAparelho` — `/entrar/pin` depois do código ✅

| Envia | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `phone` | E.164 | sim | `"+5511984213309"` |
| `challenge_id` | texto | sim | `"sgn_0190d5a2-…"` |
| `code` | 6 dígitos | sim | `"093114"` |
| `pin` | 4 dígitos | sim | `"4821"` |

| Recebe | Tipo | Regra |
|---|---|---|
| `device_token` | texto | Aparelho confirmado. O site guarda por 400 dias. |
| `session_token` | texto | Sessão aberta. |
| `expires_in` | inteiro (segundos) | Validade da sessão. |

Regra importante: **um código certo é gasto mesmo se o PIN estiver errado** — a tela pede um código novo nesse caso. (Hoje: `/customers/sessions/new-device`.)

### 3.7 `criarConta` — `/cadastro/pin` ✅

Os dados vêm das telas anteriores: código (`/cadastro/verificar`), nome e CPF (`/cadastro/nome`), PIN (esta tela).

| Envia | Tipo | Obrig. | Exemplo | Regra validada pela tela antes |
|---|---|---|---|---|
| `challenge_id` | texto | sim | `"sgn_0190d5a2-…"` | — |
| `code` | 6 dígitos | sim | `"093114"` | — |
| `pin` | 4 dígitos | sim | `"4821"` | — |
| `name` | texto | sim | `"Maria Souza"` | Nome e sobrenome (2+ palavras), espaços extras removidos. Vai impresso no ingresso. |
| `cpf` | 11 dígitos | sim | `"12345678909"` | Dígitos verificadores válidos. |

| Recebe | Tipo | Regra |
|---|---|---|
| `device_token` | texto | Aparelho já fica confirmado. |
| `session_token` | texto | **Hoje não vem**: o site chama `entrar` (3.5) logo em seguida para abrir a sessão. Se `criarConta` devolver `session_token` e `expires_in`, essa segunda chamada pode sair. |

(Hoje: `/customers`.)

### 3.8 `quemSouEu` 🔒 ✅ (existe, nenhuma tela usa ainda)

| Envia | — (só a sessão) |
|---|---|

| Recebe | Tipo | Exemplo |
|---|---|---|
| `customer_id` | texto | `"cus_0190…"` |

**Para ser útil**, deveria devolver também nome, telefone e CPF — versão completa em **5.1.1**.

### 3.9 `sair` ✅ (existe, nenhuma tela usa ainda)

Apaga a sessão no site. Não envia nem recebe dados.

### 3.10 Faixa do evento nas telas de login

As telas de login mostram no topo: capa, nome do evento, data curta ("Sáb, 9 jan · 22h"), local, quantidade de ingressos e total escolhidos. Quantidade e total vêm do link. **Os dados do evento devem vir de `obterEvento` (1.1)** usando `name`, `cover_url`, `starts_at` e `venue.name`. Hoje, com evento real, o front mostra só "Evento {slug}" — ajuste a fazer no front, nenhuma chamada nova.

### 3.11 `recuperarPin` 🆕 — `/recuperar-pin`

Não existe na API. Hoje a tela diz "fale com o suporte". Proposta no mesmo modelo:

1. `pedirCodigoRecuperacao` — envia `phone` → recebe `challenge_id` (código por WhatsApp).
2. `trocarPin` — envia `phone`, `challenge_id`, `code`, `new_pin` → recebe `device_token`, `session_token`, `expires_in` (já entra logado).

### 3.12 Erros do login (todos)

| `code` | Quando | O que a tela faz |
|---|---|---|
| `invalid_data` | formato errado (telefone, PIN, código, CPF, nome) | "Confira os dados digitados e tente de novo." |
| `device_unknown` | `entrar` num aparelho não confirmado | Pede código (3.2) e vai para `/entrar/codigo`. |
| `login_failed` | PIN errado ou acesso bloqueado | Limpa o PIN e mostra "PIN incorreto ou acesso bloqueado." |
| `new_device_failed` | código ou PIN errado em `confirmarAparelho` | Volta para a tela do código pedindo um novo. |
| `signup_rejected` | código errado/expirado ou CPF já tem conta | Volta para `/cadastro/verificar` com o erro. **Sugestão:** separar em `invalid_code` e `cpf_already_registered`, para a tela dizer exatamente o problema. |
| `rate_limited` | muitas tentativas | "Aguarde 1 minuto e tente de novo." |
| `unavailable` | API fora do ar | "O login está indisponível agora." |

---

## 4. Checkout — `/checkout?event=<slug>&itens=<id>:<qtd>,…`

Exemplo de link: `/checkout?event=festival-horizonte-2027&itens=pista-2:2,camarote-1:1`.

**Ao abrir:** o servidor do site chama `obterEvento` (1.1) e `listarIngressos` (1.2). Do evento usa `name`, `cover_url`, `starts_at`, `ends_at`, `venue.name`, `venue.city`. Com os lotes, monta as linhas: lote que não está mais `available` é removido com o aviso "Um ingresso saiu de venda…", e a quantidade é limitada a `max_per_order`.

Todas as chamadas abaixo são 🔒 (cliente logado) e 🆕 (não existem na API).

### 4.1 `reservarPedido` 🔒 🆕

**Quando:** assim que a tela abre, uma única vez. Segura os ingressos enquanto o cliente preenche.

**Envia**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `event_slug` | texto | sim | `"festival-horizonte-2027"` | — |
| `items` | lista | sim | `[{"ticket_batch_id":"pista-2","quantity":2},{"ticket_batch_id":"camarote-1","quantity":1}]` | Pelo menos 1 item. |
| `items[].ticket_batch_id` | texto | sim | `"pista-2"` | `id` vindo de `listarIngressos`. |
| `items[].quantity` | inteiro | sim | `2` | De 1 até `max_per_order` do lote. |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `order_id` | texto | sim | `"ord_0190…"` | Usado em todas as chamadas seguintes. |
| `status` | texto | sim | `"reserved"` | Ver estados em 4.5. |
| `total_cents` | inteiro | sim | `37400` | Total do pedido (preços + taxas). A tela hoje mostra o total calculado pelos lotes; os dois **devem bater**. |
| `expires_at` | data/hora | sim | `"2027-01-02T15:10:00-03:00"` | Contador "**Reserva 09:59**" no topo. Ao zerar, tela "Reserva expirada". Sugestão: 10 minutos. |

**Sugestão para a tela usar o valor oficial:** devolver também as linhas calculadas pelo servidor: `items: [{ ticket_batch_id, quantity, unit_price_cents, unit_fee_cents, total_cents }]`.

**Regras:** os ingressos ficam presos até `expires_at`. Se o mesmo cliente abrir o checkout de novo com a mesma escolha, o ideal é devolver o pedido já reservado em vez de criar outro.

### 4.2 `pagarComPix` 🔒 🆕

**Quando:** botão "Gerar Pix" (forma de pagamento Pix).

**Envia**

| Campo | Tipo | Obrig. | Exemplo | Regra validada pela tela antes |
|---|---|---|---|---|
| `order_id` | texto | sim | `"ord_0190…"` | — |
| `buyer.name` | texto | sim | `"Maria Souza"` | Nome e sobrenome. Sai impresso no ingresso. |
| `buyer.cpf` | 11 dígitos | sim | `"12345678909"` | CPF válido. |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `payment_id` | texto | sim | `"pay_0190…"` | Guardado. |
| `pix.copy_paste` | texto | sim | `"00020126580014BR.GOV.BCB.PIX…6304ABCD"` | Código "Pix copia e cola" (botão Copiar). **O QR Code é desenhado pela tela a partir deste texto** — não precisa mandar imagem. |
| `pix.expires_at` | data/hora | sim | `"2027-01-02T15:40:00-03:00"` | O contador do topo passa a contar até aqui. Sugestão: 30 minutos. |

Depois disso a tela chama `consultarPedido` (4.4) a cada 4 segundos até o pagamento cair.

### 4.3 `pagarComCartao` 🔒 🆕

**Quando:** botão "Pagar" (forma de pagamento Cartão de crédito).

**Antes de chamar:** o número do cartão **nunca sai do navegador**. O SDK do gateway de pagamento (ainda não escolhido) transforma número, nome, validade e CVV num `card_token` dentro do navegador. **Enquanto o gateway não for escolhido, o cartão não funciona de verdade** — a tela mostra "Pagamento com cartão ainda não está disponível. Use o Pix."

**Envia**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `order_id` | texto | sim | `"ord_0190…"` | — |
| `buyer.name` | texto | sim | `"Maria Souza"` | Titular do ingresso (pode ser diferente do titular do cartão). |
| `buyer.cpf` | 11 dígitos | sim | `"12345678909"` | — |
| `card_token` | texto | sim | `"tok_…"` | Gerado pelo SDK do gateway. |
| `installments` | inteiro | sim | `1` | De 1 a 3. A tela mostra "3x de R$ 124,67 sem juros" (total ÷ parcelas, arredondado para cima). Se houver juros ou outro limite, o backend precisa informar (ver sugestão abaixo). |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `payment_id` | texto | sim | `"pay_0190…"` | — |
| `status` | `"paid"` ou `"failed"` | sim | `"paid"` | `paid` → tela "Pagamento confirmado". `failed` → mostra o erro e deixa tentar de novo. |
| `code` | texto | só se `failed` | `"payment_declined"` | Ver tabela de erros. |

**Sugestão:** uma chamada `opcoesDeParcelamento(order_id)` → `[{ installments, installment_cents, total_cents, interest_free }]`, para a tela não calcular por conta própria.

### 4.4 `consultarPedido` 🔒 🆕

**Quando:** a cada 4 segundos enquanto espera o Pix.

| Envia | Tipo | Exemplo |
|---|---|---|
| `order_id` | texto | `"ord_0190…"` |

| Recebe | Tipo | Exemplo | O que a tela faz |
|---|---|---|---|
| `order_id` | texto | `"ord_0190…"` | — |
| `status` | texto | `"paid"` | `paid` → "Pagamento confirmado". `expired`/`cancelled` → "Reserva expirada". Outros → continua esperando. |
| `expires_at` | data/hora | — | Prazo atual. |

### 4.5 Estados do pedido

| `status` | Significado |
|---|---|
| `reserved` | Ingressos presos, aguardando pagamento. |
| `payment_pending` | Pix gerado, aguardando o banco. |
| `paid` | Pago. Ingressos emitidos na conta do cliente. |
| `expired` | Prazo da reserva ou do Pix acabou; ingressos liberados. |
| `cancelled` | Cancelado. |

### 4.6 Erros do checkout (todos)

| `code` | Texto mostrado | Ação da tela |
|---|---|---|
| `unauthorized` | "Sua sessão expirou. Entre de novo para continuar." | Vai para o login e volta para este checkout. |
| `ticket_batch_unavailable` | "Um dos ingressos escolhidos acabou ou mudou de lote. Escolha de novo." | Tela de erro com "Voltar ao evento". |
| `sales_closed` | "As vendas deste evento foram encerradas." | Tela de erro. |
| `event_not_found` | "Não encontramos este evento." | Tela de erro. |
| `order_expired` | "Sua reserva expirou. Escolha os ingressos de novo." | Tela "Reserva expirada". |
| `payment_declined` | "Pagamento recusado pelo banco. Confira os dados ou use outro cartão." | Mostra o erro, deixa tentar de novo. |
| `invalid_cpf` | "CPF inválido. Confira os números." | Mostra o erro. |
| outro | `message`, ou "Não foi possível concluir agora. Tente de novo em instantes." | Mostra o erro. |

### 4.7 Telas finais

- **Pagamento confirmado:** usa só o que já tem (nome do evento, quantidade de ingressos). Botões "Ver meus ingressos" (`/perfil`) e "Voltar ao evento".
- **Reserva expirada / sem ingressos / erro:** não chamam nada; botão "Voltar ao evento".

---

## 5. Telas que faltam

Situação hoje: `/perfil`, `/ajuda`, `/termos` e `/privacidade` **já têm link no site e dão página não encontrada**. A tela do ingresso com QR não existe e não tem link.

Ordem sugerida: 5.2 + 5.3 (sem elas o cliente paga e não entra no evento) → 5.5 + 5.6 (exigência legal, já linkadas) → 5.1 → o resto.

### 5.1 Reconhecer quem está logado (ícone de perfil) — ajuste de tela

**Hoje:** o ícone de perfil no canto da página do evento sempre leva para `/entrar`, mesmo com o cliente logado, e o login pede o WhatsApp de novo.

**Como deve ficar:** ao tocar no ícone, a tela chama `quemSouEu` (5.1.1). Se houver sessão, vai para `/perfil`; se não (`unauthorized`), vai para `/entrar` e, depois do login, para `/perfil`. As telas de `/entrar` também devem chamar `quemSouEu` ao abrir: se já houver sessão, pulam direto para o destino.

#### 5.1.1 `quemSouEu` 🔒 — versão completa (amplia a 3.8)

**Envia:** nada além da sessão.

**Recebe**

| Campo | Tipo | Obrig. | Situação | Exemplo | Onde aparece / regra |
|---|---|---|---|---|---|
| `customer_id` | texto | sim | ✅ | `"cus_0190…"` | Identificador. |
| `name` | texto | sim | ❌ | `"Maria Souza"` | "Olá, Maria" no perfil; **preenche o Nome no checkout**. |
| `phone` | E.164 | sim | ❌ | `"+5511984213309"` | Perfil: "+55 (11) 98421-3309". |
| `cpf_masked` | texto | sim | ❌ | `"***.456.789-**"` | Perfil, mascarado. |
| `cpf` | 11 dígitos | sim | ❌ | `"12345678909"` | **Preenche o CPF no checkout** (só usado pelo servidor do site para montar a tela; ver nota). |
| `created_at` | data/hora | não | ❌ | `"2026-12-01T10:00:00-03:00"` | "Cliente desde dez 2026" (opcional). |

> Nota: se preferirem não devolver o CPF completo, a alternativa é o checkout não pedir CPF quando o cliente já tem um cadastrado e o backend usar o CPF da conta em `pagarComPix`/`pagarComCartao` (aí `buyer.cpf` vira opcional). Decidir uma das duas.

---

### 5.2 `/perfil` — Meus ingressos 🆕

**Quem leva até ela:** ícone de perfil (5.1), botão "Ver meus ingressos" depois de pagar, login feito sem evento.
**Precisa de cliente logado:** sim; sem sessão, vai para `/entrar?redirect=/perfil`.

**O que a tela mostra:**
1. Cabeçalho: "Olá, Maria", telefone, botão **Sair**.
2. **Próximos eventos:** um cartão por evento (capa, nome, data, local, "3 ingressos"). Tocar abre a lista de ingressos daquele evento → cada ingresso abre 5.3.
3. **Aguardando pagamento:** pedidos com Pix gerado e ainda não pago, com botão "Ver Pix" (volta ao QR do Pix) — enquanto não expirar.
4. **Eventos passados:** mesma lista, apagada, sem QR.
5. Vazio: "Você ainda não tem ingressos." + nada mais (o cliente chega por link de evento).

**Chamadas:** `quemSouEu` (5.1.1), `listarMeusIngressos` (5.2.1), `listarPedidosPendentes` (5.2.2), `sair` (3.9).

#### 5.2.1 `listarMeusIngressos` 🔒 🆕

**Envia**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `when` | `"upcoming"` ou `"past"` | não | `"upcoming"` | Padrão `upcoming`. Passado = evento já terminou (`ends_at`, ou `starts_at` + 12 h). |
| `cursor` | texto | não | — | Para carregar mais (passados podem ser muitos). |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `events` | lista | sim | — | Ingressos **agrupados por evento**, ordenados por `starts_at` (próximos: mais perto primeiro; passados: mais recente primeiro). |
| `next_cursor` | texto ou `null` | sim | `null` | `null` = acabou. |

**Cada item de `events`**

| Campo | Tipo | Obrig. | Exemplo | Onde aparece |
|---|---|---|---|---|
| `event.slug` | texto | sim | `"festival-horizonte-2027"` | Link "Ver evento". |
| `event.name` | texto | sim | `"Festival Horizonte — Edição Noturna"` | Cartão. |
| `event.cover_url` | URL | não | — | Cartão. |
| `event.starts_at` | data/hora | sim | — | "Sáb, 9 jan · 22h". |
| `event.ends_at` | data/hora | não | — | Decide se é passado. |
| `event.venue_name` | texto | sim | `"Galpão Central"` | Cartão. |
| `event.venue_city` | texto | sim | `"São Paulo"` | Cartão. |
| `tickets` | lista | sim | — | Ingressos deste cliente neste evento (ver abaixo). |

**Cada item de `tickets`** (resumo; o detalhe vem em 5.3)

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `ticket_id` | texto | sim | `"tkt_0190…"` | Abre `/ingresso/tkt_0190…`. |
| `ticket_name` | texto | sim | `"Pista"` | Linha do ingresso. |
| `batch_label` | texto | sim | `"2º lote"` | Linha do ingresso. |
| `holder_name` | texto | sim | `"Maria Souza"` | Nome impresso no ingresso. |
| `color` | texto | não | `"azul"` | Cor da pulseira (mesma lista de 1.2). |
| `status` | texto | sim | `"valid"` | Ver estados em 5.3.2. |

#### 5.2.2 `listarPedidosPendentes` 🔒 🆕

**Envia:** nada além da sessão.

**Recebe:** lista de pedidos com Pix gerado, não pago e não expirado:

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `order_id` | texto | sim | `"ord_0190…"` | Abre o checkout direto na fase do Pix. |
| `event.slug`, `event.name`, `event.cover_url`, `event.starts_at` | — | sim (capa não) | — | Cartão. |
| `ticket_count` | inteiro | sim | `3` | "3 ingressos". |
| `total_cents` | inteiro | sim | `37400` | "R$ 374,00". |
| `pix.copy_paste` | texto | sim | — | Para mostrar o QR de novo. |
| `pix.expires_at` | data/hora | sim | — | "Pague até 15:40"; some quando passa. |

> Para reabrir o Pix a partir daqui, o checkout precisa também de `obterPedido(order_id)` 🔒 → `order_id`, `status`, `event_slug`, `items` (como em 4.1), `total_cents`, `expires_at`, `pix` (se já gerado). Hoje o checkout só sabe começar do zero.

---

### 5.3 `/ingresso/[ticket_id]` — Ingresso com QR de entrada 🆕

**Quem leva até ela:** tocar num ingresso em `/perfil`.
**Precisa de cliente logado:** sim, e o ingresso precisa ser **dele** (senão `ticket_not_found`).

**O que a tela mostra:** capa e nome do evento, data e horário, local com "Como chegar", tipo do ingresso e lote, nome e CPF mascarado do titular, **QR Code grande** com brilho da tela no máximo, código curto embaixo (para digitar se o leitor falhar), número do pedido. Se houver vários ingressos do mesmo evento, passa de um para o outro deslizando.

**Precisa funcionar sem internet na porta do evento:** a tela guarda o último ingresso carregado no aparelho. Por isso o QR deve ser válido sem consultar o servidor no momento de mostrar (ver regra de segurança abaixo).

#### 5.3.1 `obterIngresso` 🔒 🆕

**Envia**

| Campo | Tipo | Obrig. | Exemplo |
|---|---|---|---|
| `ticket_id` | texto | sim | `"tkt_0190…"` |

**Recebe**

| Campo | Tipo | Obrig. | Exemplo | Onde aparece / regra |
|---|---|---|---|---|
| `ticket_id` | texto | sim | `"tkt_0190…"` | — |
| `order_id` | texto | sim | `"ord_0190…"` | "Pedido ORD-0190…". |
| `status` | texto | sim | `"valid"` | Ver 5.3.2. |
| `ticket_name` | texto | sim | `"Pista"` | — |
| `batch_label` | texto | sim | `"2º lote"` | — |
| `color` | texto | não | `"azul"` | Pulseira. |
| `holder_name` | texto | sim | `"Maria Souza"` | Titular (o porteiro confere com o documento). |
| `holder_cpf_masked` | texto | sim | `"***.456.789-**"` | Titular. |
| `qr_payload` | texto | sim | `"IL1.eyJ0…"` | **Conteúdo do QR.** A tela desenha o QR a partir deste texto. Ver regra de segurança. |
| `short_code` | texto | sim | `"FH7-K2Q9"` | Código curto embaixo do QR (8–10 caracteres, sem letras confundíveis). |
| `qr_refresh_after` | data/hora | não | — | Se o QR for rotativo: quando a tela deve pedir um novo. Se não vier, o QR é fixo. |
| `used_at` | data/hora | não | — | Se `status = used`: "Usado às 22:41". |
| `event` | objeto | sim | — | `slug`, `name`, `cover_url`, `starts_at`, `ends_at`, `age_rating`, `venue` (`name`, endereço igual a 1.1, `maps_url`). |
| `entry_notes` | texto | não | `"Leve documento com foto. Meia-entrada: leve o comprovante."` | Aviso abaixo do QR. |

**Regra de segurança do QR:** `qr_payload` deve ser um **token assinado pelo backend** (o leitor da portaria confere a assinatura e marca como usado). Nunca usar o `ticket_id` puro nem nada que dê para adivinhar. Um print do QR deve deixar de valer quando o ingresso for usado ou cancelado — por isso a portaria marca o uso no servidor; opcionalmente o QR pode ser rotativo (`qr_refresh_after`).

#### 5.3.2 Estados do ingresso

| `status` | O que a tela mostra |
|---|---|
| `valid` | QR normal. |
| `used` | QR apagado + "Usado às 22:41". |
| `cancelled` | QR escondido + "Ingresso cancelado". |
| `refunded` | QR escondido + "Ingresso reembolsado". |
| `transferred` | QR escondido + "Ingresso transferido" (só se transferência existir no futuro). |

**Erros:** `ticket_not_found` (não existe ou não é do cliente) → "Ingresso não encontrado" + voltar ao perfil; `unauthorized` → login e volta.

---

### 5.4 `/ajuda` 🆕

**Quem leva até ela:** rodapé da página do evento.
**Chamadas:** nenhuma obrigatória — é texto fixo. **Conteúdo a ser fornecido pela empresa:**

| Item | Exemplo | Observação |
|---|---|---|
| Perguntas frequentes | "Onde estão meus ingressos?", "Não recebi o código no WhatsApp", "Esqueci meu PIN", "Paguei o Pix e não confirmou", "Posso transferir meu ingresso?", "Como peço reembolso?" | Respostas **reais** — não inventar política de reembolso. |
| Canal de suporte da plataforma | WhatsApp / e-mail / horário de atendimento | Para problemas de compra, login e pagamento. |
| Contato do produtor | — | Para dúvidas do evento (horário, atrações). Sugestão: campo opcional `producer.support_contact` em `obterEvento` (1.1), mostrado aqui quando a ajuda é aberta a partir de um evento. |

---

### 5.5 `/termos` — Termos de uso 🆕 e 5.6 `/privacidade` — Política de privacidade 🆕

**Quem leva até elas:** rodapé do evento e (a criar) o aviso no cadastro (5.7).
**Chamadas:** nenhuma — texto fixo. **Conteúdo a ser fornecido pelo jurídico da empresa.**

| Item | Para quê |
|---|---|
| Texto completo | Corpo da página. |
| Versão | Ex.: `"2026-12-01"`. Mostrada no topo ("Atualizado em 1 dez 2026") e enviada no aceite (5.7). |
| Razão social e CNPJ da plataforma | Exigido na política de privacidade (LGPD) e nos termos. |
| Canal do encarregado de dados (DPO) | Exigido pela LGPD na política de privacidade. |

---

### 5.7 Aceite de termos no cadastro — ajuste em `/cadastro/pin` + em `criarConta`

**Hoje:** a conta é criada com nome e CPF sem nenhum aviso de termos e privacidade.

**Na tela:** frase curta acima do botão "Criar conta": "Ao criar a conta, você concorda com os **Termos de uso** e a **Política de privacidade**." (links para 5.5 e 5.6).

**Campos a mais em `criarConta` (3.7):**

| Campo | Tipo | Obrig. | Exemplo | Regra |
|---|---|---|---|---|
| `terms_version` | texto | sim | `"2026-12-01"` | Versão aceita dos termos. |
| `privacy_version` | texto | sim | `"2026-12-01"` | Versão aceita da política. |

O backend registra a data/hora do aceite. Se a versão mudar depois, decidir se o cliente precisa aceitar de novo no próximo login (aí `entrar` devolveria um aviso `terms_update_required`).

---

### 5.8 Sair

Botão "Sair" no `/perfil` chama `sair` (3.9) e volta para a página de onde o cliente veio (ou para o último evento visto). Nenhum dado novo.

---

### 5.9 Página "não encontrada" geral 🆕 (só front)

Um link quebrado fora de `/evento` mostra hoje a página padrão do Next, em inglês e fora do visual. Criar uma no visual do site: "Página não encontrada" + "Voltar". Nenhuma chamada.

---

### 5.10 Recuperar PIN

Ver 3.11 (`pedirCodigoRecuperacao` + `trocarPin`). A tela já existe no modo exemplo; falta o backend.

---

## 6. Resumo: o que falta no backend, em ordem de impacto

1. **`listarIngressos`** (1.2) — sem ela ninguém escolhe ingresso de evento real.
2. **`reservarPedido`, `pagarComPix`, `consultarPedido`** (4.1, 4.2, 4.4) — sem elas não há venda.
3. **`listarMeusIngressos` + `obterIngresso` com QR assinado** (5.2.1, 5.3.1) — sem elas o cliente paga e não consegue entrar no evento.
4. **`quemSouEu` completo** (5.1.1) — nome, telefone e CPF (perfil, checkout sem redigitar, ícone de perfil).
5. **Aceite de termos em `criarConta`** (5.7) + textos de termos e privacidade (5.5, 5.6) — exigência legal.
6. **Campos do evento** (1.1): `price_from_cents`, `fees_included`, `age_rating`, `cover_alt`, `map_image_attribution`, `lineup`.
7. **Campos do produtor** (1.1): `id`, `instagram_handle`, `rating`, `rating_count`, `events_count`, `followers_count`; e **tirar `document`** da resposta pública.
8. **`listarPedidosPendentes` + `obterPedido`** (5.2.2) — retomar um Pix não pago.
9. **`recuperarPin`** (3.11).
10. **Gateway de cartão** + `pagarComCartao` (4.3) e parcelamento.
11. `criarConta` já devolver a sessão (3.7) e erros de cadastro separados (3.12).

**Conteúdo (não é backend, é da empresa):** perguntas frequentes e canais de suporte (5.4); termos, política de privacidade, versões, CNPJ e contato do encarregado de dados (5.5, 5.6).

## 7. Ajustes do lado do front (não dependem do backend)

- As chamadas 🔒 do checkout precisam passar pelo servidor do site (como o login já faz), porque a sessão fica guardada no site; chamando direto do navegador, a API não sabe quem é o cliente e o checkout cai sempre no login.
- A faixa do evento no login deve usar `obterEvento` (3.10).
- Converter os nomes `snake_case` de `listarIngressos` (hoje o front espera `ticketName`, `priceCents`…).
- ✅ Feito: telas `/perfil` (5.2), `/ingresso/[ticket_id]` (5.3), `/ajuda` (5.4), `/termos` (5.5), `/privacidade` (5.6) e página "não encontrada" geral (5.9). No modo exemplo usam dados de exemplo (e as compras feitas no checkout de exemplo); no modo real mostram "ainda não disponível" até `listarMeusIngressos`/`obterIngresso` existirem.
- ✅ Feito: ícone de perfil leva a `/perfil`; `/perfil` e `/ingresso` sem sessão mandam para o login e voltam; `/entrar` com sessão ativa pula direto para o destino (5.1).
- ✅ Feito: aviso de termos em `/cadastro/pin` (5.7) e botão Sair no perfil (5.8).
- Pendente: seção "Aguardando pagamento" do perfil (5.2.2), checkout preencher nome e CPF a partir de `quemSouEu` (5.1.1), enviar `terms_version`/`privacy_version` em `criarConta` (depende do backend) e os textos reais de ajuda, termos e privacidade.
