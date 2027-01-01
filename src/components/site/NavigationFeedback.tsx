"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeNavigationStart } from "@/lib/nav-feedback";
import styles from "./NavigationFeedback.module.css";

type Phase = "idle" | "loading" | "finishing";

/**
 * Linha minimalista no topo da viewport que reage instantaneamente a cada
 * troca de rota (toque em Link, Voltar ou navegação programática) usando apenas
 * transform/opacity na GPU.
 */
export function NavigationFeedback() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const prevPathRef = useRef(pathname);
  const safetyTimerRef = useRef<number | undefined>(undefined);
  const finishTimerRef = useRef<number | undefined>(undefined);

  const clearTimers = () => {
    window.clearTimeout(safetyTimerRef.current);
    window.clearTimeout(finishTimerRef.current);
  };

  const start = useCallback(() => {
    clearTimers();
    setPhase("loading");
    safetyTimerRef.current = window.setTimeout(() => {
      setPhase("finishing");
      finishTimerRef.current = window.setTimeout(() => setPhase("idle"), 220);
    }, 3200);
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    setPhase((current) => {
      if (current === "idle") return "idle";
      finishTimerRef.current = window.setTimeout(() => setPhase("idle"), 220);
      return "finishing";
    });
  }, []);

  useEffect(() => {
    if (pathname !== prevPathRef.current) {
      prevPathRef.current = pathname;
      finish();
    }
  }, [pathname, finish]);

  useEffect(() => {
    const unsubscribe = subscribeNavigationStart(start);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }
      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
          return;
        }
        start();
      } catch {
        // Ignora URLs malformadas.
      }
    };

    const onPopState = () => start();

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      clearTimers();
      unsubscribe();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [start]);

  if (phase === "idle") return null;

  return (
    <div
      className={[
        styles.bar,
        phase === "loading" ? styles.loading : styles.finishing,
      ].join(" ")}
      aria-hidden="true"
    />
  );
}
