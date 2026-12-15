import {
  isPillValid,
  PILL_HINTS,
  pillLabel,
  isPriorityComplete,
  PILLS,
  type PillKey,
  type Pills,
} from "@/lib/backlog/task-pills";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

type Props = {
  pills: Pills;
  onChange: (pills: Pills) => void;
  // Arrow up / down (or Backspace on an empty first pill) leave the row.
  onExit: (direction: "up" | "down") => void;
};

// Five pills, one per question, shown as placeholders until answered. Ctrl+J
// and Ctrl+K move between them (not cyclic), a complete
// answer jumps on, and every pill is selected when entered.
export function TaskPillsField({ pills, onChange, onExit }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focused, setFocused] = useState<PillKey | null>(null);
  const last = PILLS.length - 1;

  // Entering a pill swaps its label for the raw text; select that text once the
  // swap has rendered, so typing replaces it right away.
  useEffect(() => {
    if (focused === null) return;
    const index = PILLS.findIndex((p) => p.key === focused);
    refs.current[index]?.select();
  }, [focused]);

  const focusAt = (index: number) => {
    const el = refs.current[index];
    if (!el) return;
    el.focus();
    el.select();
  };

  const set = (key: PillKey, value: string) =>
    onChange({ ...pills, [key]: value });

  const handleKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    key: PillKey,
    index: number
  ) => {
    if (e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Ctrl+J / Ctrl+K step through the pills (not cyclic); the arrow keys
    // below leave the row. Plain letters are always text.
    if (e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === "j" || e.key === "k") {
        handled();
        const next = index + (e.key === "j" ? 1 : -1);
        if (next >= 0 && next <= last) focusAt(next);
      }
      return;
    }
    if (e.metaKey || e.altKey) return;

    switch (e.key) {
      case "ArrowDown":
        handled();
        onExit("down");
        return;
      case "ArrowUp":
        handled();
        onExit("up");
        return;
      case "ArrowLeft":
        if (el.selectionStart !== 0 || el.selectionEnd !== 0) return;
        handled();
        if (index > 0) focusAt(index - 1);
        return;
      case "ArrowRight":
        if (
          el.selectionEnd !== el.value.length ||
          el.selectionStart !== el.selectionEnd
        )
          return;
        handled();
        if (index < last) focusAt(index + 1);
        return;
      case "Backspace":
        if (el.value !== "") return;
        handled();
        if (index > 0) focusAt(index - 1);
        else onExit("up");
        return;
    }

    if (key === "reward" && e.key.length === 1) {
      handled();
      if (/^[123]$/.test(e.key)) {
        set("reward", e.key);
        if (index < last) focusAt(index + 1);
      }
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label="Tags" className="flex flex-wrap gap-2">
        {PILLS.map(({ key, question }, index) => {
          const raw = pills[key];
          // Raw text while typing; a readable phrase once the pill is left.
          const value = focused === key ? raw : pillLabel(key, raw);
          const invalid = !isPillValid(key, raw);
          return (
            <input
              key={key}
              ref={(el) => {
                refs.current[index] = el;
              }}
              aria-label={question}
              placeholder={question}
              value={value}
              maxLength={key === "priority" ? 2 : undefined}
              autoComplete="off"
              spellCheck={false}
              style={{
                width: `${Math.max(value.length, question.length) + 3}ch`,
              }}
              className={cn(
                "h-8 rounded-full px-3 text-center font-mono text-sm transition-colors outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-primary/60",
                value === "" ? "bg-muted" : "bg-accent text-accent-foreground",
                invalid &&
                  "[&:not(:focus)]:bg-destructive/10 [&:not(:focus)]:text-destructive"
              )}
              onFocus={(e) => {
                setFocused(key);
                e.currentTarget.select();
              }}
              onBlur={() => setFocused((f) => (f === key ? null : f))}
              onKeyDown={(e) => handleKeyDown(e, key, index)}
              onChange={(e) => {
                const next = e.target.value;
                set(key, next);
                if (
                  key === "priority" &&
                  isPriorityComplete(next.toLowerCase())
                )
                  focusAt(index + 1);
              }}
            />
          );
        })}
      </div>
      <p
        aria-live="polite"
        className="min-h-5 px-1 font-mono text-xs text-muted-foreground"
      >
        {focused && PILL_HINTS[focused]}
      </p>
    </div>
  );
}
