import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  canShowQr, eventWarning, groupTickets, isTicketValid, mapTicket, partitionTickets,
  resolveEventSiblings, seenRequest, ticketLabels, ticketQuery, visibleTicketCount,
} from "../src/lib/tickets.ts";
import { MemoryTtlCache, TICKET_CACHE_TTL_MS } from "../src/lib/ticket-cache.ts";

const event = {
  event_id: "event_1", slug: "festival", name: "Festival",
  starts_at: "2027-01-10T01:00:00Z", ends_at: "2027-01-10T04:00:00Z",
  venue: { name: "Galpão", city: "Manaus", uf: "AM" },
  status: "published", cover: { mobile: "capa.webp" },
};
const paid = {
  ticket_id: "tkt_1", kind: "paid", status: "valid", ticket_type_name: "Pista",
  checked_in_at: null, entry_deadline_at: null, message: null, event,
};
const guest = {
  ...paid, ticket_id: "tkt_2", kind: "guest_list", ticket_type_name: null,
  entry_deadline_at: "2027-01-10T01:45:00.123456+00:00", message: "Entrada pela rua lateral.",
};

describe("Meus ingressos", () => {
  it("mapeia ingresso pago e Lista free com campos nulos e sem inventar dados do titular", () => {
    const { event: mapped, ticket } = mapTicket(guest);
    assert.equal(mapped.coverUrl, "capa.webp");
    assert.equal(mapped.venueAddress, "Manaus · AM");
    assert.equal(ticket.ticketName, "Lista free");
    assert.equal(ticket.deadline, guest.entry_deadline_at);
    assert.equal(ticket.entryNotes, guest.message);
    assert.equal(ticket.holderName, undefined);
    assert.equal(ticket.qrPayload, undefined);
    const other = mapTicket({ ...paid, event: { ...event, cover: null } });
    assert.equal(other.event.coverUrl, undefined);
    assert.equal(other.ticket.ticketName, "Pista");
    assert.equal(other.ticket.deadline, undefined);
  });

  it("agrupa entre páginas, mantém a ordem e substitui uma repetição pela situação atual", () => {
    const first = groupTickets([guest, paid]);
    const used = { ...guest, status: "used", checked_in_at: "2027-01-10T01:20:00Z" };
    const more = groupTickets([
      used, { ...paid, ticket_id: "tkt_3" },
      { ...paid, ticket_id: "tkt_4", event: { ...event, event_id: "event_2" } },
    ], first);
    assert.deepEqual(more.map((g) => g.event.id), ["event_1", "event_2"]);
    assert.deepEqual(more[0].tickets.map((t) => t.ticketId), ["tkt_2", "tkt_1", "tkt_3"]);
    assert.equal(more[0].tickets[0].usedAt, used.checked_in_at);
    assert.equal(first[0].tickets[0].status, "valid");
    assert.equal(first[0].tickets.length, 2);
    assert.deepEqual(groupTickets([]), []);
  });

  it("usa period, limita a página e trata o cursor como texto opaco", () => {
    assert.equal(ticketQuery("past"), "/customers/tickets?period=past&limit=20");
    assert.equal(ticketQuery("upcoming", "a+b/=&"), "/customers/tickets?period=upcoming&limit=20&cursor=a%2Bb%2F%3D%26");
  });

  it("só permite QR para evento publicado e ingresso válido ou com estorno solicitado", () => {
    for (const status of Object.keys(ticketLabels)) {
      const { ticket } = mapTicket({ ...guest, status });
      for (const eventStatus of ["published", "cancelling", "cancelled", "finished"]) {
        assert.equal(canShowQr({ ...event, status: eventStatus }, ticket),
          eventStatus === "published" && ["valid", "refund_requested"].includes(status));
      }
    }
    assert.equal(eventWarning("cancelled"), "Evento cancelado");
    assert.equal(eventWarning("cancelling"), "Evento em cancelamento");
    assert.equal(eventWarning("published"), undefined);
  });

  it("confirma o convite certo, preservando fuso e microssegundos do prazo original", () => {
    const notice = { guest_invite_id: "ginv_1", entry_deadline_at: guest.entry_deadline_at };
    assert.deepEqual(seenRequest(notice), {
      path: "/customers/guest-notices/ginv_1/seen",
      body: { entry_deadline_at: "2027-01-10T01:45:00.123456+00:00" },
    });
  });

  it("separa ingressos válidos e inválidos mantendo a ordem recebida", () => {
    const validPaid = mapTicket(paid).ticket;
    const validGuest = mapTicket(guest).ticket;
    const usedGuest = mapTicket({ ...guest, ticket_id: "tkt_3", status: "used" }).ticket;
    const cancelledGuest = mapTicket({ ...guest, ticket_id: "tkt_4", status: "cancelled" }).ticket;
    const mappedEvent = mapTicket(paid).event;

    const split = partitionTickets(mappedEvent, [usedGuest, validPaid, cancelledGuest, validGuest]);
    assert.deepEqual(split.valid.map((t) => t.ticketId), ["tkt_1", "tkt_2"]);
    assert.deepEqual(split.invalid.map((t) => t.ticketId), ["tkt_3", "tkt_4"]);
    assert.equal(isTicketValid(mappedEvent, validPaid, false), true);
    assert.equal(isTicketValid(mappedEvent, validPaid, true), false);
    assert.equal(isTicketValid({ ...mappedEvent, status: "cancelled" }, validPaid, false), false);
  });

  it("mantém ingressos e QR em memória por 10 minutos, deduplica requisições e limpa ao invalidar", async () => {
    assert.equal(TICKET_CACHE_TTL_MS, 10 * 60 * 1000);
    const cache = new MemoryTtlCache(TICKET_CACHE_TTL_MS);
    let calls = 0;

    // Requisições concorrentes para o mesmo ingresso compartilham uma única chamada.
    const [a, b] = await Promise.all([
      cache.load("tkt_1", async () => {
        calls += 1;
        return "qr_1";
      }, { now: 1000 }),
      cache.load("tkt_1", async () => {
        calls += 1;
        return "qr_1_dup";
      }, { now: 1000 }),
    ]);
    assert.equal(a, "qr_1");
    assert.equal(b, "qr_1");
    assert.equal(calls, 1);

    // Dentro de 10 minutos, devolve do cache sem nova chamada.
    assert.equal(cache.get("tkt_1", 1000 + 9 * 60 * 1000), "qr_1");

    // Após 10 minutos, expira e permite nova consulta.
    assert.equal(cache.get("tkt_1", 1000 + 10 * 60 * 1000 + 1), undefined);

    // force: true ignora o cache e recarrega.
    cache.set("tkt_2", "old", 5000);
    const fresh = await cache.load("tkt_2", async () => "new", { force: true, now: 5100 });
    assert.equal(fresh, "new");

    // clear() descarta tudo (logout / 401).
    cache.clear();
    assert.equal(cache.get("tkt_2"), undefined);
  });

  it("resolve irmãos dinamicamente da seleção ou da lista em cache mesmo após pré-carregamento", () => {
    const grouped = groupTickets([
      { ...paid, ticket_id: "tkt_usado", status: "used" },
      { ...paid, ticket_id: "tkt_1", status: "valid" },
      { ...guest, ticket_id: "tkt_2", status: "valid" },
    ]);
    const page = { groups: grouped, nextCursor: null };

    // Sem seleção explícita (ex.: pré-carregamento em segundo plano no /perfil):
    // recupera todos os irmãos do evento já ordenando válidos antes de inválidos.
    const fromCache = resolveEventSiblings(
      "event_1",
      "tkt_1",
      undefined,
      [{ page, past: false }],
      [],
    );
    assert.deepEqual(
      fromCache.map((s) => s.ticketId),
      ["tkt_1", "tkt_2", "tkt_usado"],
    );

    // Com seleção explícita após o clique: sobrescreve qualquer fallback vazio anterior.
    const fromSelection = resolveEventSiblings(
      "event_1",
      "tkt_1",
      { eventId: "event_1", siblings: [{ ticketId: "tkt_1" }, { ticketId: "tkt_2" }] },
      [],
      [],
    );
    assert.deepEqual(
      fromSelection.map((s) => s.ticketId),
      ["tkt_1", "tkt_2"],
    );
  });

  it("limita a visualização de ingressos no envelope entre 1 e 5 mesmo para convites de até 10", () => {
    assert.equal(visibleTicketCount(0), 1);
    assert.equal(visibleTicketCount(1), 1);
    assert.equal(visibleTicketCount(2), 2);
    assert.equal(visibleTicketCount(3), 3);
    assert.equal(visibleTicketCount(4), 4);
    assert.equal(visibleTicketCount(5), 5);
    assert.equal(visibleTicketCount(6), 5);
    assert.equal(visibleTicketCount(10), 5);
  });

  it("exibe o convite automaticamente apenas na tela de perfil e redireciona rotas de convite ao perfil", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const eventPage = readFileSync(path.join(root, "src/app/evento/[slug]/page.tsx"), "utf8");
    const guestNotices = readFileSync(path.join(root, "src/components/account/GuestNotices.tsx"), "utf8");
    const accountView = readFileSync(path.join(root, "src/components/account/AccountView.tsx"), "utf8");
    const invitePage = readFileSync(path.join(root, "src/app/convite/page.tsx"), "utf8");
    const inviteSlugPage = readFileSync(path.join(root, "src/app/convite/[slug]/page.tsx"), "utf8");

    assert.doesNotMatch(eventPage, /\bGuestNotices\b/);
    assert.match(accountView, /<GuestNotices\b/);
    assert.match(accountView, /invalidateTicketsOnInvite\(\)/);
    assert.match(accountView, /onNoticeOpen=\{handleNoticeOpen\}/);
    assert.doesNotMatch(guestNotices, /Abrir convite/);
    assert.match(guestNotices, /onNoticeOpenRef\.current\?\.\(active\)/);
    assert.match(guestNotices, /<InviteSheet\b/);
    assert.match(invitePage, /redirect\("\/perfil\?origem=convite"\)/);
    assert.match(inviteSlugPage, /redirect\("\/perfil\?origem=convite"\)/);
  });
});
