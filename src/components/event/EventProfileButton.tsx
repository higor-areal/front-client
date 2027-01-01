"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SpinnerIcon, UserIcon } from "@/components/Icons";
import { getCachedMe, getCachedTicketList, getMe, listMyTickets } from "@/lib/account-api";
import { clearAuthDone, saveLastEventPath } from "@/lib/auth-flow";
import {
  getCachedSessionStatus,
  isAuthLive,
  preloadSession,
  subscribeSessionStatus,
  type SessionStatus,
} from "@/lib/customer-auth";
import { notifyNavigationStart, scheduleIdle } from "@/lib/nav-feedback";

const PROFILE_HREF = "/perfil";
const LOGIN_TO_PROFILE_HREF = "/entrar?redirect=%2Fperfil";

export function EventProfileButton({ className }: { className: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>(() => getCachedSessionStatus());
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    saveLastEventPath(window.location.pathname);
    clearAuthDone();

    if (!isAuthLive) {
      router.prefetch(PROFILE_HREF);
      return;
    }

    const unsubscribe = subscribeSessionStatus(setStatus);
    void preloadSession();

    const refresh = () => {
      void preloadSession(true);
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  // Pré-carrega a rota e o cache em memória do perfil em segundo plano após a página estabilizar.
  useEffect(() => {
    if (isAuthLive && status === "unauthenticated") {
      router.prefetch(LOGIN_TO_PROFILE_HREF);
      return;
    }
    if (isAuthLive && status !== "authenticated") return;

    const controller = new AbortController();
    const cancelIdle = scheduleIdle(() => {
      router.prefetch(PROFILE_HREF);
      if (!getCachedMe()) {
        void getMe().catch(() => {});
      }
      if (!getCachedTicketList("upcoming")) {
        void listMyTickets("upcoming", controller.signal).catch(() => {});
      }
    }, 450);

    return () => {
      cancelIdle();
      controller.abort();
    };
  }, [status, router]);

  const handleClick = async () => {
    if (busyRef.current) return;
    notifyNavigationStart();
    if (!isAuthLive) {
      router.push(PROFILE_HREF);
      return;
    }
    const cached = getCachedSessionStatus();
    if (cached === "authenticated") {
      router.push(PROFILE_HREF);
      return;
    }
    if (cached === "unauthenticated") {
      router.push(LOGIN_TO_PROFILE_HREF);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const loggedIn = await preloadSession();
      router.push(loggedIn ? PROFILE_HREF : LOGIN_TO_PROFILE_HREF);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-busy={busy}
      onClick={() => void handleClick()}
      aria-label={status === "unauthenticated" ? "Entrar na minha conta" : "Meus ingressos"}
    >
      {busy ? <SpinnerIcon width={18} height={18} /> : <UserIcon />}
    </button>
  );
}
