"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UserIcon } from "@/components/Icons";
import { clearAuthDone, saveLastEventPath } from "@/lib/auth-flow";
import {
  getCachedSessionStatus,
  isAuthLive,
  preloadSession,
  subscribeSessionStatus,
  type SessionStatus,
} from "@/lib/customer-auth";

const PROFILE_HREF = "/perfil";
const LOGIN_TO_PROFILE_HREF = "/entrar?redirect=%2Fperfil";

export function EventProfileButton({ className }: { className: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>(() => getCachedSessionStatus());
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

  useEffect(() => {
    if (!isAuthLive) return;
    if (status === "authenticated") router.prefetch(PROFILE_HREF);
    else if (status === "unauthenticated") router.prefetch(LOGIN_TO_PROFILE_HREF);
  }, [status, router]);

  const handleClick = async () => {
    if (busyRef.current) return;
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
    try {
      const loggedIn = await preloadSession();
      router.push(loggedIn ? PROFILE_HREF : LOGIN_TO_PROFILE_HREF);
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <button
      type="button"
      className={className}
      onClick={() => void handleClick()}
      aria-label={status === "unauthenticated" ? "Entrar na minha conta" : "Meus ingressos"}
    >
      <UserIcon />
    </button>
  );
}
