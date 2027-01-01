import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  filterOrdersByTab,
  formatActivityTimestamp,
  formatAmountBrl,
  formatAmountPlain,
  formatShortDayMonth,
  parseCardExpiry,
  removeCardFromList,
  setDefaultCardInList,
} from "../src/lib/billing-helpers.ts";

const sampleCards = [
  {
    id: "c1",
    brand: "Mastercard",
    label: "Mastercard Black",
    holderName: "Bia Exemplo",
    last4: "3546",
    expMonth: "05",
    expYear: "32",
    isDefault: true,
    addedAt: "2026-09-26T18:10:00-03:00",
  },
  {
    id: "c2",
    brand: "Visa",
    label: "Visa Platinum",
    holderName: "Bia Exemplo",
    last4: "8912",
    expMonth: "11",
    expYear: "29",
    isDefault: false,
    addedAt: "2026-10-14T14:22:00-03:00",
  },
];

const sampleOrders = [
  {
    id: "o1",
    orderCode: "ORD-1",
    eventName: "Pagodin",
    dateIso: "2026-11-28T21:08:00-03:00",
    amountCents: 12000,
    status: "paid",
    paymentLabel: "Cartão •••• 3546",
    itemsSummary: "2× Pista",
  },
  {
    id: "o2",
    orderCode: "ORD-2",
    eventName: "Festival",
    dateIso: "2026-08-19T16:40:00-03:00",
    amountCents: 15000,
    status: "refunded",
    paymentLabel: "Cartão •••• 8912",
    itemsSummary: "1× Frontstage",
  },
];

describe("Cartões e pedidos da conta", () => {
  it("formata valores e datas no padrão pt-BR (Brasília)", () => {
    assert.equal(formatAmountPlain(12000), "120,00");
    assert.equal(formatAmountBrl(12000), "R$ 120,00");
    assert.match(formatActivityTimestamp("2026-11-28T21:08:00-03:00"), /28 de nov\. às 21:08/i);
    assert.match(formatShortDayMonth("2026-09-26T18:10:00-03:00"), /26 de set\./i);
  });

  it("interpreta validade MM/AA e rejeita meses inválidos", () => {
    assert.deepEqual(parseCardExpiry("05/32"), { expMonth: "05", expYear: "32" });
    assert.equal(parseCardExpiry("13/32"), null);
    assert.equal(parseCardExpiry("00/32"), null);
    assert.equal(parseCardExpiry("5/32"), null);
  });

  it("filtra pedidos por aba mantendo a ordem original", () => {
    assert.equal(filterOrdersByTab(sampleOrders, "all").length, 2);
    assert.deepEqual(
      filterOrdersByTab(sampleOrders, "paid").map((o) => o.id),
      ["o1"],
    );
    assert.deepEqual(
      filterOrdersByTab(sampleOrders, "other").map((o) => o.id),
      ["o2"],
    );
  });

  it("redefine o cartão padrão ao trocar ou remover o padrão atual", () => {
    const switched = setDefaultCardInList(sampleCards, "c2");
    assert.deepEqual(
      switched.map((c) => [c.id, c.isDefault]),
      [["c1", false], ["c2", true]],
    );

    const afterRemove = removeCardFromList(sampleCards, "c1");
    assert.deepEqual(
      afterRemove.map((c) => [c.id, c.isDefault]),
      [["c2", true]],
    );
  });

  it("mantém dados de cartões apenas em memória JS sem gravar em localStorage", () => {
    const billingSrc = readFileSync(
      path.join(process.cwd(), "src/lib/account-billing.ts"),
      "utf8",
    );
    const cardsSrc = readFileSync(
      path.join(process.cwd(), "src/components/account/CardsView.tsx"),
      "utf8",
    );
    assert.doesNotMatch(billingSrc, /localStorage|sessionStorage/);
    assert.doesNotMatch(cardsSrc, /localStorage|sessionStorage/);
  });
});
