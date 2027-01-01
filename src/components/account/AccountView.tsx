"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ChevronRightIcon,
  TicketIcon,
} from "@/components/Icons";
import { ProgressiveImage } from "@/components/site/ProgressiveImage";
import { SiteShell } from "@/components/site/SiteShell";
import {
  formatPhoneBr,
  getCachedMe,
  getCachedTicketList,
  getMe,
  getTicket,
  invalidateTicketsOnInvite,
  isAccountPreview,
  listMyTickets,
  loginIfExpired,
  logout,
  selectTicketGroup,
  type Customer,
} from "@/lib/account-api";
import { listOrderActivities, listSavedCards } from "@/lib/account-billing";
import { scheduleIdle } from "@/lib/nav-feedback";
import {
  eventWarning, partitionTickets, ticketLabels,
  type EventTickets, type TicketPage, type TicketPeriod,
} from "@/lib/tickets";
import { AccountMenu } from "./AccountMenu";
import { GuestNotices } from "./GuestNotices";
import { clearLastEventPath, readLastEventPath } from "@/lib/auth-flow";
import { formatEventSchedule } from "@/lib/event-api";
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
  const router = useRouter();
  const cachedMe = getCachedMe();
  const initialTab: TicketPeriod =
    cachedMe && typeof window !== "undefined" && window.location.hash === "#passados"
      ? "past"
      : "upcoming";
  const [me, setMe] = useState<Customer | null>(() => cachedMe ?? null);
  const [backEvent, setBackEvent] = useState<string | null>(null);
  const [tab, setTab] = useState<TicketPeriod>(initialTab);
  const [list, setList] = useState<ListState>(() => {
    const cached = cachedMe ? getCachedTicketList(initialTab) : undefined;
    return cached ? { status: "ready", page: cached } : { status: "loading" };
  });
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const request = useRef<AbortController | null>(null);
  const inviteRefreshing = useRef(false);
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
    if (!getCachedMe()) {
      getMe()
        .then((customer) => {
          if (active) setMe(customer);
        })
        .catch((err: unknown) => {
          if (!active || loginIfExpired(err, "/perfil")) return;
          setList({ status: "error", message: "Não foi possível carregar sua conta." });
        });
    }
    return () => {
      active = false;
      window.removeEventListener("hashchange", syncAnchor);
    };
  }, []);

  const loadTickets = useCallback(async (
    period: TicketPeriod,
    previous?: TicketPage,
    options?: { force?: boolean; silent?: boolean },
  ) => {
    if (!previous && !options?.force) {
      const cached = getCachedTicketList(period);
      if (cached) {
        request.current?.abort();
        setList({ status: "ready", page: cached });
        return;
      }
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (!options?.silent) {
      setList(previous
        ? { status: "ready", page: previous, loadingMore: true }
        : { status: "loading" });
    }
    try {
      const page = await listMyTickets(period, controller.signal, previous, options);
      if (!controller.signal.aborted) setList({ status: "ready", page });
    } catch (err) {
      if (controller.signal.aborted || loginIfExpired(err, "/perfil")) return;
      if (options?.silent) return;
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

  // Pré-carrega rotas e dados secundários em segundo plano quando a tela estiver pronta.
  useEffect(() => {
    if (!me || list.status !== "ready") return;
    const controller = new AbortController();
    const cancelIdle = scheduleIdle(() => {
      router.prefetch("/perfil/cartoes");
      router.prefetch("/perfil/pedidos");
      router.prefetch("/ajuda");

      const firstGroup = list.page.groups[0];
      if (firstGroup) {
        const { valid, invalid } = partitionTickets(firstGroup.event, firstGroup.tickets, tab === "past");
        const firstTicket = valid[0] ?? invalid[0];
        if (firstTicket) {
          router.prefetch(`/ingresso/${encodeURIComponent(firstTicket.ticketId)}`);
          void getTicket(firstTicket.ticketId, controller.signal).catch(() => {});
        }
      }

      const otherPeriod: TicketPeriod = tab === "upcoming" ? "past" : "upcoming";
      if (!getCachedTicketList(otherPeriod)) {
        void listMyTickets(otherPeriod, controller.signal).catch(() => {});
      }
      void listSavedCards().catch(() => {});
      void listOrderActivities().catch(() => {});
    }, 320);

    return () => {
      cancelIdle();
      controller.abort();
    };
  }, [me, list, tab, router]);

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

  const handleNoticeOpen = useCallback(() => {
    // Novo convite chegou com a tela já aberta: limpa o cache de listas/detalhes
    // e atualiza "Próximos" silenciosamente enquanto o modal está visível.
    invalidateTicketsOnInvite();
    if (tab === "upcoming") {
      inviteRefreshing.current = true;
      void loadTickets("upcoming", undefined, { force: true, silent: true }).finally(() => {
        inviteRefreshing.current = false;
      });
    } else {
      const controller = new AbortController();
      void listMyTickets("upcoming", controller.signal, undefined, { force: true }).catch(() => {});
    }
  }, [tab, loadTickets]);

  function viewInvitation(slug: string) {
    searched.current.clear();
    window.history.replaceState(null, "", `/perfil#evento-${encodeURIComponent(slug)}`);
    setFocusEvent(slug);
    if (tab !== "upcoming") {
      const cached = getCachedTicketList("upcoming");
      setList(cached ? { status: "ready", page: cached } : { status: "loading" });
      setTab("upcoming");
    } else if (!inviteRefreshing.current) {
      // Se o refresh de fundo já terminou, usa a lista atualizada; se ainda não houver cache, força nova leitura.
      const cached = getCachedTicketList("upcoming");
      if (cached) {
        setList({ status: "ready", page: cached });
      } else {
        void loadTickets("upcoming", undefined, { force: true, silent: list.status === "ready" });
      }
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
          onNoticeOpen={handleNoticeOpen}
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
              onClick={() => (me ? void loadTickets(tab, undefined, { force: true }) : window.location.reload())}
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
  const { valid, invalid } = partitionTickets(event, tickets, past);
  const ordered = [...valid, ...invalid];
  const first = ordered[0];
  if (!first) return null;

  const hasValid = valid.length > 0;
  const single = tickets.length === 1 ? first : null;

  return (
    <article
      id={`evento-${event.slug}`}
      aria-label={event.name}
      tabIndex={-1}
      className={[styles.group, hasValid ? "" : styles.groupInvalid].join(" ")}
    >
      <Link
        href={`/ingresso/${encodeURIComponent(first.ticketId)}`}
        className={styles.groupCard}
        onClick={() => selectTicketGroup({ event, tickets: ordered })}
      >
        <div className={styles.groupHero}>
          {event.coverUrl && (
            <ProgressiveImage
              src={event.coverUrl}
              alt=""
              wrapperClassName={styles.groupCover}
              className={styles.groupCoverImg}
              decoding="async"
            />
          )}
          <div className={styles.groupHeroText}>
            <div className={styles.statusRow}>
              {valid.length > 0 && (
                <span className={styles.validPill}>
                  <span className={styles.pillDot} aria-hidden="true" />
                  {single
                    ? first.status === "refund_requested"
                      ? "Estorno solicitado"
                      : "Válido"
                    : valid.length === 1
                      ? "1 válido"
                      : `${valid.length} válidos`}
                </span>
              )}
              {invalid.length > 0 && (
                <span className={styles.invalidPill}>
                  <span className={styles.pillDot} aria-hidden="true" />
                  {single
                    ? first.status !== "valid"
                      ? ticketLabels[first.status]
                      : "Inválido"
                    : invalid.length === 1
                      ? "1 inválido"
                      : `${invalid.length} inválidos`}
                </span>
              )}
            </div>
            <span className={styles.groupName}>{event.name}</span>
            <span className={styles.groupMeta}>
              {schedule.short} · {event.venueName}
            </span>
            {warning && <span className={styles.warning}>{warning}</span>}
          </div>
        </div>

        <div className={styles.groupFooter}>
          <span className={styles.footerInfo}>
            <TicketIcon width={16} height={16} />
            <span>
              {single
                ? single.ticketName
                : `${tickets.length} ingressos`}
            </span>
          </span>
          <span className={[styles.openQr, hasValid ? styles.openQrValid : ""].join(" ")}>
            {hasValid ? "QR Code" : "Ver"}
            <ChevronRightIcon width={16} height={16} />
          </span>
        </div>
      </Link>
    </article>
  );
}
