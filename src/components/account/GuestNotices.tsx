"use client";

import { useEffect, useRef, useState } from "react";
import { getCachedGuestNotices, listGuestNotices, loginIfExpired } from "@/lib/account-api";
import type { GuestNotice } from "@/lib/tickets";
import { InviteSheet } from "./InviteSheet";
import styles from "./GuestNotices.module.css";

type Props = {
  onView: (slug: string) => void;
  onNoticeOpen?: (notice: GuestNotice) => void;
};

export function GuestNotices({ onView, onNoticeOpen }: Props) {
  const [items, setItems] = useState<GuestNotice[]>(() => getCachedGuestNotices() ?? []);
  const [active, setActive] = useState<GuestNotice | null>(null);
  const [paused, setPaused] = useState(false);
  const [revision, setRevision] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const notifiedRef = useRef(new Set<string>());
  const onNoticeOpenRef = useRef(onNoticeOpen);
  onNoticeOpenRef.current = onNoticeOpen;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const notices = await listGuestNotices(signal, { force: revision > 0 });
        if (!signal.aborted) setItems(notices);
      } catch (err) {
        if (signal.aborted) return;
        setItems([]);
        loginIfExpired(err, "/perfil");
      }
    }
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setPaused(false);
        setRevision((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [revision]);

  useEffect(() => {
    if (!active && !paused && items.length > 0) {
      setDismissed(false);
      setActive(items[0]);
    }
  }, [active, paused, items]);

  // Assim que um novo convite aparece na tela, avisa o perfil para recarregar
  // os ingressos em segundo plano enquanto o cliente lê o aviso.
  useEffect(() => {
    if (!active) return;
    const key = `${active.guest_invite_id}:${active.entry_deadline_at}`;
    if (notifiedRef.current.has(key)) return;
    notifiedRef.current.add(key);
    onNoticeOpenRef.current?.(active);
  }, [active]);

  useEffect(() => {
    if (!dismissed) return;
    const timer = window.setTimeout(() => setDismissed(false), 4500);
    return () => window.clearTimeout(timer);
  }, [dismissed]);

  function advance(showConfirmation: boolean) {
    if (!active) return;
    const { guest_invite_id, entry_deadline_at } = active;
    setItems((current) => current.filter((n) =>
      n.guest_invite_id !== guest_invite_id || n.entry_deadline_at !== entry_deadline_at,
    ));
    setDismissed(showConfirmation);
  }

  function finish(action: "view" | "dismiss" | "close" | "refresh") {
    if (!active) return;
    const { event } = active;
    if (action === "view") setPaused(true);
    setActive(null);
    if (action === "refresh") setRevision((n) => n + 1);
    if (action === "view") onView(event.slug);
  }

  return (
    <>
      {dismissed && (
        <p role="status" className={styles.confirmation}>
          Aviso fechado. O convite continua em Meus ingressos.
        </p>
      )}
      {active && (
        <InviteSheet
          key={`${active.guest_invite_id}:${active.entry_deadline_at}`}
          notice={active}
          onAdvance={advance}
          onFinish={finish}
        />
      )}
    </>
  );
}
