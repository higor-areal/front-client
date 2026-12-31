# Contrato de dados do site do cliente

Revisado em 30/12/2026 com o backend local `/Users/higor/proj_ingresso_livre`. A referência é a seção **API do cliente** de `docs/frontend.md`, os fluxos de `fluxos.md` e os exemplos de `http/customers/`. O histórico anterior da proposta de integração está em `git show e9acb4a:CONTRATO-DADOS.md`.

## 0. Transporte e configuração

- `NEXT_PUBLIC_API_BASE_URL` é a base do cliente. Em produção, o site `https://ingressolivre.com` chama `https://cliente-api.ingressolivre.com`. Localmente, a API usa `http://127.0.0.1:3002`. Configure a origem exata do front na API.
- `NEXT_PUBLIC_API_FEATURES` usa `events,auth` por padrão. A opção `auth` cobre também ingressos, QR e avisos. Com a base vazia, os exemplos são locais e os QR não servem para entrada.
- Para a conta, o navegador chama a API diretamente com `credentials: "include"` e `cache: "no-store"`. As escritas levam a origem do site e, quando há corpo, JSON em `snake_case`. Cookies `customer_device` e `customer_session` são `HttpOnly`. Nunca persistir QR, PIN, telefone cru ou token em `localStorage`.
- Tratar falhas por status e `code`. Uma resposta `204` vem sem corpo. A Cloudflare pode emitir HTML ou bloquear a leitura pelo navegador. Em erro de servidor, usar `x-request-id` para suporte quando disponível.
- Valores em centavos inteiros. Datas RFC 3339 com fuso. A interface usa `America/Sao_Paulo` (Brasília), como o catálogo. Manter o texto original do prazo do convite para a confirmação.
- O celular vai em E.164. Para dez dígitos nacionais, o front e a API acrescentam o 9 depois do DDD nos celulares com prefixo de 6 a 9. Prefixos de 2 a 5 permanecem sem alteração.

## 1. Evento e catálogo público

`GET /events/{slug}` alimenta `/evento/[slug]`, a faixa do evento nas telas de acesso e o resumo do checkout. O servidor do Next revalida a consulta pública em 60 segundos. Um `404` abre a página de evento não encontrado. Ver `catalog.http` e [event-api.ts](src/lib/event-api.ts).

| Campo | Uso |
|---|---|
| `show_event_id`, `slug`, `name`, `description` | Identificação, endereço público, título e detalhes |
| `starts_at`, `ends_at`, `status` | Data, hora e situação do evento |
| `cover` | Variantes `desktop`, `mobile`, `og` ou `null` |
| `venue` | `name`, `street`, `number`, `complement`, `neighborhood`, `city`, `uf`, `cep`, `maps_url` |
| `producer` | `avatar` e `profile` podem ser nulos. O perfil inclui `display_name`, `verified`, `instagram`, `followers`, `rating` e `events_count` |
| `ticket_types[]` | `ticket_type_id`, `name`, `current_price_cents` e `max_order_quantity` |

Os tipos vêm na própria resposta. Preço nulo ou quantidade máxima zero indica indisponibilidade. O preço informado já inclui taxas. O front calcula o menor preço disponível. A opção **Consultar ingressos** mostra o catálogo real enquanto o checkout está desligado. A seleção e o pagamento de exemplo continuam disponíveis para o evento de demonstração.

## 2. Compartilhamento

Compartilhar usa o recurso nativo do aparelho ou copia o link do evento. Nenhuma chamada de API.

## 3. Conta e sessão

Implementação em [customer-auth.ts](src/lib/customer-auth.ts). Os arquivos de referência são `signup_challenges.http`, `signup.http`, `devices.http`, `sessions.http` e `pin_resets.http`. PIN e código são textos de quatro e seis dígitos, respectivamente, para preservar zeros à esquerda.

| Método e caminho | Corpo ou credencial | Sucesso |
|---|---|---|
| `POST /customers/signup-challenges` | `phone` | `202` com `challenge_id` |
| `POST /customers` | `challenge_id`, `code`, `name`, `cpf`, `pin` | `201` com `customer_id` e cookie de aparelho. O backend entrega convites pendentes do telefone |
| `POST /customers/device-challenges` | `phone` | `202` com `challenge_id` |
| `POST /customers/devices` | `challenge_id`, `code` | `204` e novo cookie de aparelho |
| `POST /customers/pin-reset-challenges` | `phone` | `202` com `challenge_id` |
| `POST /customers/pin-resets` | `phone`, `challenge_id`, `code`, `pin` | `204`, novo cookie de aparelho e encerramento das sessões anteriores |
| `POST /customers/sessions` | `phone`, `pin` e cookie de aparelho | `204` e cookie de sessão de 24 horas |
| `GET /customers/sessions/current` | Cookie de sessão | `200` com `customer_id` |
| `DELETE /customers/devices/current` | Cookies do navegador | `204`, remove os dois cookies e o vínculo do aparelho |

Cadastro, confirmação do aparelho e troca de PIN exigem o login em seguida. O evento antecipa a consulta de sessão com `preloadSession()`. O site mantém uma indicação local do aparelho conhecido, e a API confirma o vínculo. A sessão só retorna o identificador da conta. O perfil real omite nome, telefone e CPF ausentes.

- `401 invalid_session` em área autenticada leva ao login e preserva o destino. No evento público, a falta de sessão não interrompe a leitura.
- `401 wrong_pin`, `403 device_not_recognized` e `403 pin_blocked` indicam, respectivamente, PIN incorreto, necessidade de confirmar aparelho e necessidade de trocar o PIN.
- Para `429 too_many_attempts`, considerar o cabeçalho `Retry-After`. O pedido de código responde de forma genérica para preservar a privacidade da conta.
- Depois da autenticação, **Voltar** no perfil ou checkout usa a origem do evento. Dentro do fluxo de acesso, mantém-se o retorno por etapa com `navigateBack`.

## 4. Pedidos e pagamentos

**Produção** mantém `/orders` em `404` enquanto o pagamento não está pronto. Manter `checkout` fora das opções ativas. O Pix e o cartão de [checkout-api.ts](src/lib/checkout-api.ts) são propostas da demonstração. Os endpoints de pagamento, tokenização e retomada de Pix pendente continuam pendentes de contrato.

**Backend local** oferece as operações de `orders.http` com sessão do cliente. A integração real de compra ainda depende de adaptar o checkout a essas operações.

| Método e caminho | Contrato local |
|---|---|
| `POST /orders/quotes` | `show_event_id` e `items[]` com `ticket_type_id` e `quantity` de 1 a 10, sem tipos repetidos. Retorna `total_cents` e linhas, sem reserva |
| `POST /orders` | Mesmo corpo mais `expected_total_cents` e cabeçalho `Idempotency-Key` com UUID v7 por compra. Reserva por 10 minutos. `201` na criação e `200` ao repetir a mesma compra |
| `GET /orders/{order_id}` | Pedido do cliente e `expires_at` enquanto reservado |
| `PATCH /orders/{order_id}/status` | Enviar `{"status":"cancelled"}` para desistir da reserva. Sucesso `204` |

Em `409 order_total_changed`, orçar novamente e confirmar o valor atualizado. Se a reserva falhar por indisponibilidade temporária, repetir com a mesma chave. O ID do tipo de ingresso do catálogo é diferente do ID de um ingresso emitido.

## 5. Meus ingressos e Lista free

As cinco rotas abaixo exigem `customer_session`. Ver `tickets.http`, `guest_notices.http`, [account-api.ts](src/lib/account-api.ts) e [tickets.ts](src/lib/tickets.ts).

### 5.1 Perfil e paginação

`GET /customers/tickets?period=upcoming&limit=20` retorna `items` e `next_cursor`. Cada item é um ingresso. O período `upcoming` é o padrão. A aba **Passados** usa `past`. O limite permitido vai de 1 a 100.

- Preservar a ordem recebida. A API define a aba pelo fechamento da portaria. Não recalcular pelo horário local.
- **Carregar mais ingressos** usa `cursor` com o `next_cursor` da mesma aba. `null` encerra a lista. Trocar de aba ou receber `400 invalid_cursor` reinicia a consulta sem cursor.
- Agrupar por `event.event_id` e substituir repetições de `ticket_id` pelo dado mais recente. Se a página seguinte falhar, manter os ingressos já carregados e permitir nova tentativa.

### 5.2 Item e detalhe do ingresso

`GET /customers/tickets/{ticket_id}` devolve o mesmo formato de um item da lista, com a situação atual. A tela `/ingresso/[id]` consulta esse detalhe em cada abertura. Um link direto não depende de uma visita anterior ao perfil. As setas usam os IDs carregados do mesmo evento no perfil.

| Campo | Uso |
|---|---|
| `ticket_id` | Identificador `tkt_<uuid-v7>` do ingresso |
| `kind` | `paid` para pago, `guest_list` para Lista free |
| `ticket_type_name` | Nome do ingresso pago, nulo para Lista free |
| `entry_deadline_at`, `message` | Prazo de entrada e mensagem opcional da lista, nulos para pago |
| `checked_in_at` | Horário da entrada de um ingresso usado |
| `event` | `event_id`, `slug`, `name`, `starts_at`, `ends_at`, `status`, `venue` com `name`, `city`, `uf`, e `cover` com variantes ou `null` |

O detalhe real não inclui QR, lote, código curto, titular, CPF ou pedido. O front omite os dados ausentes. Em `400 invalid_ticket_id` ou `404 ticket_not_found`, oferecer retorno a **Meus ingressos**.

| `status` do ingresso | Situação | QR com evento publicado |
|---|---|---|
| `valid` | Válido | Sim |
| `refund_requested` | Estorno solicitado e aguardando decisão | Sim |
| `used` | Usado na portaria | Não |
| `expired` | Prazo de entrada ou portaria encerrados | Não |
| `cancelled` | Convite cancelado | Não |
| `refund_approved` | Estorno aprovado | Não |
| `refunded` | Estorno concluído | Não |

O cancelamento do evento pode manter o ingresso como `valid`. Conferir também `event.status` para indicar `cancelling` ou `cancelled`. Um convite expirado pode voltar a valer após prorrogação.

### 5.3 QR de entrada

`GET /customers/tickets/{ticket_id}/qr` retorna `{"qr":"ilq1..."}`. Consultar somente com evento `published` e ingresso elegível pela tabela. A tela codifica o texto recebido em modo byte com margem branca de quatro módulos. Não usar o identificador do ingresso como QR.

O QR exige conexão na abertura e pode ficar em cache apenas em memória JS (por até 10 minutos, junto com o detalhe do ingresso e as listas do perfil), desaparecendo ao atualizar a página, ao sair ou em `401`, sem persistir o conteúdo em `localStorage`/`sessionStorage`. Cada chamada à API pode gerar um texto diferente.

| Erro | Ação |
|---|---|
| `404 ticket_qr_not_found` | Reler o detalhe uma vez para mostrar a situação atual |
| `503 ticket_qr_unavailable` | Manter o ingresso sem QR e oferecer nova tentativa. A emissão depende da configuração do backend |
| `503 tickets_unavailable` ou `session_unavailable` | Permitir nova tentativa |
| `500 tickets_failed` | Registrar `x-request-id` quando disponível |

### 5.4 Avisos de convites

`GET /customers/guest-notices` retorna até 50 registros em `items`, do evento mais próximo ao mais distante. Ler a lista mantém os avisos pendentes. Cada item traz `guest_invite_id`, `promoter_name` (quem convidou), `quantity`, `entry_deadline_at` e `event` com identificação, slug, nome e horários.

Os avisos aparecem sempre na tela de perfil (`/perfil`), um convite por vez, abrindo o modal automaticamente assim que o cliente entra na conta, sem botão intermediário e sem confirmar a leitura ao listar. Links de convite (`/perfil`, `/convite` e `/convite/[slug]`) levam ao login quando não há sessão e retornam direto para `/perfil`. O modal apresenta os tickets em leque (até 5 visuais para convites de até 10) sem depender da foto do evento. Nenhum aviso aparece na página do evento nem na tela do QR. Falhas na consulta dos avisos não bloqueiam o acesso aos ingressos.

Como a sessão só informa `customer_id`, a saudação pode usar o primeiro nome do cadastro na mesma aba, vinculado ao identificador da conta em `sessionStorage`. Descartá-lo ao sair ou ao identificar outra conta. Sem nome confirmado, usar “Parabéns!”. O campo `promoter_name` identifica quem enviou o convite.

**Ver ingressos** abre a aba de próximos eventos e localiza o evento do convite. **Vou perder esse** e o fechamento do convite dispensam o aviso e mantêm os ingressos na conta. A API não oferece recusa ou cancelamento do convite. Essas ações confirmam somente o aviso exibido com `PUT /customers/guest-notices/{guest_invite_id}/seen`. O corpo contém apenas o prazo recebido.

```json
{"entry_deadline_at":"2027-01-10T02:30:00.123456+00:00"}
```

Repassar exatamente a string recebida. Converter para `Date` antes do envio perderia os microssegundos. A resposta `204` também cobre repetição e alteração do horário enquanto o aviso estava aberto. Se o prazo mudar, o convite reaparece na próxima leitura. Em `404 guest_notice_not_found`, atualizar a lista. Em falha temporária, repetir o PUT é seguro.

## 6. Pendências de produto

- Liberar o checkout real apenas quando os pagamentos tiverem contrato e a API de produção aceitar pedidos.
- Definir o retorno de dados adicionais da conta, a retomada de pagamentos pendentes e os campos de versão do aceite de termos e privacidade. Esses campos ainda não fazem parte de `POST /customers`.
- Manter ajuda, termos e privacidade alinhados aos textos oficiais da empresa. A tela de ajuda explica a entrada por QR e os convites de Lista free.
