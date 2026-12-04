import { Input } from "@/components/ui/input";
import { getRemainingFraction } from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

// Orange once this much of the day has gone.
const WARN_ELAPSED = 0.8;
const TICK_MS = 30_000;

export function DayBattery() {
  const startTime = useDayStore((s) => s.startTime);
  const setStartTime = useDayStore((s) => s.setStartTime);
  const endTime = useDayStore((s) => s.endTime);
  const setEndTime = useDayStore((s) => s.setEndTime);
  const [now, setNow] = useState(() => Date.now());
  // The times when editing began, so Escape can put them back; null when
  // not editing.
  const [editing, setEditing] = useState<{
    startTime: string;
    endTime: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = getRemainingFraction(startTime, endTime, now);
  const warn = 1 - remaining >= WARN_ELAPSED;

  if (editing) {
    const commit = (input: HTMLInputElement, apply: (time: string) => void) => {
      if (input.value) apply(input.value);
    };
    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") setEditing(null);
      if (e.key === "Escape") {
        // Changes are applied while typing; Escape undoes them.
        setStartTime(editing.startTime);
        setEndTime(editing.endTime);
        setEditing(null);
      }
      e.stopPropagation();
    };
    return (
      <div
        className="flex items-center gap-1"
        onBlur={(e) => {
          // Stay open while focus moves between the two fields.
          if (!e.currentTarget.contains(e.relatedTarget)) setEditing(null);
        }}
      >
        <Input
          type="time"
          autoFocus
          aria-label="Start time for today"
          defaultValue={startTime}
          className="h-8 w-28 text-sm"
          onChange={(e) => commit(e.currentTarget, setStartTime)}
          onKeyDown={onKeyDown}
        />
        <span className="text-xs text-muted-foreground">–</span>
        <Input
          type="time"
          aria-label="Finish time for today"
          defaultValue={endTime}
          className="h-8 w-28 text-sm"
          onChange={(e) => commit(e.currentTarget, setEndTime)}
          onKeyDown={onKeyDown}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label="Time left today. Click to set the start and finish times"
      onClick={() => setEditing({ startTime, endTime })}
      className="flex h-9 items-center gap-1.5 rounded-full bg-card px-4 shadow-soft dark:bg-secondary"
    >
      <span className="h-2.5 w-[150px] rounded-full bg-muted p-px">
        <span
          className={cn(
            "block h-full rounded-full transition-[width,background-color] duration-500",
            warn ? "bg-warning" : "bg-primary"
          )}
          style={{ width: `${remaining * 100}%` }}
        />
      </span>
      <span className="h-1.5 w-1 rounded-full bg-foreground/20" />
    </button>
  );
}
