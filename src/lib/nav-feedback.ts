const NAV_START_EVENT = "il:nav-start";

/** Dispara a barra sutil de progresso no topo ao iniciar uma troca de tela programática. */
export function notifyNavigationStart(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(NAV_START_EVENT));
}

export function subscribeNavigationStart(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(NAV_START_EVENT, listener);
  return () => window.removeEventListener(NAV_START_EVENT, listener);
}

/** Agenda trabalho de fundo quando a thread estiver ociosa, respeitando economia de dados. */
export function scheduleIdle(task: () => void, delayMs = 260): () => void {
  if (typeof window === "undefined") return () => {};
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return () => {};

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  let cancelled = false;
  let idleId: number | undefined;
  const timerId = window.setTimeout(() => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(() => {
        if (!cancelled) task();
      }, { timeout: 1400 });
    } else {
      task();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
      win.cancelIdleCallback(idleId);
    }
  };
}
