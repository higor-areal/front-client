"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ChevronRightIcon,
  TicketIcon,
} from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import {
  loginIfExpired,
  selectTicketGroup,
  formatPhoneBr,
  getMe,
  isAccountPreview,
  listMyTickets,
  logout,
  type Customer,
} from "@/lib/account-api";
import {
  canShowQr, eventWarning, ticketLabels,
  type EventTickets, type TicketPage, type TicketPeriod,
} from "@/lib/tickets";
import { AccountMenu } from "./AccountMenu";
import { GuestNotices } from "./GuestNotices";
import { clearLastEventPath, readLastEventPath } from "@/lib/auth-flow";
import { formatEventSchedule, formatDateShort, formatTime } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import styles from "./Account.module.css";

type ListState =
  | { status: "loading" }
  | { status: "ready"; page: TicketPage; loadingMore?: boolean; moreError?: string }
  | { status: "error"; message: string };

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
  const [backEvent, setBackEvent] = useState<string | null>(null);
  const [tab, setTab] = useState<TicketPeriod>("upcoming");
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const request = useRef<AbortController | null>(null);
  const searched = useRef(new Set<string>());
  const [focusEvent, setFocusEvent] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("origem") === "convite") {
      clearLastEventPath();
      window.history.replaceState(null, "", `/perfil${window.location.hash}`);
    } else {
      const lastEvent = readLastEventPath();
      if (lastEvent) setBackEvent(lastEvent);
    }
    function syncAnchor() {
      const target = /^#evento-([a-zA-Z0-9_-]{1,64})$/.exec(window.location.hash);
      searched.current.clear();
      setFocusEvent(target?.[1] ?? "");
      setTab(window.location.hash === "#passados" ? "past" : "upcoming");
    }
    syncAnchor();
    window.addEventListener("hashchange", syncAnchor);
    getMe()
      .then((customer) => {
        if (active) setMe(customer);
      })
      .catch((err: unknown) => {
        if (!active || loginIfExpired(err, "/perfil")) return;
        setList({ status: "error", message: "Não foi possível carregar sua conta." });
      });
    return () => {
      active = false;
      window.removeEventListener("hashchange", syncAnchor);
    };
  }, []);

  const loadTickets = useCallback(async (period: TicketPeriod, previous?: TicketPage) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setList(previous
      ? { status: "ready", page: previous, loadingMore: true }
      : { status: "loading" });
    try {
      const page = await listMyTickets(period, controller.signal, previous);
      if (!controller.signal.aborted) setList({ status: "ready", page });
    } catch (err) {
      if (controller.signal.aborted || loginIfExpired(err, "/perfil")) return;
      const message = "Não foi possível carregar seus ingressos agora.";
      setList(previous
        ? { status: "ready", page: previous, moreError: message }
        : { status: "error", message });
    }
  }, []);

  useEffect(() => {
    if (me) void loadTickets(tab);
    return () => request.current?.abort();
  }, [me, tab, loadTickets]);

  useEffect(() => {
    if (list.status === "error" || (list.status === "ready" && list.moreError)) {
      shake(retryRef.current);
    }
  }, [list]);

  useEffect(() => {
    if (!focusEvent || tab !== "upcoming" || list.status !== "ready") return;
    const target = document.getElementById(`evento-${focusEvent}`);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
      setFocusEvent("");
    } else if (!list.loadingMore && !list.moreError) {
      // O convite pode estar depois dos primeiros 20 ingressos. Evitar um ciclo
      // se o servidor reiniciar a paginação por causa de um cursor inválido.
      const cursor = list.page.nextCursor;
      if (cursor && !searched.current.has(cursor)) {
        searched.current.add(cursor);
        void loadTickets("upcoming", list.page);
      } else {
        setFocusEvent("");
      }
    }
  }, [focusEvent, tab, list, loadTickets]);

  function viewInvitation(slug: string) {
    searched.current.clear();
    window.history.replaceState(null, "", `/perfil#evento-${encodeURIComponent(slug)}`);
    setFocusEvent(slug);
    if (tab !== "upcoming") {
      setList({ status: "loading" });
      setTab("upcoming");
    } else if (list.status !== "ready" || !list.page.groups.some((g) => g.event.slug === slug)) {
      void loadTickets("upcoming");
    }
  }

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
    }
  };

  const phone = formatPhoneBr(me?.phone);
  const firstName = me?.name?.split(/\s+/)[0];

  // Evita exibir o esqueleto do perfil antes de confirmar a sessão,
  // direcionando quem chega deslogado direto ao login sem piscar a tela.
  if (!me && !isAccountPreview && list.status === "loading") {
    return null;
  }

  return (
    <SiteShell
      backHref={backEvent}
      backLabel="Voltar"
      skipAuthHistory
      left={
        <span className={styles.topBrand}>
          <img src="/brand-icon.svg" alt="" width={22} height={22} />
          <span>Ingresso Livre</span>
        </span>
      }
      right={
        <AccountMenu
          customer={me}
          leaving={leaving}
          logoutError={logoutError}
          onLogout={handleLogout}
        />
      }
    >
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
      </header>

      {me && (
        <GuestNotices
          onView={viewInvitation}
        />
      )}

      <h2 className={styles.sectionTitle}>Meus ingressos</h2>

      <div className={styles.segmented} role="group" aria-label="Período">
        {(["upcoming", "past"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            className={[styles.segment, tab === t ? styles.segmentOn : ""].join(" ")}
            onClick={(e) => {
              if (t !== tab) {
                window.history.replaceState(null, "", t === "past" ? "/perfil#passados" : "/perfil");
                setFocusEvent("");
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

        {list.status === "ready" && list.page.groups.length === 0 && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>
              {tab === "upcoming" ? "Nenhum ingresso por aqui" : "Nenhum evento passado"}
            </p>
            <p className={styles.emptyText}>
              {tab === "upcoming"
                ? "Seus ingressos comprados e os convites de Lista free aparecem aqui."
                : "Ingressos de eventos que já aconteceram ficam guardados aqui."}
            </p>
          </div>
        )}

        {list.status === "ready" && (
          <>
            {list.page.groups.map((group) => (
              <EventGroup key={group.event.id} group={group} past={tab === "past"} />
            ))}
            {list.moreError && <p className={styles.moreError} role="alert">{list.moreError}</p>}
            {list.page.nextCursor && (
              <button
                ref={retryRef}
                type="button"
                className={styles.moreBtn}
                disabled={list.loadingMore}
                aria-busy={list.loadingMore}
                onClick={() => void loadTickets(tab, list.page)}
              >
                {list.loadingMore ? "Carregando…" : list.moreError ? "Tentar de novo" : "Carregar mais ingressos"}
              </button>
            )}
          </>
        )}
      </section>
    </SiteShell>
  );
}

function EventGroup({ group, past }: { group: EventTickets; past: boolean }) {
  const { event, tickets } = group;
  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const warning = eventWarning(event.status);
  return (
    <article
      id={`evento-${event.slug}`}
      aria-label={event.name}
      tabIndex={-1}
      className={styles.group}
    >
      <Link href={`/evento/${encodeURIComponent(event.slug)}`} className={styles.groupHero}>
        {event.coverUrl && <img src={event.coverUrl} alt="" className={styles.groupCover} />}
        <span className={styles.groupHeroText}>
          <span className={styles.groupName}>{event.name}</span>
          <span className={styles.groupMeta}>
            {schedule.short} · {event.venueName}
          </span>
          {warning && <span className={styles.warning}>{warning}</span>}
        </span>
      </Link>
      <ul className={styles.tickets}>
        {tickets.map((ticket, i) => {
          const entry = canShowQr(event, ticket) && !past;
          const meta = [ticket.batchLabel, ticket.holderName].filter(Boolean).join(" · ");
          return (
            <li key={ticket.ticketId}>
              <Link
                href={`/ingresso/${encodeURIComponent(ticket.ticketId)}`}
                className={styles.ticketRow}
                onClick={() => selectTicketGroup(group)}
              >
                {ticket.color ? (
                  <img
                    src={`/assets/ingressos/ingresso-${ticket.color}.svg`}
                    alt=""
                    width={36}
                    height={36}
                    className={styles.band}
                  />
                ) : (
                  <span className={styles.icon}><TicketIcon width={21} height={21} /></span>
                )}
                <span className={styles.ticketText}>
                  <span className={styles.ticketName}>
                    {ticket.ticketName}
                    {tickets.length > 1 && (
                      <span className={styles.ticketCount}>{i + 1}/{tickets.length}</span>
                    )}
                  </span>
                  {ticket.deadline && (
                    <span className={styles.ticketMeta}>
                      Entrada até {formatTime(ticket.deadline)} de {formatDateShort(ticket.deadline)} (Brasília)
                    </span>
                  )}
                  {meta && <span className={styles.ticketMeta}>{meta}</span>}
                  {ticket.status !== "valid" && (
                    <span className={styles.ticketMeta}>{ticketLabels[ticket.status]}</span>
                  )}
                </span>
                <span className={styles.openQr}>
                  {entry ? "QR Code" : "Ver"}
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
