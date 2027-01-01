import { cache, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRightIcon,
  CalendarIcon,
  MapPinIcon,
  StarIcon,
  StoreIcon,
} from "@/components/Icons";
import { EventDescription } from "@/components/event/EventDescription";
import { EventProfileButton } from "@/components/event/EventProfileButton";
import { TicketLauncher } from "@/components/event/TicketLauncher";
import { ProgressiveImage } from "@/components/site/ProgressiveImage";
import {
  formatBRLShort,
  formatCompactCount,
  formatEventSchedule,
  formatRating,
  formatTime,
  getEvent,
  type EventDetails,
} from "@/lib/event-api";
import styles from "./page.module.css";

type Params = Promise<{ slug: string }>;

const FALLBACK_COVER = "/event-cover-placeholder.jpg";
/** Blurred, generic map: fills the block without pointing to a real address. */
const FALLBACK_MAP = "/demo/evento-exemplo-mapa.webp";
const FALLBACK_MAP_CREDIT = "© colaboradores do OpenStreetMap";
/** Where TicketLauncher mirrors its actions inside the desktop summary card. */
const TICKET_ACTIONS_SLOT = "ingressos-acoes";

const loadEvent = cache(async (slug: string) => getEvent(slug));

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) return { title: "Evento não encontrado — Ingresso Livre" };

  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const description = `${schedule.day} · ${schedule.time} · ${event.venue.name}, ${event.venue.city}`;
  return {
    title: `${event.name} — Ingresso Livre`,
    description,
    openGraph: {
      title: event.name,
      description,
      type: "website",
      images: [{ url: event.coverShareUrl ?? event.coverUrl ?? FALLBACK_COVER }],
    },
  };
}

const STATUS_LABEL: Partial<Record<NonNullable<EventDetails["status"]>, string>> = {
  cancelling: "Evento cancelado",
  cancelled: "Evento cancelado",
  finished: "Evento encerrado",
};

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "IL"
  );
}

function InfoRow({
  icon,
  title,
  subtitle,
  href,
}: {
  icon: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <span className={styles.infoIcon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.infoText}>
        <span className={styles.infoTitle}>{title}</span>
        {subtitle && <span className={styles.infoSub}>{subtitle}</span>}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <a href={href} className={`${styles.infoRow} ${styles.infoRowLink}`}>
          {body}
        </a>
      ) : (
        <div className={styles.infoRow}>{body}</div>
      )}
    </li>
  );
}

function ProducerSection({ event }: { event: EventDetails }) {
  const { producer } = event;
  if (!producer) return null;
  const stats: { key: string; value: ReactNode; label: string }[] = [];

  if (producer.rating != null) {
    stats.push({
      key: "rating",
      value: (
        <>
          {formatRating(producer.rating)}
          <StarIcon className={styles.starIcon} />
        </>
      ),
      label:
        producer.ratingCount != null
          ? `${producer.ratingCount.toLocaleString("pt-BR")} avaliações`
          : "avaliações",
    });
  }
  if (producer.eventsCount != null) {
    stats.push({
      key: "events",
      value: producer.eventsCount.toLocaleString("pt-BR"),
      label: producer.eventsCount === 1 ? "evento" : "eventos",
    });
  }
  if (producer.followersCount != null) {
    stats.push({
      key: "followers",
      value: `+${formatCompactCount(producer.followersCount)}`,
      label: "seguidores",
    });
  }

  return (
    <section
      className={styles.section}
      id="produtor"
      aria-labelledby="produtor-titulo"
    >
      <h2 id="produtor-titulo" className={styles.sectionTitle}>
        Produtor
      </h2>

      <div className={styles.producerHead}>
        {producer.avatarUrl ? (
          <ProgressiveImage
            src={producer.avatarUrl}
            alt=""
            width={60}
            height={60}
            wrapperClassName={styles.avatar}
            className={styles.avatarImg}
            decoding="async"
          />
        ) : (
          <span className={styles.avatar} aria-hidden="true">
            {initials(producer.name)}
          </span>
        )}
        <div className={styles.producerId}>
          <span className={styles.producerName}>{producer.name}</span>
          <span className={styles.producerHandle}>
            {producer.handle ? `@${producer.handle}` : "Produtor"}
          </span>
        </div>
        {producer.instagramUrl && (
          <a
            href={producer.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.followBtn}
            aria-label={`Seguir ${producer.name} no Instagram (abre em nova aba)`}
          >
            Seguir
          </a>
        )}
      </div>

      {stats.length > 0 && (
        <ul className={styles.stats}>
          {stats.map((s) => (
            <li key={s.key} className={styles.stat}>
              <span className={styles.statValue}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function EventPage({ params }: { params: Params }) {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) notFound();

  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const { venue } = event;
  const fullAddress = [venue.addressLine, venue.district, venue.city, venue.state]
    .filter(Boolean)
    .join(", ");
  const paragraphs = event.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const coverUrl = event.coverUrl ?? FALLBACK_COVER;
  const statusLabel = event.status && STATUS_LABEL[event.status];
  const mapCredit = venue.mapImageUrl
    ? venue.mapImageAttribution
    : FALLBACK_MAP_CREDIT;
  const mapContent = (
    <>
      <ProgressiveImage
        src={venue.mapImageUrl ?? FALLBACK_MAP}
        alt={venue.mapImageUrl ? `Mapa da região de ${venue.name}` : ""}
        wrapperClassName={styles.mapWrap}
        className={styles.mapImg}
        loading="lazy"
        decoding="async"
      />
      <span className={styles.mapPin} aria-hidden="true">
        <MapPinIcon width={18} height={18} />
      </span>
      {mapCredit && <span className={styles.mapCredit}>{mapCredit}</span>}
    </>
  );

  return (
    <div className={styles.page}>
      <EventProfileButton className={styles.profileBtn} />

      <header className={styles.hero}>
        <div className={styles.cover}>
          <ProgressiveImage
            src={coverUrl}
            mobileSrc={event.coverMobileUrl}
            alt={event.coverUrl ? (event.coverAlt ?? "") : ""}
            wrapperClassName={styles.coverWrap}
            className={styles.coverImg}
            fetchPriority="high"
            decoding="async"
          />
        </div>

        <div className={styles.heroInner}>
          <h1 className={styles.title}>{event.name}</h1>
          {(statusLabel || event.ageRating) && (
            <div className={styles.tags}>
              {statusLabel && <span className={styles.tag}>{statusLabel}</span>}
              {event.ageRating && (
                <span className={styles.tag}>{event.ageRating}</span>
              )}
            </div>
          )}
        </div>
      </header>

      <main className={styles.column}>
        {/* Desktop: sticky summary card. Below 1024px it is display: contents. */}
        <div className={styles.summary}>
          {event.priceFromCents != null && (
            <div className={styles.priceRow}>
              <p className={styles.priceFrom}>
                <strong>{formatBRLShort(event.priceFromCents)}</strong>
                <span> / a partir</span>
                {event.isExample && (
                  <span className={styles.tag}>Exemplo</span>
                )}
              </p>
              {event.feesIncluded && (
                <span className={styles.priceNote}>Taxas inclusas</span>
              )}
            </div>
          )}

          <ul className={styles.infoList}>
            <InfoRow
              icon={<CalendarIcon width={20} height={20} />}
              title={schedule.dayWithYear}
              subtitle={
                event.endsAt ? `Das ${schedule.time}` : `Às ${schedule.time}`
              }
            />
            <InfoRow
              icon={<MapPinIcon width={20} height={20} />}
              title={venue.name}
              subtitle={fullAddress}
              href="#local"
            />
            {event.organizerName && (
              <InfoRow
                icon={<StoreIcon width={20} height={20} />}
                title={event.organizerName}
                subtitle="Organizador"
                href={event.producer ? "#produtor" : undefined}
              />
            )}
          </ul>

          <div
            id={TICKET_ACTIONS_SLOT}
            className={styles.summaryActions}
          />
        </div>

        <div className={styles.content}>
          <section className={styles.section} aria-labelledby="detalhes-titulo">
            <h2 id="detalhes-titulo" className={styles.sectionTitle}>
              Detalhes
            </h2>
            <EventDescription paragraphs={paragraphs} />
          </section>

          {event.lineup && event.lineup.length > 0 && (
            <section className={styles.section} aria-labelledby="lineup-titulo">
              <h2 id="lineup-titulo" className={styles.sectionTitle}>
                Lineup
              </h2>
              <ul className={styles.lineup}>
                {event.lineup.map((item) => (
                  <li key={item.name} className={styles.lineupCard}>
                    {item.imageUrl ? (
                      <ProgressiveImage
                        src={item.imageUrl}
                        alt=""
                        wrapperClassName={styles.lineupWrap}
                        className={styles.lineupImg}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className={styles.lineupMono} aria-hidden="true">
                        {initials(item.name)}
                      </span>
                    )}
                    <span className={styles.lineupName}>{item.name}</span>
                    {item.startsAt && (
                      <span className={styles.lineupTime}>
                        Às {formatTime(item.startsAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <hr className={styles.rule} />

          <ProducerSection event={event} />

          <section
            className={styles.venue}
            id="local"
            aria-labelledby="local-titulo"
          >
            <h2 id="local-titulo" className={styles.srOnly}>
              Local
            </h2>
            <div className={styles.infoRow}>
              <span className={styles.infoIcon} aria-hidden="true">
                <MapPinIcon width={20} height={20} />
              </span>
              <address className={styles.infoText}>
                <span className={styles.infoTitle}>{venue.name}</span>
                <span className={styles.infoSub}>{fullAddress}</span>
              </address>
            </div>

            <figure className={styles.map}>
              {venue.mapsUrl ? (
                <a
                  href={venue.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.mapLink}
                  aria-label={`Abrir ${venue.name} no mapa (abre em nova aba)`}
                >
                  {mapContent}
                </a>
              ) : (
                <div className={styles.mapLink}>{mapContent}</div>
              )}
            </figure>

            {venue.mapsUrl && (
              <a
                href={venue.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.directionsLink}
              >
                Como chegar
                <ArrowUpRightIcon />
              </a>
            )}
          </section>
        </div>

        <hr className={styles.rule} />

        <footer className={styles.footer}>
          <nav className={styles.footerNav} aria-label="Ajuda e informações">
            <Link href="/ajuda">Ajuda</Link>
            <Link href="/termos">Termos</Link>
            <Link href="/privacidade">Privacidade</Link>
            {event.producer && <a href="#produtor">Produtor</a>}
          </nav>
          <p className={styles.footerBrand}>
            <img src="/brand-icon.svg" alt="" width={20} height={20} />
            Ingresso Livre
          </p>
        </footer>
      </main>

      <TicketLauncher
        slug={event.slug}
        eventName={event.name}
        scheduleLabel={schedule.short}
        isExample={event.isExample}
        tickets={event.tickets}
        actionsSlotId={TICKET_ACTIONS_SLOT}
      />
    </div>
  );
}
