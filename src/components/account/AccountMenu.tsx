"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CardIcon,
  CloseIcon,
  FileTextIcon,
  HelpCircleIcon,
  LogOutIcon,
  MenuIcon,
  ReceiptIcon,
  ShieldIcon,
  SpinnerIcon,
  TicketIcon,
} from "@/components/Icons";
import { formatPhoneBr, isAccountPreview, type Customer } from "@/lib/account-api";
import { shake } from "@/lib/feedback";
import styles from "./AccountMenu.module.css";

interface Props {
  customer: Customer | null;
  activeSection?: "tickets" | "orders" | "cards";
  leaving: boolean;
  logoutError: string | null;
  onLogout: () => Promise<void>;
}

export function AccountMenu({
  customer,
  activeSection = "tickets",
  leaving,
  logoutError,
  onLogout,
}: Props) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const logoutBtnRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    closingRef.current = false;
    delete dialog.dataset.closing;
    if (!dialog.open) dialog.showModal();
    closeBtnRef.current?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  useEffect(() => {
    if (logoutError && open) {
      shake(logoutBtnRef.current);
    }
  }, [logoutError, open]);

  async function requestClose() {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current || leaving) return;
    closingRef.current = true;
    dialog.dataset.closing = "true";
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished));
    if (dialog.isConnected && dialog.open) dialog.close();
    closingRef.current = false;
    setOpen(false);
  }

  const phone = formatPhoneBr(customer?.phone);

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="menu-conta"
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>

      {open && (
        <dialog
          id="menu-conta"
          ref={dialogRef}
          className={styles.drawer}
          aria-label="Menu da conta"
          onCancel={(e) => {
            e.preventDefault();
            void requestClose();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) void requestClose();
          }}
        >
          <div className={styles.panel}>
            <header className={styles.header}>
              <span className={styles.brand}>
                <img src="/brand-icon.svg" alt="" width={20} height={20} />
                <span>Ingresso Livre</span>
              </span>
              <button
                ref={closeBtnRef}
                type="button"
                className={styles.closeBtn}
                aria-label="Fechar menu"
                disabled={leaving}
                onClick={() => void requestClose()}
              >
                <CloseIcon />
              </button>
            </header>

            {customer && (
              <div className={styles.identity}>
                <p className={styles.identityName}>
                  {customer.name ?? "Minha conta"}
                  {customer.isExample && <span className={styles.tag}>Exemplo</span>}
                </p>
                <p className={styles.identityMeta}>{phone ?? "Conta conectada"}</p>
                {customer.cpfMasked && (
                  <p className={styles.identityMeta}>CPF {customer.cpfMasked}</p>
                )}
              </div>
            )}

            <nav className={styles.nav} aria-label="Atalhos da conta">
              {activeSection === "tickets" ? (
                <button
                  type="button"
                  className={`${styles.item} ${styles.itemActive}`}
                  aria-current="page"
                  onClick={() => void requestClose()}
                >
                  <TicketIcon width={18} height={18} />
                  <span>Meus ingressos</span>
                </button>
              ) : (
                <Link href="/perfil" className={styles.item} onClick={() => setOpen(false)}>
                  <TicketIcon width={18} height={18} />
                  <span>Meus ingressos</span>
                </Link>
              )}

              {activeSection === "orders" ? (
                <button
                  type="button"
                  className={`${styles.item} ${styles.itemActive}`}
                  aria-current="page"
                  onClick={() => void requestClose()}
                >
                  <ReceiptIcon width={18} height={18} />
                  <span>Pedidos e atividades</span>
                </button>
              ) : (
                <Link href="/perfil/pedidos" className={styles.item} onClick={() => setOpen(false)}>
                  <ReceiptIcon width={18} height={18} />
                  <span>Pedidos e atividades</span>
                </Link>
              )}

              {activeSection === "cards" ? (
                <button
                  type="button"
                  className={`${styles.item} ${styles.itemActive}`}
                  aria-current="page"
                  onClick={() => void requestClose()}
                >
                  <CardIcon width={18} height={18} />
                  <span>Cartões</span>
                </button>
              ) : (
                <Link href="/perfil/cartoes" className={styles.item} onClick={() => setOpen(false)}>
                  <CardIcon width={18} height={18} />
                  <span>Cartões</span>
                </Link>
              )}

              <span className={styles.divider} aria-hidden="true" />

              <Link href="/ajuda" className={styles.item} onClick={() => setOpen(false)}>
                <HelpCircleIcon width={18} height={18} />
                <span>Ajuda</span>
              </Link>

              <Link href="/termos" className={styles.item} onClick={() => setOpen(false)}>
                <FileTextIcon width={18} height={18} />
                <span>Termos de uso</span>
              </Link>

              <Link href="/privacidade" className={styles.item} onClick={() => setOpen(false)}>
                <ShieldIcon width={18} height={18} />
                <span>Política de privacidade</span>
              </Link>
            </nav>

            <footer className={styles.footer}>
              {logoutError && (
                <p className={styles.error} role="alert">
                  <AlertCircleIcon width={16} height={16} />
                  <span>{logoutError}</span>
                </p>
              )}
              <button
                ref={logoutBtnRef}
                type="button"
                className={styles.logoutBtn}
                disabled={!customer || leaving}
                aria-busy={leaving}
                onClick={() => void onLogout()}
              >
                {leaving ? <SpinnerIcon className={styles.spin} /> : <LogOutIcon width={18} height={18} />}
                <span>{leaving ? "Saindo…" : "Sair da conta"}</span>
              </button>
              {!isAccountPreview && (
                <p className={styles.logoutHint}>
                  Ao sair, será preciso confirmar o aparelho para entrar de novo.
                </p>
              )}
            </footer>
          </div>
        </dialog>
      )}
    </>
  );
}
