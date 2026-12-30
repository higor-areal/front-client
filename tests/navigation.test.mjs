import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it, afterEach } from "node:test";
import { navigateBack } from "../src/lib/navigation.ts";
import {
  clearAuthDone,
  clearLastEventPath,
  clearSignupGreeting,
  consumePostAuthReturn,
  hasAuthDone,
  markAuthDone,
  readLastEventPath,
  readSignupGreeting,
  saveLastEventPath,
  saveSignupGreeting,
} from "../src/lib/auth-flow.ts";

const originalWindow = globalThis.window;

function installFakeWindow({
  href = "https://ingressolivre.com/perfil",
  historyLength = 3,
  onBack = () => {},
} = {}) {
  const listeners = new Map();
  const storage = new Map();
  let backCalls = 0;

  const fakeWindow = {
    location: { href },
    sessionStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => {
        storage.set(k, String(v));
      },
      removeItem: (k) => {
        storage.delete(k);
      },
    },
    history: {
      length: historyLength,
      back() {
        backCalls += 1;
        onBack(fakeWindow, dispatch);
      },
    },
    addEventListener(type, fn, opts) {
      const list = listeners.get(type) ?? [];
      list.push({ fn, once: Boolean(opts?.once) });
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      listeners.set(
        type,
        list.filter((entry) => entry.fn !== fn),
      );
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  function dispatch(type) {
    const list = [...(listeners.get(type) ?? [])];
    for (const entry of list) {
      if (entry.once) {
        fakeWindow.removeEventListener(type, entry.fn);
      }
      entry.fn();
    }
  }

  globalThis.window = fakeWindow;

  return {
    fakeWindow,
    dispatch,
    get backCalls() {
      return backCalls;
    },
    listenerCount(type) {
      return (listeners.get(type) ?? []).length;
    },
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("Saudação do convite", () => {
  it("guarda só o primeiro nome na aba do cadastro e o apaga ao sair", () => {
    const { fakeWindow } = installFakeWindow();
    saveSignupGreeting("cliente-a", "  Ana   Paula Santos  ");
    assert.equal(readSignupGreeting("cliente-a"), "Ana");
    assert.doesNotMatch(fakeWindow.sessionStorage.getItem("il_signup_greeting_v1"), /Paula|Santos/);
    clearSignupGreeting();
    assert.equal(readSignupGreeting("cliente-a"), undefined);
  });

  it("descarta o nome ao identificar outra conta", () => {
    installFakeWindow();
    saveSignupGreeting("cliente-a", "Ana Santos");
    assert.equal(readSignupGreeting("cliente-b"), undefined);
    assert.equal(readSignupGreeting("cliente-a"), undefined);
  });

  it("permite abrir sem nome se o armazenamento estiver bloqueado", () => {
    const { fakeWindow } = installFakeWindow();
    Object.defineProperty(fakeWindow, "sessionStorage", {
      get() { throw new Error("Armazenamento bloqueado"); },
    });
    saveSignupGreeting("cliente-a", "Ana Santos");
    assert.equal(readSignupGreeting("cliente-a"), undefined);
    clearSignupGreeting();
  });
});

function walkSourceFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walkSourceFiles(full, out);
    } else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

afterEach(() => {
  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
});

describe("navigateBack", () => {
  it("goes straight to fallbackHref when history.length <= 1", () => {
    const env = installFakeWindow({ historyLength: 1 });
    const pushed = [];
    navigateBack({ push: (href) => pushed.push(href) }, "/evento/ev-4821", 20);

    assert.equal(env.backCalls, 0);
    assert.deepEqual(pushed, ["/evento/ev-4821"]);
  });

  it("uses native history.back() and cancels fallback when URL changes via popstate", async () => {
    const env = installFakeWindow({
      href: "https://ingressolivre.com/perfil",
      historyLength: 4,
      onBack(win, dispatch) {
        win.location.href = "https://ingressolivre.com/evento/festa-x";
        dispatch("popstate");
      },
    });
    const pushed = [];
    navigateBack({ push: (href) => pushed.push(href) }, "/", 25);

    await wait(50);

    assert.equal(env.backCalls, 1);
    assert.deepEqual(pushed, []);
    assert.equal(env.listenerCount("popstate"), 0);
    assert.equal(env.listenerCount("pagehide"), 0);
  });

  it("cancels fallback when pagehide fires (full document back navigation)", async () => {
    const env = installFakeWindow({
      href: "https://ingressolivre.com/perfil",
      historyLength: 2,
      onBack(_win, dispatch) {
        dispatch("pagehide");
      },
    });
    const pushed = [];
    navigateBack({ push: (href) => pushed.push(href) }, "/", 25);

    await wait(50);

    assert.equal(env.backCalls, 1);
    assert.deepEqual(pushed, []);
    assert.equal(env.listenerCount("popstate"), 0);
    assert.equal(env.listenerCount("pagehide"), 0);
  });

  it("falls back automatically when history.back() is a no-op (e.g. after F5 or replace)", async () => {
    const env = installFakeWindow({
      href: "https://ingressolivre.com/perfil",
      historyLength: 5,
      onBack() {
        // Browser keeps the exact same URL (no-op rollback).
      },
    });
    const pushed = [];
    navigateBack({ push: (href) => pushed.push(href) }, "/evento/ev-4821", 25);

    assert.equal(env.backCalls, 1);
    assert.deepEqual(pushed, []);

    await wait(50);

    assert.deepEqual(pushed, ["/evento/ev-4821"]);
    assert.equal(env.listenerCount("popstate"), 0);
    assert.equal(env.listenerCount("pagehide"), 0);
  });

  it("still falls back if popstate fires without changing URL", async () => {
    const env = installFakeWindow({
      href: "https://ingressolivre.com/perfil",
      historyLength: 3,
      onBack(_win, dispatch) {
        dispatch("popstate");
      },
    });
    const pushed = [];
    navigateBack({ push: (href) => pushed.push(href) }, "/", 25);

    await wait(50);

    assert.deepEqual(pushed, ["/"]);
    assert.equal(env.listenerCount("popstate"), 0);
    assert.equal(env.listenerCount("pagehide"), 0);
  });

  it("does not leak listeners when fallbackHref is omitted", () => {
    const env = installFakeWindow({ historyLength: 3 });
    navigateBack({ push: () => {} });

    assert.equal(env.backCalls, 1);
    assert.equal(env.listenerCount("popstate"), 0);
    assert.equal(env.listenerCount("pagehide"), 0);
  });
});

describe("back navigation architecture guard", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const srcDir = path.join(root, "src");
  const navigationFile = path.join(srcDir, "lib", "navigation.ts");

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

  it("forbids direct history.back() calls outside src/lib/navigation.ts", () => {
    const offenders = [];
    for (const file of walkSourceFiles(srcDir)) {
      if (file === navigationFile) continue;
      const content = stripComments(readFileSync(file, "utf8"));
      if (/\bhistory\.back\s*\(/.test(content)) {
        offenders.push(path.relative(root, file));
      }
    }
    assert.deepEqual(
      offenders,
      [],
      `Direct history.back() found outside src/lib/navigation.ts: ${offenders.join(", ")}. Use navigateBack() instead.`,
    );
  });

  it("requires BackLink and AuthShell to delegate to navigateBack without document.referrer gating", () => {
    for (const rel of ["src/components/site/BackLink.tsx", "src/components/AuthShell.tsx"]) {
      const content = readFileSync(path.join(root, rel), "utf8");
      assert.match(content, /\bnavigateBack\s*\(/, `${rel} must use navigateBack()`);
      assert.doesNotMatch(
        content,
        /\bdocument\.referrer\b/,
        `${rel} must not gate back navigation on document.referrer`,
      );
    }
  });

  it("requires AccountView and CheckoutFlow to skip auth history on Back after login", () => {
    for (const rel of [
      "src/components/account/AccountView.tsx",
      "src/components/checkout/CheckoutFlow.tsx",
    ]) {
      const content = readFileSync(path.join(root, rel), "utf8");
      assert.match(content, /\bskipAuthHistory\b/, `${rel} must pass skipAuthHistory to return directly to the event after login`);
    }
  });
});

describe("post-auth return to event", () => {
  it("remembers the event page and returns directly to it once after login", () => {
    installFakeWindow();
    saveLastEventPath("/evento/festival-verao");
    assert.equal(readLastEventPath(), "/evento/festival-verao");
    assert.equal(hasAuthDone(), false);
    assert.equal(consumePostAuthReturn(), undefined);

    markAuthDone();
    assert.equal(hasAuthDone(), true);
    assert.equal(consumePostAuthReturn(), "/evento/festival-verao");

    // Consumed once: subsequent clicks fall back to normal rollback.
    assert.equal(hasAuthDone(), false);
    assert.equal(consumePostAuthReturn(), undefined);
  });

  it("ignores non-event or unsafe external paths", () => {
    installFakeWindow();
    saveLastEventPath("https://evil.test/phish");
    saveLastEventPath("/perfil");
    assert.equal(readLastEventPath(), undefined);

    markAuthDone("//evil.test");
    assert.equal(consumePostAuthReturn(), undefined);
    clearAuthDone();

    saveLastEventPath("/evento/festival-verao");
    assert.equal(readLastEventPath(), "/evento/festival-verao");
    clearLastEventPath();
    assert.equal(readLastEventPath(), undefined);
  });

  it("only shows Back on /perfil and /entrar when coming from an event", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const accountView = readFileSync(path.join(root, "src/components/account/AccountView.tsx"), "utf8");
    const authShell = readFileSync(path.join(root, "src/components/AuthShell.tsx"), "utf8");

    assert.match(accountView, /useState<string \| null>\(null\)/);
    assert.doesNotMatch(authShell, /window\.history\.length\s*>\s*1/);
    assert.match(authShell, /readLastEventPath\s*\(/);
  });
});
