"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ChevronRightIcon,
  LogOutIcon,
  SpinnerIcon,
  TicketIcon,
} from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import {
  AccountError,
  formatPhoneBr,
  getMe,
  isAccountPreview,
  listMyTickets,
  logout,
  type Customer,
  type EventTickets,
  type Ticket,
} from "@/lib/account-api";
import { readLastEventPath } from "@/lib/auth-flow";
import { formatEventSchedule } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import styles from "./Account.module.css";

type Tab = "upcoming" | "past";

type ListState =
  | { status: "loading" }
  | { status: "ready"; groups: EventTickets[] }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

const LOGIN_HREF = "/entrar?redirect=%2Fperfil";

const STATUS_LABEL: Record<Ticket["status"], string | null> = {
  valid: null,
  used: "Usado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

function initials(name?: string) {
  if (!name) return null;
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function AccountView() {
  const [me, setMe] = useState<Customer | null>(null);
  const [backFallback, setBackFallback] = useState("/");
  const [tab, setTab] = useState<Tab>("upcoming");
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const logoutRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const toLogin = useCallback(() => window.location.replace(LOGIN_HREF), []);

  useEffect(() => {
    const lastEvent = readLastEventPath();
    if (lastEvent) setBackFallback(lastEvent);
    getMe()
      .then(setMe)
      .catch((err: unknown) => {
        if (err instanceof AccountError && err.code === "unauthorized") toLogin();
        else
          setList({
            status: "error",
            message: err instanceof Error ? err.message : "Não foi possível carregar sua conta.",
          });
      });
  }, [toLogin]);

  const loadTickets = useCallback(
    async (which: Tab) => {
      setList({ status: "loading" });
      try {
        setList({ status: "ready", groups: await listMyTickets(which) });
      } catch (err) {
        if (err instanceof AccountError && err.code === "unauthorized") return toLogin();
        if (err instanceof AccountError && err.code === "unavailable") {
          setList({ status: "unavailable", message: err.message });
          return;
        }
        setList({
          status: "error",
          message: err instanceof Error ? err.message : "Não foi possível carregar seus ingressos.",
        });
        shake(retryRef.current);
      }
    },
    [toLogin],
  );

  useEffect(() => {
    if (me) void loadTickets(tab);
  }, [me, tab, loadTickets]);

  const handleLogout = async () => {
    if (leaving) return;
    setLogoutError(null);
    setLeaving(true);
    try {
      await logout();
      window.location.replace(isAccountPreview ? "/" : "/entrar");
    } catch (err) {
      setLeaving(false);
      setLogoutError(err instanceof Error ? err.message : "Não foi possível sair agora.");
      shake(logoutRef.current);
    }
  };

  const phone = formatPhoneBr(me?.phone);
  const firstName = me?.name?.split(/\s+/)[0];

  return (
    <SiteShell backHref={backFallback} backLabel="Voltar" skipAuthHistory>
      <header className={styles.head}>
        <span className={styles.avatar} aria-hidden="true">
          {initials(me?.name) ?? <TicketIcon width={18} height={18} />}
        </span>
        <div className={styles.headText}>
          <h1 className={styles.title}>
            {me ? (firstName ? `Olá, ${firstName}` : "Minha conta") : "\u00a0"}
            {me?.isExample && <span className={styles.exampleTag}>Exemplo</span>}
          </h1>
          <p className={styles.headSub}>{me ? phone ?? "Conta conectada" : "\u00a0"}</p>
          {me?.cpfMasked && <p className={styles.headSub}>CPF {me.cpfMasked}</p>}
        </div>
        <button
          ref={logoutRef}
          type="button"
          className={styles.logoutBtn}
          onClick={() => void handleLogout()}
          disabled={!me}
          aria-busy={leaving}
        >
          {leaving ? <SpinnerIcon className={styles.spin} /> : <LogOutIcon />}
          Sair
        </button>
      </header>

      {logoutError && (
        <p className={styles.inlineError} role="alert">
          <AlertCircleIcon width={16} height={16} />
          {logoutError}
        </p>
      )}

      <h2 className={styles.sectionTitle}>Meus ingressos</h2>

      <div className={styles.segmented} role="tablist" aria-label="Período">
        {(["upcoming", "past"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={[styles.segment, tab === t ? styles.segmentOn : ""].join(" ")}
            onClick={(e) => {
              if (t !== tab) {
                setTab(t);
                pop(e.currentTarget);
              }
            }}
          >
            {t === "upcoming" ? "Próximos" : "Passados"}
          </button>
        ))}
      </div>

      <section className={styles.list} aria-live="polite" aria-busy={list.status === "loading"}>
        {list.status === "loading" && (
          <div className={styles.skeleton} aria-hidden="true">
            <span className={styles.skelHero} />
            <span className={styles.skelRow} />
            <span className={styles.skelRow} />
          </div>
        )}

        {list.status === "unavailable" && (
          <div className={styles.notice}>
            <TicketIcon width={20} height={20} />
            <p>{list.message}</p>
          </div>
        )}

        {list.status === "error" && (
          <div className={styles.errorBox} role="alert">
            <AlertCircleIcon width={18} height={18} />
            <p>{list.message}</p>
            <button
              ref={retryRef}
              type="button"
              className={styles.retryBtn}
              onClick={() => (me ? void loadTickets(tab) : window.location.reload())}
            >
              Tentar de novo
            </button>
          </div>
        )}

        {list.status === "ready" && list.groups.length === 0 && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>
              {tab === "upcoming" ? "Nenhum ingresso por aqui" : "Nenhum evento passado"}
            </p>
            <p className={styles.emptyText}>
              {tab === "upcoming"
                ? "Quando você comprar ingressos, eles aparecem aqui com o QR Code de entrada."
                : "Ingressos de eventos que já aconteceram ficam guardados aqui."}
            </p>
          </div>
        )}

        {list.status === "ready" &&
          list.groups.map((group) => (
            <EventGroup key={group.event.slug} group={group} past={tab === "past"} />
          ))}
      </section>
    </SiteShell>
  );
}

function EventGroup({ group, past }: { group: EventTickets; past: boolean }) {
  const { event, tickets } = group;
  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  return (
    <article className={[styles.group, past ? styles.groupPast : ""].join(" ")}>
      <Link href={`/evento/${event.slug}`} className={styles.groupHero}>
        {event.coverUrl && <img src={event.coverUrl} alt="" className={styles.groupCover} />}
        <span className={styles.groupHeroText}>
          <span className={styles.groupName}>{event.name}</span>
          <span className={styles.groupMeta}>
            {schedule.short} · {event.venueName}
          </span>
        </span>
      </Link>

      <ul className={styles.tickets}>
        {tickets.map((t, i) => {
          const status = STATUS_LABEL[t.status];
          return (
            <li key={t.ticketId}>
              <Link href={`/ingresso/${encodeURIComponent(t.ticketId)}`} className={styles.ticketRow}>
                <img
                  src={`/assets/ingressos/ingresso-${t.color ?? "azul"}.svg`}
                  alt=""
                  width={36}
                  height={36}
                  className={styles.band}
                />
                <span className={styles.ticketText}>
                  <span className={styles.ticketName}>
                    {t.ticketName}
                    <span className={styles.ticketCount}>
                      {i + 1}/{tickets.length}
                    </span>
                  </span>
                  <span className={styles.ticketMeta}>
                    {/^lote\b/i.test(t.batchLabel) ? t.batchLabel : `Lote: ${t.batchLabel}`} · {t.holderName}
                  </span>
                </span>
                {status && <span className={styles.statusTag}>{status}</span>}
                <span className={styles.openQr}>
                  {past ? "Ver" : "QR Code"}
                  <ChevronRightIcon width={16} height={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
