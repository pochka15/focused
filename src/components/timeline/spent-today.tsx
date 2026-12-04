import { Input } from "@/components/ui/input";
import { formatIterationLabel, parseLoggedDuration } from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { useState } from "react";
import { DaySummaryBar } from "./day-summary-bar";

// A bar, gray under about 2h, orange from about 2h, green from about 4h.
// Only counts time logged by hand when finishing a task, never planned time.
// Click the value to correct it.
export function SpentToday() {
  const spent = useDayStore((s) => s.spentMinutes);
  const setSpent = useDayStore((s) => s.setSpentToday);
  const [editing, setEditing] = useState(false);

  const commit = (text: string) => {
    const parsed = parseLoggedDuration(text);
    if (parsed !== null) setSpent(parsed);
    setEditing(false);
  };

  return (
    <div className="fixed right-8 bottom-8 z-10 flex items-center gap-1.5 rounded-full bg-card p-1.5 font-mono text-xs text-muted-foreground shadow-soft">
      {editing ? (
        <Input
          autoFocus
          aria-label="Time spent today, for example 1h30 or 45m"
          defaultValue={formatIterationLabel(spent)}
          className="h-6 w-16 text-xs"
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setEditing(false);
            e.stopPropagation();
          }}
        />
      ) : (
        <button
          type="button"
          aria-label="Time spent today. Click to change"
          onClick={() => setEditing(true)}
          className="block rounded-full p-1 hover:bg-muted"
        >
          <DaySummaryBar minutes={spent} />
        </button>
      )}
    </div>
  );
}
