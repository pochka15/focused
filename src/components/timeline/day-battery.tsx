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
          className="h-6 w-24 text-xs"
          onChange={(e) => commit(e.currentTarget, setStartTime)}
          onKeyDown={onKeyDown}
        />
        <span className="text-xs text-muted-foreground">–</span>
        <Input
          type="time"
          aria-label="Finish time for today"
          defaultValue={endTime}
          className="h-6 w-24 text-xs"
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
      className="flex items-center gap-2"
    >
      <span className="h-3 w-[150px] border border-foreground/40 p-px">
        <span
          className={cn(
            "block h-full transition-[width,background-color] duration-500",
            warn ? "bg-orange-500" : "bg-foreground/70"
          )}
          style={{ width: `${remaining * 100}%` }}
        />
      </span>
      <span className="h-1.5 w-0.5 bg-foreground/40" />
    </button>
  );
}
