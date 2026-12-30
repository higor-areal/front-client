---
version: 1
slug: "src-components-account-accountview-tsx"
primary_target: "src/components/account/AccountView.tsx"
related_targets: ["src/components/account/TicketView.tsx","src/components/account/GuestNotices.tsx","src/components/account/InviteSheet.tsx","src/app/perfil/page.tsx","src/app/ingresso/[id]/page.tsx"]
---

# Meus ingressos e Lista Free

Modo Operate. Extensão de /perfil e /ingresso/[id] para quem consulta convites e apresenta o ingresso pelo celular na portaria. Preservar o catálogo, a autenticação, o retorno ao evento e a demonstração local. O contrato da API do cliente rege a disponibilidade de cada ingresso.

## Direction contract

- **THESIS** Abrir o ingresso certo em poucos toques, mesmo na fila, com a luz baixa.
- **OWN-WORLD** Monocromo Puro, Inter local, números tabulares, divisórias finas, abas rebaixadas e arte do próprio evento. QR escuro com margem branca.
- **STORY** Abrir o envelope e receber a saudação com foto, nome do evento, data, quantidade de ingressos, prazo e quem convidou. Escolher o evento, abrir o ingresso e alternar pelos demais. Se a entrada estiver indisponível, entender o motivo e o próximo passo.
- **FIRST VIEWPORT** Perfil em 560 px com conta, envelope pendente, abas e ingressos agrupados. Bilhete de 440 px com data, local, prazo da lista e QR após o picote. No celular, o convite sobe sobre a página após o toque, com confetes monocromáticos na capa. Respeitar movimento reduzido. Sem avisos sobre o QR.
- **FORM** Extensão das telas existentes, seed: none (pinned), “mantenha nosso estilo e regras”. “No evento e no perfil, sem cobrir o QR”. “Mostrar um por vez, com opção de ver os ingressos e fechar”. “Vou perder esse” dispensa o aviso e mantém o ingresso.
- **FINISH** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
