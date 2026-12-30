"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRightIcon } from "@/components/Icons";
import { isAccountPreview, listGuestNotices, loginIfExpired } from "@/lib/account-api";
import { preloadSession } from "@/lib/customer-auth";
import type { EventDetails } from "@/lib/event-api";
import type { EventTickets, GuestNotice } from "@/lib/tickets";
import { InviteSheet, InvitationArt } from "./InviteSheet";
import styles from "./GuestNotices.module.css";

type Props = {
  onView?: (slug: string) => void;
  groups?: EventTickets[];
  currentEvent?: Pick<EventDetails, "slug" | "isExample" | "coverUrl">;
};

export function GuestNotices({ onView, groups, currentEvent }: Props) {
  const router = useRouter();
  const [items, setItems] = useState<GuestNotice[]>([]);
  const [opened, setOpened] = useState<GuestNotice | null>(null);
  const [revision, setRevision] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const notice = items[0];
  const profile = Boolean(onView);

  useEffect(() => {
    if (isAccountPreview && !profile && !currentEvent?.isExample) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      // O perfil já confirmou a conta. No evento, compartilhar a pré-verificação.
      if (!profile && !isAccountPreview && !(await preloadSession())) {
        if (!signal.aborted) setItems([]);
        return;
      }
      if (signal.aborted) return;
      try {
        const notices = await listGuestNotices(signal);
        if (!signal.aborted) setItems(notices);
      } catch (err) {
        if (signal.aborted) return;
        setItems([]);
        if (profile) loginIfExpired(err, "/perfil");
      }
    }
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") setRevision((n) => n + 1);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [profile, revision, currentEvent?.isExample]);

  useEffect(() => {
    if (!dismissed) return;
    const timer = window.setTimeout(() => setDismissed(false), 4500);
    return () => window.clearTimeout(timer);
  }, [dismissed]);

  function advance(showConfirmation: boolean) {
    if (!opened) return;
    const { guest_invite_id, entry_deadline_at } = opened;
    setItems((current) => current.filter((n) =>
      n.guest_invite_id !== guest_invite_id || n.entry_deadline_at !== entry_deadline_at,
    ));
    setDismissed(showConfirmation);
  }

  function finish(action: "view" | "dismiss" | "close" | "refresh") {
    if (!opened) return;
    const { event } = opened;
    setOpened(null);
    if (action === "refresh") setRevision((n) => n + 1);
    if (action === "view") {
      if (onView) onView(event.slug);
      else router.push(`/perfil#evento-${encodeURIComponent(event.slug)}`);
    }
  }

  return (
    <>
      {dismissed && (
        <p role="status" className={styles.confirmation}>
          Aviso fechado. O convite continua em Meus ingressos.
        </p>
      )}
      {notice && (
        <aside className={profile ? styles.panel : styles.eventPanel} aria-label="Convites de Lista free">
          <button
            type="button"
            className={styles.opener}
            aria-haspopup="dialog"
            aria-label="Abrir convite"
            aria-describedby="convite-resumo"
            onClick={() => {
              setDismissed(false);
              setOpened(notice);
            }}
          >
            <InvitationArt />
            <span className={styles.summary} id="convite-resumo">
              <strong>{isAccountPreview ? "Convite de exemplo" : "Você recebeu um convite!"}</strong>
              <span className={styles.eventName}>{notice.event.name}</span>
              {items.length > 1 && (
                <span className={styles.more}>
                  + {items.length - 1} {items.length === 2 ? "outro convite" : "outros convites"}
                </span>
              )}
            </span>
            <span className={styles.openLabel}>
              Abrir convite <ChevronRightIcon width={16} height={16} />
            </span>
          </button>
        </aside>
      )}
      {opened && (
        <InviteSheet
          notice={opened}
          coverUrl={currentEvent?.slug === opened.event.slug
            ? currentEvent.coverUrl
            : groups?.find(({ event }) => event.id === opened.event.event_id)?.event.coverUrl}
          onAdvance={advance}
          onFinish={finish}
        />
      )}
    </>
  );
}
