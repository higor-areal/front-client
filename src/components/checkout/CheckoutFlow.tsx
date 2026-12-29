"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import QRCode from "qrcode";
import { BackLink } from "@/components/site/BackLink";
import { Countdown } from "./Countdown";
import { PurchaseSuccess } from "./PurchaseSuccess";
import {
  AlertCircleIcon,
  CardIcon,
  CheckIcon,
  CalendarIcon,
  ClockIcon,
  CopyIcon,
  LockIcon,
  MapPinIcon,
  PixIcon,
  SpinnerIcon,
} from "@/components/Icons";
import { buildFlowHref } from "@/lib/auth-flow";
import {
  buildLines,
  cardBrand,
  CheckoutError,
  createOrder,
  formatCardNumber,
  formatCpf,
  formatExpiry,
  getOrderStatus,
  isCheckoutPreview,
  isValidCardNumber,
  isValidCpf,
  isValidExpiry,
  MAX_INSTALLMENTS,
  onlyDigits,
  payWithCard,
  startPix,
  type CheckoutLine,
  type Order,
  type PixCharge,
} from "@/lib/checkout-api";
import {
  formatBRL,
  WRISTBAND_COLORS,
  type TicketBatch,
  type WristbandColor,
} from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import { recordExamplePurchase } from "@/lib/account-api";
import styles from "./CheckoutFlow.module.css";

const SELECTION_KEY = "il_ticket_selection_v1";
const POLL_MS = 4000;

export interface CheckoutEvent {
  slug: string;
  name: string;
  coverUrl: string;
  schedule: string;
  venue: string;
  isExample: boolean;
}

export type CheckoutState =
  | { kind: "no-event" }
  | {
      kind: "ready";
      event: CheckoutEvent;
      batches: TicketBatch[];
      wanted: Record<string, number>;
      catalogError: string | null;
    };

type Phase =
  | { name: "reserving" }
  | { name: "form" }
  | { name: "pix"; charge: PixCharge }
  | { name: "paid"; method: "pix" | "card" }
  | { name: "expired" }
  | { name: "fatal"; message: string }
  | { name: "empty" };

type Method = "pix" | "card";
type FieldKey = "name" | "cpf" | "cardNumber" | "cardHolder" | "cardExpiry" | "cardCvv";

/* ---------- small hooks ---------- */

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function wristbandFor(batch: TicketBatch, index: number): WristbandColor {
  if (batch.color && WRISTBAND_COLORS.includes(batch.color)) return batch.color;
  return WRISTBAND_COLORS[index % WRISTBAND_COLORS.length];
}

function readStoredSelection(slug: string): Record<string, number> {
  try {
    const raw = window.sessionStorage.getItem(SELECTION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      slug?: string;
      items?: { batchId: string; qty: number }[];
    };
    if (parsed.slug !== slug || !Array.isArray(parsed.items)) return {};
    return Object.fromEntries(parsed.items.map((i) => [i.batchId, i.qty]));
  } catch {
    return {};
  }
}

function clearStoredSelection() {
  try {
    window.sessionStorage.removeItem(SELECTION_KEY);
  } catch {
    // ignore
  }
}

/* ---------- root ---------- */

export function CheckoutFlow({ state }: { state: CheckoutState }) {
  if (state.kind === "no-event") {
    return (
      <Shell backHref="/" backLabel="Início">
        <StatePanel
          tone="error"
          title="Não encontramos sua compra"
          text="O link está incompleto. Volte ao evento e escolha os ingressos de novo."
          action={
            <Link href="/" className={styles.primaryBtn}>
              Ver eventos
            </Link>
          }
        />
      </Shell>
    );
  }
  return <Checkout {...state} />;
}

function Checkout({
  event,
  batches,
  wanted,
  catalogError,
}: Extract<CheckoutState, { kind: "ready" }>) {
  const eventHref = `/evento/${event.slug}`;

  const [lines, setLines] = useState<CheckoutLine[] | null>(null);
  const [dropped, setDropped] = useState(0);
  const [order, setOrder] = useState<Order | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "reserving" });
  const [method, setMethod] = useState<Method>("pix");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorAttempt, setErrorAttempt] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});

  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [installments, setInstallments] = useState(1);

  const payRef = useRef<HTMLButtonElement>(null);
  const sidePayRef = useRef<HTMLButtonElement>(null);
  /** Shake the pay button the buyer can see (bottom bar or desktop card). */
  const shakePay = () =>
    shake(
      [payRef.current, sidePayRef.current].find(
        (el) => el && el.getClientRects().length > 0,
      ),
    );
  const formRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const goToLogin = useCallback(() => {
    const here = window.location.pathname + window.location.search;
    window.location.assign(
      buildFlowHref("/entrar", { event: event.slug, redirect: here }),
    );
  }, [event.slug]);

  /* Build the cart and reserve the tickets once. */
  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (catalogError) {
      setPhase({ name: "fatal", message: catalogError });
      return;
    }
    const source =
      Object.keys(wanted).length > 0 ? wanted : readStoredSelection(event.slug);
    const built = buildLines(batches, source);
    setLines(built.lines);
    setDropped(built.dropped);
    if (built.lines.length === 0) {
      setPhase(
        built.dropped > 0
          ? {
              name: "fatal",
              message:
                "Os ingressos escolhidos não estão mais à venda. Escolha outros.",
            }
          : { name: "empty" },
      );
      return;
    }
    createOrder(event.slug, built.lines)
      .then((o) => {
        setOrder(o);
        setPhase({ name: "form" });
      })
      .catch((err: unknown) => {
        if (err instanceof CheckoutError && err.code === "unauthorized") {
          goToLogin();
          return;
        }
        setPhase({
          name: "fatal",
          message:
            err instanceof Error
              ? err.message
              : "Não foi possível reservar seus ingressos agora.",
        });
      });
  }, [batches, catalogError, event.slug, goToLogin, wanted]);

  /* Countdown: reservation while filling, Pix expiry while waiting. */
  const deadline =
    phase.name === "pix"
      ? phase.charge.expiresAt
      : phase.name === "form"
        ? order?.expiresAt
        : undefined;
  const now = useNow(Boolean(deadline));
  const remaining = deadline ? new Date(deadline).getTime() - now : 0;

  useEffect(() => {
    if (deadline && remaining <= 0 && !submitting) setPhase({ name: "expired" });
  }, [deadline, remaining, submitting]);

  /* Pix: poll the order until paid. */
  useEffect(() => {
    if (phase.name !== "pix" || !order || isCheckoutPreview) return;
    let stop = false;
    const id = window.setInterval(async () => {
      try {
        const status = await getOrderStatus(order);
        if (stop) return;
        if (status === "paid") setPhase({ name: "paid", method: "pix" });
        else if (status === "expired" || status === "cancelled")
          setPhase({ name: "expired" });
      } catch (err) {
        if (err instanceof CheckoutError && err.code === "unauthorized") goToLogin();
      }
    }, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [phase.name, order, goToLogin]);

  useEffect(() => {
    if (phase.name !== "paid") return;
    clearStoredSelection();
    if (isCheckoutPreview && order && lines) {
      recordExamplePurchase({
        orderId: order.orderId,
        eventSlug: event.slug,
        holderName: name.trim() || "Cliente Exemplo",
        purchasedAt: new Date().toISOString(),
        items: lines.map((l, i) => ({
          batchId: l.batch.id,
          ticketName: l.batch.ticketName,
          batchLabel: l.batch.batchLabel ?? "",
          color: wristbandFor(l.batch, i),
          qty: l.qty,
        })),
      });
    }
    // Runs once when the payment is confirmed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.name]);

  const totalCents = useMemo(
    () => (lines ?? []).reduce((s, l) => s + l.totalCents, 0),
    [lines],
  );
  const ticketCount = (lines ?? []).reduce((s, l) => s + l.qty, 0);

  /* ---------- validation ---------- */

  const validate = () => {
    const next: Partial<Record<FieldKey, string>> = {};
    if (name.trim().split(/\s+/).filter(Boolean).length < 2)
      next.name = "Digite nome e sobrenome";
    if (!isValidCpf(cpf)) next.cpf = cpf ? "CPF inválido" : "Digite seu CPF";
    if (method === "card") {
      if (!isValidCardNumber(cardNumber))
        next.cardNumber = cardNumber ? "Número do cartão inválido" : "Digite o número do cartão";
      if (cardHolder.trim().length < 3) next.cardHolder = "Digite o nome impresso no cartão";
      if (!isValidExpiry(cardExpiry))
        next.cardExpiry = cardExpiry ? "Validade inválida" : "MM/AA";
      const cvvLen = cardBrand(cardNumber) === "Amex" ? 4 : 3;
      if (onlyDigits(cardCvv).length !== cvvLen) next.cardCvv = `${cvvLen} dígitos`;
    }
    setErrors(next);
    const keys = Object.keys(next) as FieldKey[];
    if (keys.length > 0) {
      for (const key of keys) {
        shake(formRef.current?.querySelector(`[data-field="${key}"]`));
      }
      const firstInput = formRef.current?.querySelector<HTMLInputElement>(
        `[data-field="${keys[0]}"] input`,
      );
      firstInput?.focus();
      return false;
    }
    return true;
  };

  const clearError = (key: FieldKey) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });

  /* ---------- pay ---------- */

  const handlePay = async () => {
    if (submitting || !order) return;
    setFormError(null);
    if (!validate()) {
      shakePay();
      return;
    }
    setSubmitting(true);
    const buyer = { name, cpf };
    try {
      if (method === "pix") {
        const charge = await startPix(order, buyer);
        setPhase({ name: "pix", charge });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        await payWithCard(order, buyer, {
          number: cardNumber,
          holder: cardHolder,
          expiry: cardExpiry,
          cvv: cardCvv,
          installments,
        });
        setPhase({ name: "paid", method: "card" });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      if (err instanceof CheckoutError && err.code === "unauthorized") {
        goToLogin();
        return;
      }
      if (err instanceof CheckoutError && err.code === "order_expired") {
        setPhase({ name: "expired" });
        return;
      }
      setFormError(
        err instanceof Error ? err.message : "Não foi possível pagar agora.",
      );
      setErrorAttempt((n) => n + 1);
      shakePay();
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- render ---------- */

  const timer =
    deadline && remaining > 0 ? (
      <Countdown
        remainingMs={remaining}
        label={phase.name === "pix" ? "Pix" : "Reserva"}
      />
    ) : null;

  if (phase.name === "reserving") {
    return (
      <Shell backHref={eventHref} backLabel="Evento">
        <div className={styles.reserving} role="status">
          <SpinnerIcon className={styles.spin} />
          Reservando seus ingressos…
        </div>
      </Shell>
    );
  }

  if (phase.name === "empty") {
    return (
      <Shell backHref={eventHref} backLabel="Evento">
        <StatePanel
          title="Nenhum ingresso escolhido"
          text="Escolha seus ingressos na página do evento para continuar."
          action={
            <Link href={eventHref} className={styles.primaryBtn}>
              Escolher ingressos
            </Link>
          }
        />
      </Shell>
    );
  }

  if (phase.name === "fatal") {
    return (
      <Shell backHref={eventHref} backLabel="Evento">
        <StatePanel
          tone="error"
          title="Não deu para continuar"
          text={phase.message}
          action={
            <Link href={eventHref} className={styles.primaryBtn}>
              Escolher outros ingressos
            </Link>
          }
        />
      </Shell>
    );
  }

  if (phase.name === "expired") {
    return (
      <Shell backHref={eventHref} backLabel="Evento">
        <StatePanel
          tone="error"
          icon={<ClockIcon />}
          title="O tempo acabou"
          text="Sua reserva expirou e os ingressos voltaram para a venda. Nenhum valor foi cobrado."
          action={
            <Link href={eventHref} className={styles.primaryBtn}>
              Escolher de novo
            </Link>
          }
        />
      </Shell>
    );
  }

  if (phase.name === "paid") {
    return <PurchaseSuccess ticketCount={ticketCount} />;
  }

  const summary = (
    <section className={styles.card} aria-label="Resumo da compra">
      <div className={styles.eventHero}>
        <img src={event.coverUrl} alt="" className={styles.eventCover} />
        <div className={styles.eventHeroText}>
          <span className={styles.eventName}>{event.name}</span>
          <span className={styles.eventMeta}>
            <CalendarIcon width={14} height={14} />
            {event.schedule}
          </span>
          {event.venue && (
            <span className={styles.eventMeta}>
              <MapPinIcon width={14} height={14} />
              {event.venue}
            </span>
          )}
        </div>
      </div>

      <ul className={styles.lines}>
        {(lines ?? []).map((line, i) => (
          <li key={line.batch.id} className={styles.line}>
            <img
              src={`/assets/ingressos/ingresso-${wristbandFor(line.batch, i)}.svg`}
              alt=""
              width={40}
              height={40}
              className={styles.lineBand}
            />
            <span className={styles.lineText}>
              <span className={styles.lineName}>{line.batch.ticketName}</span>
              <span className={styles.lineMeta}>
                {!line.batch.batchLabel ||
                /^lote\b/i.test(line.batch.batchLabel)
                  ? line.batch.batchLabel
                  : `Lote: ${line.batch.batchLabel}`}
              </span>
            </span>
            <span className={styles.lineRight}>
              <span className={styles.linePrice}>{formatBRL(line.totalCents)}</span>
              <span className={styles.lineQty}>
                {line.qty} × {formatBRL(line.unitCents)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className={styles.totalRow}>
        <span className={styles.totalLabel}>
          Total
          <span className={styles.totalNote}>
            {ticketCount === 1 ? "1 ingresso" : `${ticketCount} ingressos`} · taxas inclusas
          </span>
        </span>
        <strong className={styles.totalValue}>{formatBRL(totalCents)}</strong>
      </div>
    </section>
  );

  if (phase.name === "pix") {
    return (
      <Shell backHref={eventHref} backLabel="Evento" right={timer} split>
        <PixPanel
          charge={phase.charge}
          totalCents={totalCents}
          onSimulatePaid={() => setPhase({ name: "paid", method: "pix" })}
          onChangeMethod={() => setPhase({ name: "form" })}
        />
        <div className={styles.aside}>{summary}</div>
      </Shell>
    );
  }

  /* form */
  const brand = cardBrand(cardNumber);
  const installmentOptions = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1);

  const payLabel = submitting ? (
    <>
      <SpinnerIcon className={styles.spin} />
      {method === "pix" ? "Gerando Pix…" : "Processando…"}
    </>
  ) : method === "pix" ? (
    "Gerar Pix"
  ) : (
    <>
      <LockIcon width={16} height={16} />
      Pagar
    </>
  );

  const payBar = (
    <footer className={styles.payBar}>
      <div className={styles.payBarInner}>
        <div className={styles.payTotal}>
          <span className={styles.muted}>
            {ticketCount === 1 ? "1 ingresso" : `${ticketCount} ingressos`}
          </span>
          <strong>{formatBRL(totalCents)}</strong>
        </div>
        <button
          ref={payRef}
          type="button"
          className={styles.payBtn}
          onClick={() => void handlePay()}
          aria-busy={submitting}
        >
          {payLabel}
        </button>
      </div>
    </footer>
  );

  return (
    <Shell
      backHref={eventHref}
      backLabel="Evento"
      right={timer}
      bar={payBar}
      split
    >
      <h1 className={styles.pageTitle}>
        Pagamento
        {event.isExample && <span className={styles.exampleTag}>Exemplo</span>}
      </h1>

      {dropped > 0 && (
        <div className={styles.alertWarn} role="status">
          <AlertCircleIcon width={18} height={18} />
          {dropped === 1
            ? "Um ingresso saiu de venda e foi removido da compra."
            : `${dropped} ingressos saíram de venda e foram removidos da compra.`}
        </div>
      )}

      {/* Desktop: sticky summary + pay button. Below 1024px: display: contents. */}
      <div className={styles.aside}>
        {summary}
        <button
          ref={sidePayRef}
          type="button"
          className={`${styles.payBtn} ${styles.sidePayBtn}`}
          onClick={() => void handlePay()}
          aria-busy={submitting}
        >
          {payLabel}
        </button>
      </div>

      <div ref={formRef} className={styles.formArea}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Seus dados</h2>
          <Field
            id="nome"
            fieldKey="name"
            label="Nome completo"
            error={errors.name}
          >
            <input
              id="nome"
              className={styles.input}
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              placeholder="Como no documento"
            />
          </Field>
          <Field id="cpf" fieldKey="cpf" label="CPF" error={errors.cpf}>
            <input
              id="cpf"
              className={styles.input}
              inputMode="numeric"
              autoComplete="off"
              value={cpf}
              onChange={(e) => {
                setCpf(formatCpf(e.target.value));
                clearError("cpf");
              }}
              placeholder="000.000.000-00"
            />
          </Field>
          <p className={styles.hint}>O ingresso sai no seu nome e CPF.</p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Forma de pagamento</h2>
          <div className={styles.methods} role="radiogroup" aria-label="Forma de pagamento">
            <MethodTile
              active={method === "pix"}
              onSelect={() => setMethod("pix")}
              icon={<PixIcon />}
              title="Pix"
              sub="Aprovação na hora"
            />
            <MethodTile
              active={method === "card"}
              onSelect={() => setMethod("card")}
              icon={<CardIcon />}
              title="Cartão de crédito"
              sub={`Em até ${MAX_INSTALLMENTS}x sem juros`}
            />
          </div>

          {method === "card" && (
            <div className={styles.cardForm}>
              <Field
                id="cartao"
                fieldKey="cardNumber"
                label="Número do cartão"
                error={errors.cardNumber}
                suffix={brand && <span className={styles.brand}>{brand}</span>}
              >
                <input
                  id="cartao"
                  className={styles.input}
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={cardNumber}
                  onChange={(e) => {
                    setCardNumber(formatCardNumber(e.target.value));
                    clearError("cardNumber");
                  }}
                  placeholder="0000 0000 0000 0000"
                />
              </Field>
              <Field
                id="titular"
                fieldKey="cardHolder"
                label="Nome no cartão"
                error={errors.cardHolder}
              >
                <input
                  id="titular"
                  className={styles.input}
                  autoComplete="cc-name"
                  value={cardHolder}
                  onChange={(e) => {
                    setCardHolder(e.target.value.toUpperCase());
                    clearError("cardHolder");
                  }}
                  placeholder="NOME COMO NO CARTÃO"
                />
              </Field>
              <div className={styles.fieldPair}>
                <Field
                  id="validade"
                  fieldKey="cardExpiry"
                  label="Validade"
                  error={errors.cardExpiry}
                >
                  <input
                    id="validade"
                    className={styles.input}
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    value={cardExpiry}
                    onChange={(e) => {
                      setCardExpiry(formatExpiry(e.target.value));
                      clearError("cardExpiry");
                    }}
                    placeholder="MM/AA"
                  />
                </Field>
                <Field id="cvv" fieldKey="cardCvv" label="CVV" error={errors.cardCvv}>
                  <input
                    id="cvv"
                    className={styles.input}
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    value={cardCvv}
                    onChange={(e) => {
                      setCardCvv(onlyDigits(e.target.value).slice(0, 4));
                      clearError("cardCvv");
                    }}
                    placeholder="123"
                  />
                </Field>
              </div>
              <label className={styles.field} htmlFor="parcelas">
                <span className={styles.label}>Parcelas</span>
                <span className={styles.inputShell}>
                  <select
                    id="parcelas"
                    className={`${styles.input} ${styles.select}`}
                    value={installments}
                    onChange={(e) => setInstallments(Number(e.target.value))}
                  >
                    {installmentOptions.map((n) => (
                      <option key={n} value={n}>
                        {n}x de {formatBRL(Math.ceil(totalCents / n))} sem juros
                      </option>
                    ))}
                  </select>
                </span>
              </label>
              {isCheckoutPreview && (
                <p className={styles.hint}>
                  Exemplo: qualquer cartão válido é aprovado; final 0000 é recusado.
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {formError && (
        <div className={styles.alertError} role="alert" key={errorAttempt}>
          <AlertCircleIcon width={18} height={18} />
          {formError}
        </div>
      )}

    </Shell>
  );
}

/* ---------- pieces ---------- */

function Shell({
  backHref,
  right,
  bar,
  split = false,
  children,
}: {
  backHref: string;
  backLabel?: string;
  right?: ReactNode;
  bar?: ReactNode;
  /** Two columns on desktop: content left, `.aside` right. */
  split?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={split ? `${styles.page} ${styles.split}` : styles.page}>
      <header className={styles.topBar}>
        <BackLink
          fallbackHref={backHref}
          label="Voltar"
          className={styles.back}
          skipAuthHistory
        />
        {right}
      </header>
      <main className={styles.column}>{children}</main>
      {bar}
    </div>
  );
}

function StatePanel({
  title,
  text,
  action,
  icon,
  tone,
}: {
  title: string;
  text: string;
  action: ReactNode;
  icon?: ReactNode;
  tone?: "error";
}) {
  return (
    <div
      className={[styles.statePanel, tone === "error" ? "il-shake" : ""]
        .filter(Boolean)
        .join(" ")}
      role={tone === "error" ? "alert" : "status"}
    >
      <span
        className={[styles.stateIcon, tone === "error" ? styles.stateIconError : ""]
          .filter(Boolean)
          .join(" ")}
      >
        {icon ?? <AlertCircleIcon />}
      </span>
      <h1 className={styles.stateTitle}>{title}</h1>
      <p className={styles.stateText}>{text}</p>
      {action}
    </div>
  );
}

function Field({
  id,
  fieldKey,
  label,
  error,
  suffix,
  children,
}: {
  id: string;
  fieldKey: FieldKey;
  label: string;
  error?: string;
  suffix?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <span
        data-field={fieldKey}
        className={[styles.inputShell, error ? styles.inputShellError : ""]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
        {suffix}
      </span>
      {error && (
        <span className={styles.fieldError} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

function MethodTile({
  active,
  onSelect,
  icon,
  title,
  sub,
}: {
  active: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      className={[styles.method, active ? styles.methodActive : ""]
        .filter(Boolean)
        .join(" ")}
      onClick={(e) => {
        onSelect();
        pop(e.currentTarget.querySelector("[data-radio]"));
      }}
    >
      <span className={styles.methodIcon}>{icon}</span>
      <span className={styles.methodText}>
        <span className={styles.methodTitle}>{title}</span>
        <span className={styles.methodSub}>{sub}</span>
      </span>
      <span className={styles.radio} data-radio aria-hidden="true" />
    </button>
  );
}

function PixPanel({
  charge,
  totalCents,
  onSimulatePaid,
  onChangeMethod,
}: {
  charge: PixCharge;
  totalCents: number;
  onSimulatePaid: () => void;
  onChangeMethod: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyRef = useRef<HTMLButtonElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const copiedTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(charge.copyPaste, {
      margin: 1,
      width: 480,
      errorCorrectionLevel: "M",
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
      window.clearTimeout(copiedTimer.current);
    };
  }, [charge.copyPaste]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(charge.copyPaste);
      setCopied(true);
      pop(copyRef.current);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2400);
    } catch {
      shake(copyRef.current);
      codeRef.current?.select();
    }
  };

  return (
    <section className={styles.pix} aria-labelledby="pix-titulo">
      <div className={styles.pixHead}>
        <h1 id="pix-titulo" className={styles.pageTitle}>
          Pague com Pix
        </h1>
        <p className={styles.pixAmount}>{formatBRL(totalCents)}</p>
      </div>

      <div className={styles.qrBox}>
        {qr ? (
          <img src={qr} alt="QR Code do Pix" className={styles.qr} width={240} height={240} />
        ) : (
          <span className={styles.qrLoading}>
            <SpinnerIcon className={styles.spin} />
          </span>
        )}
      </div>

      <div className={styles.copyRow}>
        <input
          ref={codeRef}
          className={styles.copyCode}
          value={charge.copyPaste}
          readOnly
          aria-label="Código Pix copia e cola"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button
          ref={copyRef}
          type="button"
          className={[styles.copyBtn, copied ? styles.copyBtnDone : ""]
            .filter(Boolean)
            .join(" ")}
          onClick={() => void copy()}
        >
          {copied ? (
            <>
              <CheckIcon width={16} height={16} />
              Copiado
            </>
          ) : (
            <>
              <CopyIcon width={16} height={16} />
              Copiar código
            </>
          )}
        </button>
      </div>

      <div className={styles.waiting} role="status">
        <span className={styles.waitingDot} aria-hidden="true" />
        Aguardando pagamento…
      </div>

      <ol className={styles.steps}>
        <li>Abra o app do seu banco e escolha Pix.</li>
        <li>Escaneie o QR Code ou cole o código.</li>
        <li>Confirme. Esta tela atualiza sozinha.</li>
      </ol>

      {isCheckoutPreview && (
        <button type="button" className={styles.secondaryBtn} onClick={onSimulatePaid}>
          Simular pagamento aprovado (exemplo)
        </button>
      )}
      <button type="button" className={styles.linkBtn} onClick={onChangeMethod}>
        Trocar forma de pagamento
      </button>
    </section>
  );
}
