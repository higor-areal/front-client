import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatBrPhone, isValidBrWhatsApp, toE164Br } from "../src/lib/phone.ts";

describe("Brazilian WhatsApp phone normalization", () => {
  it("inserts the 9th digit automatically when omitted (10 national digits)", () => {
    assert.equal(isValidBrWhatsApp("(92) 9123-4567"), true);
    assert.equal(toE164Br("(92) 9123-4567"), "+5592991234567");
    assert.equal(toE164Br("(92) 99123-4567"), "+5592991234567");
  });

  it("handles pasted +55 numbers with and without the 9th digit", () => {
    assert.equal(toE164Br("+559291234567"), "+5592991234567");
    assert.equal(toE164Br("+5592991234567"), "+5592991234567");
    assert.equal(formatBrPhone("+5592991234567"), "(92) 99123-4567");
  });

  it("preserves DDD 55 numbers without stripping the area code", () => {
    assert.equal(toE164Br("(55) 99123-4567"), "+5555991234567");
    assert.equal(toE164Br("(55) 9123-4567"), "+5555991234567");
  });

  it("distingue celulares sem o nono dígito dos fixos como na API", () => {
    assert.equal(toE164Br("(92) 6123-4567"), "+5592961234567");
    assert.equal(toE164Br("(92) 5123-4567"), "+559251234567");
    assert.equal(toE164Br("(92) 2123-4567"), "+559221234567");
  });

  it("rejects invalid lengths and 11-digit numbers not starting with 9", () => {
    assert.equal(isValidBrWhatsApp("123"), false);
    assert.equal(isValidBrWhatsApp("(11) 81234-5678"), false);
  });
});
