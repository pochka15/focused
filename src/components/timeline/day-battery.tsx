import { Input } from "@/components/ui/input";
import { getRemainingFraction } from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

// Orange once this much of the day has gone.
const WARN_ELAPSED = 0.8;
const TICK_MS = 30_000;

export function DayBattery() {
  const startedAt = useDayStore((s) => s.startedAt);
  const endTime = useDayStore((s) => s.endTime);
  const setEndTime = useDayStore((s) => s.setEndTime);
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = getRemainingFraction(startedAt, endTime, now);
  const warn = 1 - remaining >= WARN_ELAPSED;

  if (editing) {
    return (
      <Input
        type="time"
        autoFocus
        aria-label="Finish time for today"
        defaultValue={endTime}
        className="h-6 w-28 text-xs"
        onBlur={(e) => {
          if (e.currentTarget.value) setEndTime(e.currentTarget.value);
          setEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
          e.stopPropagation();
        }}
      />
    );
  }

  return (
    <button
      type="button"
      aria-label="Time left today. Click to set the finish time"
      onClick={() => setEditing(true)}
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
