"use client";

import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import styles from "./CodeInput.module.css";

export function createEmptySlots(length: 4 | 6): string[] {
  return Array.from({ length }, () => "");
}

export function isSlotsComplete(slots: readonly string[]): boolean {
  return slots.every((digit) => digit.length === 1);
}

export function joinSlots(slots: readonly string[]): string {
  return slots.join("");
}

interface CodeInputProps {
  idPrefix: string;
  length: 4 | 6;
  slots: readonly string[];
  onChange: (nextSlots: string[]) => void;
  onComplete?: (code: string) => void;
  masked?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  describedBy?: string;
  autoFocusFirst?: boolean;
  autoComplete?: "current-password" | "new-password" | "one-time-code";
  labelPrefix?: string;
}

export function CodeInput({
  idPrefix,
  length,
  slots,
  onChange,
  onComplete,
  masked = false,
  disabled = false,
  hasError = false,
  describedBy,
  autoFocusFirst = false,
  autoComplete = "one-time-code",
  labelPrefix = "Código",
}: CodeInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const lastIndex = length - 1;

  useEffect(() => {
    if (autoFocusFirst) {
      refs.current[0]?.focus();
    }
  }, [autoFocusFirst]);

  const focusSlot = (index: number) => {
    const clamped = Math.max(0, Math.min(lastIndex, index));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  };

  const commitAndMaybeComplete = (next: string[]) => {
    onChange(next);
    if (onComplete && isSlotsComplete(next)) {
      onComplete(joinSlots(next));
    }
  };

  const handleChange = (index: number, raw: string) => {
    const onlyNums = raw.replace(/\D/g, "");
    const next = [...slots];

    if (!onlyNums) {
      next[index] = "";
      onChange(next);
      return;
    }

    if (onlyNums.length > 1) {
      for (
        let offset = 0;
        offset < onlyNums.length && index + offset < length;
        offset++
      ) {
        next[index + offset] = onlyNums[offset];
      }
      commitAndMaybeComplete(next);
      focusSlot(Math.min(lastIndex, index + onlyNums.length));
      return;
    }

    next[index] = onlyNums;
    commitAndMaybeComplete(next);
    if (index < lastIndex) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      const next = [...slots];
      if (next[index]) {
        next[index] = "";
        onChange(next);
      } else if (index > 0) {
        next[index - 1] = "";
        onChange(next);
        focusSlot(index - 1);
      }
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusSlot(index - 1);
      return;
    }

    if (event.key === "ArrowRight" && index < lastIndex) {
      event.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, length);
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length }, (_, idx) => pasted[idx] ?? "");
    commitAndMaybeComplete(next);
    focusSlot(Math.min(lastIndex, pasted.length));
  };

  return (
    <div
      className={length === 6 ? styles.grid6 : styles.grid4}
      role="group"
      aria-label={`${labelPrefix} de ${length} dígitos`}
    >
      {Array.from({ length }, (_, index) => {
        const char = slots[index] ?? "";
        const cellClass = [
          styles.cell,
          length === 6 ? styles.cellCompact : "",
          char ? styles.cellFilled : "",
          hasError ? styles.cellError : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <input
            key={index}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={`${idPrefix}-${index}`}
            type={masked ? "password" : "text"}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={length}
            autoComplete={index === 0 ? autoComplete : "off"}
            value={char}
            disabled={disabled}
            aria-label={`Dígito ${index + 1} de ${length} — ${labelPrefix}`}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
            className={cellClass}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.currentTarget.select()}
          />
        );
      })}
    </div>
  );
}
