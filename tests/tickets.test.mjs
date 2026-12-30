import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canShowQr, eventWarning, groupTickets, mapTicket, seenRequest, ticketLabels, ticketQuery,
} from "../src/lib/tickets.ts";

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
});
