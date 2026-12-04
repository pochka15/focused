import { Input } from "@/components/ui/input";
import {
  formatIterationLabel,
  formatMinutes,
  parseLoggedDuration,
} from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { Timer } from "lucide-react";
import { useState } from "react";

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
    <div className="fixed right-6 bottom-6 z-10 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
      <Timer className="size-3" />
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
          title="Click to change"
          onClick={() => setEditing(true)}
          className="font-semibold text-foreground tabular-nums hover:underline"
        >
          {formatMinutes(spent)}
        </button>
      )}
    </div>
  );
}
