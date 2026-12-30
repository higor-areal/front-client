import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRightIcon, HelpCircleIcon, InstagramIcon } from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import styles from "@/components/site/Info.module.css";

export const metadata: Metadata = {
  title: "Ajuda — Ingresso Livre",
  description: "Dúvidas sobre ingressos, login com WhatsApp e pagamento na Ingresso Livre.",
};

function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className={styles.faqItem}>
      <summary>
        {q}
        <ChevronRightIcon width={16} height={16} className={styles.chevron} />
      </summary>
      <div className={styles.answer}>{children}</div>
    </details>
  );
}

export default function AjudaPage() {
  return (
    <SiteShell width="wide">
      <h1 className={styles.title}>Ajuda</h1>
      <p className={styles.lead}>
        Respostas rápidas sobre ingressos, login e pagamento.
      </p>

      <h2 className={styles.sectionTitle}>Ingressos</h2>
      <div className={styles.faq}>
        <Faq q="Onde estão meus ingressos?">
          <p>
            Em <Link href="/perfil">Meus ingressos</Link>. Você chega lá pelo ícone de perfil, no
            canto da página do evento. Cada ingresso tem o próprio QR Code de entrada.
          </p>
        </Faq>
        <Faq q="Como funciona o convite de Lista free?">
          <p>
            Entre com o WhatsApp que recebeu o convite. Se precisar criar uma conta, use esse mesmo
            número. Os ingressos gratuitos aparecem em <Link href="/perfil">Meus ingressos</Link>.
          </p>
          <p>
            Assim que você entrar na conta, o convite aparece automaticamente na tela de{" "}
            <Link href="/perfil">Meus ingressos</Link> com a data e o prazo de entrada.
            Em <strong>Ver ingressos</strong>, você vai direto para os ingressos do evento.
            Se escolher <strong>Vou perder esse</strong> ou fechar o aviso, os ingressos continuam
            na sua conta. Se o prazo mudar, você poderá receber um novo aviso.
          </p>
        </Faq>
        <Faq q="Como entro no evento?">
          <p>
            Com internet, abra o ingresso e mostre o QR Code na entrada. Cada pessoa entra com
            um QR Code diferente. Para alternar entre os ingressos do mesmo evento, abra um deles
            pelo perfil e use as setas abaixo do ingresso.
          </p>
          <p>
            As regras de acesso de cada evento (documento, idade, meia-entrada) ficam na
            página do evento.
          </p>
        </Faq>
        <Faq q="Por quanto tempo meus ingressos ficam reservados?">
          <p>
            Durante o pagamento, os ingressos ficam reservados pelo tempo do contador no topo
            da tela. Se ele zerar antes do pagamento, a reserva é liberada e é preciso
            escolher os ingressos de novo.
          </p>
        </Faq>
      </div>

      <h2 className={styles.sectionTitle}>Login</h2>
      <div className={styles.faq}>
        <Faq q="Não recebi o código no WhatsApp">
          <p>
            Confira se o número digitado está certo, com DDD. O código costuma chegar em
            poucos segundos. Se não chegar, toque em “Reenviar código” quando o contador
            liberar.
          </p>
        </Faq>
        <Faq q="Esqueci meu PIN">
          <p>
            Na tela do PIN, toque em “Esqueci meu PIN”. Você recebe um código no WhatsApp e
            cria um PIN novo.
          </p>
        </Faq>
        <Faq q="Troquei de celular. Perco meus ingressos?">
          <p>
            Não. Os ingressos ficam na sua conta, ligada ao seu WhatsApp. No celular novo,
            entre com o mesmo número: vamos mandar um código para confirmar o aparelho e
            depois pedir seu PIN.
          </p>
        </Faq>
      </div>

      <h2 className={styles.sectionTitle}>Pagamento</h2>
      <div className={styles.faq}>
        <Faq q="Paguei o Pix e a tela não confirmou">
          <p>
            A confirmação é automática: deixe a tela do Pix aberta, ela verifica o pagamento
            sozinha a cada poucos segundos. Se mesmo assim não confirmar, fale com o
            atendimento e informe o número do pedido.
          </p>
        </Faq>
        <Faq q="Reembolso, troca ou transferência de ingresso">
          <p>Fale com o atendimento para saber as condições do seu pedido.</p>
        </Faq>
      </div>

      <h2 className={styles.sectionTitle}>Falar com a gente</h2>
      <div className={styles.card}>
        <span className={styles.cardIcon}>
          <HelpCircleIcon width={18} height={18} />
        </span>
        <div>
          <p className={styles.cardTitle}>Atendimento Ingresso Livre</p>
          <p className={styles.cardText}>
            Para login, pagamento e pedidos. Canal de atendimento em definição.
          </p>
        </div>
      </div>
      <div className={styles.card}>
        <span className={styles.cardIcon}>
          <InstagramIcon width={18} height={18} />
        </span>
        <div>
          <p className={styles.cardTitle}>Dúvidas sobre o evento</p>
          <p className={styles.cardText}>
            Horário, atrações e regras de entrada: fale com o produtor pelo Instagram,
            no bloco “Produtor” da página do evento.
          </p>
        </div>
      </div>

      <nav className={styles.related} aria-label="Outras páginas">
        <Link href="/perfil">Meus ingressos</Link>
        <Link href="/termos">Termos de uso</Link>
        <Link href="/privacidade">Política de privacidade</Link>
      </nav>
    </SiteShell>
  );
}
