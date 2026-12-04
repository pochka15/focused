import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { parseLoggedDuration } from "@/lib/day/day-utils";
import type { TagPriority, TagReward } from "@/lib/backlog/task-tags";
import { BACKLOG_WIZARD_SHORTCUTS as K } from "@/lib/shortcuts/shortcut-mappings";
import { cn } from "@/lib/utils";
import type { Dispatch, SetStateAction } from "react";
import { TagChips } from "./task-tags-field";

// What was picked on the two tag screens of a new task.
export type Picks = {
  priority: TagPriority | null;
  reward: TagReward | null;
  // Typed words, kept as the user wrote them; composeTags normalizes them.
  wait: string;
  total: string;
  chunk: string;
};

export const emptyPicks = (): Picks => ({
  priority: null,
  reward: null,
  wait: "",
  total: "",
  chunk: "",
});

const CLOCK = /^\d{1,2}:\d{2}$/;

// "1h 30m", "1h30m", "1.5h" and "90" all become "90m", so a duration typed
// with spaces stays one tag word. Text that is no duration is kept as typed.
const toMinutesWord = (t: string): string | null => {
  const minutes = parseLoggedDuration(t);
  return minutes === null ? null : `${minutes}m`;
};

const normalizeTotal = (text: string): string => {
  const t = text.trim().toLowerCase();
  return toMinutesWord(t) ?? t;
};

const normalizeChunk = (text: string): string => {
  const t = text.trim().toLowerCase();
  if (t === "" || /^(ch|chunk)-/.test(t)) return t;
  const minutes = toMinutesWord(t);
  return minutes ? `ch-${minutes}` : t;
};

const normalizeWait = (text: string): string => {
  const t = text.trim().toLowerCase();
  if (CLOCK.test(t)) return `at-${t}`;
  const minutes = toMinutesWord(t);
  return minutes ? `in-${minutes}` : t;
};

// The tag line the picks stand for. Typed words that mean nothing are kept, so
// the chips show them in red.
export const composeTags = (p: Picks): string =>
  [
    p.priority,
    p.reward && `v${p.reward}`,
    normalizeTotal(p.total),
    normalizeChunk(p.chunk),
    normalizeWait(p.wait),
  ]
    .filter(Boolean)
    .join(" ");

type SetPicks = Dispatch<SetStateAction<Picks>>;

const focusField = (name: string): boolean => {
  document.querySelector<HTMLInputElement>(`[data-pick="${name}"]`)?.focus();
  return true;
};

// A key on a tag screen picks a word, or focuses the field that takes a
// value. Pressing a picked word again clears it. Returns whether it was used.
export const handlePickKey = (
  screen: 1 | 2,
  key: string,
  setPicks: SetPicks
): boolean => {
  const priority = (value: TagPriority) =>
    setPicks((p) => ({ ...p, priority: p.priority === value ? null : value }));
  const reward = (value: TagReward) =>
    setPicks((p) => ({ ...p, reward: p.reward === value ? null : value }));

  if (screen === 1) {
    switch (key) {
      case K.must:
        priority("must");
        return true;
      case K.should:
        priority("should");
        return true;
      case K.maybe:
        priority("maybe");
        return true;
      case K.reward1:
        reward(1);
        return true;
      case K.reward2:
        reward(2);
        return true;
      case K.reward3:
        reward(3);
        return true;
      case K.wait:
        return focusField("wait");
    }
  } else {
    if (key === K.total) return focusField("total");
    if (key === K.chunk) return focusField("chunk");
  }
  return false;
};

function Row({
  question,
  children,
}: {
  question: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-5">
      <span className="w-28 shrink-0 text-sm text-muted-foreground">
        {question}
      </span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function Choice({
  keyHint,
  label,
  active,
  onClick,
}: {
  keyHint: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-9 items-center gap-2 rounded-full pr-4 pl-1.5 text-sm transition-colors",
        active
          ? "bg-primary text-primary-foreground [&_kbd]:bg-primary-foreground/20 [&_kbd]:text-primary-foreground"
          : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground [&_kbd]:bg-card"
      )}
    >
      <Kbd>{keyHint}</Kbd>
      {label}
    </button>
  );
}

function ValueField({
  name,
  keyHint,
  placeholder,
  value,
  onChange,
}: {
  name: keyof Picks;
  keyHint: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <Kbd>{keyHint}</Kbd>
      <Input
        data-pick={name}
        aria-label={placeholder}
        placeholder={placeholder}
        className="h-9 w-48 font-mono text-sm md:text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Esc only leaves the field. Enter is left to bubble up, so the
          // dialog accepts the value and moves on in the same keypress.
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.blur();
          }
        }}
      />
    </>
  );
}

type Props = {
  screen: 1 | 2;
  picks: Picks;
  setPicks: SetPicks;
};

// Three questions per screen, each answered with a key.
export function TagScreen({ screen, picks, setPicks }: Props) {
  const set = <T extends keyof Picks>(key: T, value: Picks[T]) =>
    setPicks((p) => ({ ...p, [key]: value }));
  const toggle = <T extends "priority" | "reward">(
    key: T,
    value: NonNullable<Picks[T]>
  ) => set(key, (picks[key] === value ? null : value) as Picks[T]);

  return (
    <div className="flex flex-col gap-4">
      {screen === 1 ? (
        <>
          <Row question="must?">
            <Choice
              keyHint={K.must}
              label="must"
              active={picks.priority === "must"}
              onClick={() => toggle("priority", "must")}
            />
            <Choice
              keyHint={K.should}
              label="should"
              active={picks.priority === "should"}
              onClick={() => toggle("priority", "should")}
            />
            <Choice
              keyHint={K.maybe}
              label="maybe"
              active={picks.priority === "maybe"}
              onClick={() => toggle("priority", "maybe")}
            />
          </Row>
          <Row question="reward?">
            {([1, 2, 3] as const).map((r) => (
              <Choice
                key={r}
                keyHint={String(r)}
                label={`v${r}`}
                active={picks.reward === r}
                onClick={() => toggle("reward", r)}
              />
            ))}
          </Row>
          <Row question="start later?">
            <ValueField
              name="wait"
              keyHint={K.wait}
              placeholder="2h or 16:00"
              value={picks.wait}
              onChange={(v) => set("wait", v)}
            />
          </Row>
        </>
      ) : (
        <>
          <Row question="how long?">
            <ValueField
              name="total"
              keyHint={K.total}
              placeholder="45m or 1h 30m"
              value={picks.total}
              onChange={(v) => set("total", v)}
            />
          </Row>
          <Row question="in rounds?">
            <ValueField
              name="chunk"
              keyHint={K.chunk}
              placeholder="1h or 30m per round"
              value={picks.chunk}
              onChange={(v) => set("chunk", v)}
            />
          </Row>
        </>
      )}
      <TagChips value={composeTags(picks)} />
    </div>
  );
}
