"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronRightIcon } from "@/components/Icons";
import styles from "./EventDescription.module.css";

/** Below this the text most likely fits, so the first render skips "Ver mais". */
const LONG_TEXT_CHARS = 400;
/** Hiding less than this (about two lines) is not worth a button. */
const MIN_HIDDEN_PX = 48;

/** Event description, folded with "Ver mais" when it is long. */
export function EventDescription({ paragraphs }: { paragraphs: string[] }) {
  const id = useId();
  const textRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [foldable, setFoldable] = useState(
    () => paragraphs.join("").length > LONG_TEXT_CHARS,
  );
  const [expanded, setExpanded] = useState(false);

  /* Decide from the real height, again whenever the column width changes. */
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => {
      const limit =
        parseFloat(getComputedStyle(el).fontSize) *
        parseFloat(getComputedStyle(el).getPropertyValue("--fold-em"));
      setFoldable(el.scrollHeight - limit > MIN_HIDDEN_PX);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [paragraphs]);

  const toggle = () => {
    const el = textRef.current;
    if (!el) return;
    // max-height only animates between lengths, so pin the full height first.
    el.style.maxHeight = `${el.scrollHeight}px`;
    if (expanded) {
      void el.offsetHeight;
      el.style.maxHeight = "";
      // Folding a long text would leave the reader far below it.
      if (el.getBoundingClientRect().top < 0) {
        el.closest("section")?.scrollIntoView({ block: "start" });
        buttonRef.current?.focus({ preventScroll: true });
      }
    }
    setExpanded(!expanded);
  };

  return (
    <>
      <div
        ref={textRef}
        id={id}
        className={[styles.prose, foldable && !expanded ? styles.folded : ""]
          .filter(Boolean)
          .join(" ")}
        onTransitionEnd={(e) => {
          // Free the height so the open text can reflow on resize.
          if (e.target === e.currentTarget && expanded) {
            e.currentTarget.style.maxHeight = "none";
          }
        }}
      >
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {foldable && (
        <button
          ref={buttonRef}
          type="button"
          className={styles.toggle}
          onClick={toggle}
          aria-expanded={expanded}
          aria-controls={id}
        >
          {expanded ? "Ver menos" : "Ver mais"}
          <ChevronRightIcon
            width={16}
            height={16}
            className={expanded ? styles.chevronUp : styles.chevron}
          />
        </button>
      )}
    </>
  );
}
