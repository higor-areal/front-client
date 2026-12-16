import Link from "next/link";
import styles from "./not-found.module.css";

export default function EventNotFound() {
  return (
    <main className={styles.wrap}>
      <img src="/brand-icon.png" alt="" width={40} height={40} className={styles.icon} />
      <h1 className={styles.title}>Evento não encontrado</h1>
      <p className={styles.text}>
        O link pode ter expirado ou estar incompleto. Confira o endereço que
        você recebeu ou peça um novo link ao produtor do evento.
      </p>
      <Link href="/entrar" className={styles.link}>
        Entrar na minha conta
      </Link>
    </main>
  );
}
