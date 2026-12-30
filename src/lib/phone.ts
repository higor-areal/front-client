export function stripDigits(value: string): string {
  return value.replace(/\D/g, "");
}

function normalizeBrNationalDigits(raw: string): string {
  const digits = stripDigits(raw);
  if (digits.length >= 12 && digits.startsWith("55")) {
    return digits.slice(2, 13);
  }
  return digits.slice(0, 11);
}

export function formatBrPhone(raw: string): string {
  const digits = normalizeBrNationalDigits(raw);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function isValidBrWhatsApp(raw: string): boolean {
  const digits = normalizeBrNationalDigits(raw);
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  if (digits.length === 11 && digits[2] !== "9") return false;
  return true;
}

/**
 * Canonicalizes a Brazilian mobile number to 11 national digits (DDD + 9 + 8 digits).
 * A mesma regra da API mantém os fixos (prefixos 2 a 5) sem alteração.
 */
function canonicalBrMobileDigits(raw: string): string {
  const digits = normalizeBrNationalDigits(raw);
  if (digits.length === 10 && /^[6-9]$/.test(digits[2])) {
    return `${digits.slice(0, 2)}9${digits.slice(2)}`;
  }
  return digits;
}

export function toE164Br(raw: string): string {
  return `+55${canonicalBrMobileDigits(raw)}`;
}

export function maskContact(channel: "whatsapp" | "email", value: string): string {
  if (channel === "whatsapp") {
    const digits = normalizeBrNationalDigits(value);
    if (digits.length < 4) return value;
    const ddd = digits.slice(0, 2);
    const tail = digits.slice(-4);
    return `+55 (${ddd}) •••••-${tail}`;
  }
  const [user, domain] = value.trim().split("@");
  if (!user || !domain) return value;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}•••@${domain}`;
}
