import { formatMinutes } from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { Timer } from "lucide-react";

// Only counts time logged by hand when finishing a task, never planned time.
export function SpentToday() {
  const spent = useDayStore((s) => s.spentMinutes);

  return (
    <div className="fixed right-6 bottom-6 z-10 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
      <Timer className="size-3" />
      <span className="font-semibold text-foreground tabular-nums">
        {formatMinutes(spent)}
      </span>
    </div>
  );
}
