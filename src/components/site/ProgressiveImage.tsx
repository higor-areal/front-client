"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import styles from "./ProgressiveImage.module.css";

interface Props extends ImgHTMLAttributes<HTMLImageElement> {
  /** Classe aplicada ao contêiner que envolve shimmer + imagem. */
  wrapperClassName?: string;
  /** Variantes de shimmer (escuro para capas/cards, claro para QR). */
  tone?: "dark" | "light";
  /** Fonte opcional para mobile via <picture>. */
  mobileSrc?: string;
}

/**
 * Revela imagens progressivamente sobre um shimmer leve ("imagem construindo").
 * Se a imagem já estiver no cache do navegador, aparece de imediato sem piscar.
 */
export function ProgressiveImage({
  wrapperClassName,
  className,
  tone = "dark",
  mobileSrc,
  onLoad,
  onError,
  src,
  alt = "",
  ...rest
}: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setReady(true);
    } else {
      setReady(false);
    }
  }, [src, mobileSrc]);

  const imgEl = (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      className={[
        styles.img,
        ready ? styles.imgReady : "",
        className ?? "",
      ].filter(Boolean).join(" ")}
      onLoad={(e) => {
        setReady(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setReady(true);
        onError?.(e);
      }}
      {...rest}
    />
  );

  return (
    <span
      className={[
        styles.wrap,
        tone === "light" ? styles.wrapLight : styles.wrapDark,
        ready ? styles.wrapReady : "",
        wrapperClassName ?? "",
      ].filter(Boolean).join(" ")}
    >
      {mobileSrc ? (
        <picture className={styles.picture}>
          <source media="(max-width: 767px)" srcSet={mobileSrc} />
          {imgEl}
        </picture>
      ) : (
        imgEl
      )}
    </span>
  );
}
