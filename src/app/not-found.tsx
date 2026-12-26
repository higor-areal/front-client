import Link from "next/link";
import styles from "./evento/[slug]/not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.wrap}>
      <img src="/brand-icon.png" alt="" width={40} height={40} className={styles.icon} />
      <h1 className={styles.title}>Página não encontrada</h1>
      <p className={styles.text}>
        O endereço pode estar incompleto ou a página não existe mais. Se você recebeu um
        link de evento, confira se ele chegou inteiro.
      </p>
      <Link href="/perfil" className={styles.link}>
        Ver meus ingressos
      </Link>
    </main>
  );
}
