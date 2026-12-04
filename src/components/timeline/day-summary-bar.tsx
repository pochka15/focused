import {
  workFill,
  workLevel,
  type WorkLevel,
} from "@/lib/planning/day-summary";
import { cn } from "@/lib/utils";

const levelColors: Record<WorkLevel, string> = {
  low: "color-mix(in oklab, currentColor 30%, transparent)",
  mid: "color-mix(in oklch, var(--warning) 75%, transparent)",
  full: "color-mix(in oklch, var(--success) 75%, transparent)",
};

const levelLabels: Record<WorkLevel, string> = {
  low: "light",
  mid: "solid",
  full: "full",
};

// A horizontal bar for the day's work: gray below about two hours, orange
// from about two, green from about four. No hours are shown.
export function DaySummaryBar({
  minutes,
  className,
}: {
  minutes: number;
  className?: string;
}) {
  const level = workLevel(minutes);
  const fill = workFill(minutes) * 100;
  return (
    <span
      role="img"
      aria-label={`Day load: ${levelLabels[level]}`}
      className={cn(
        "block size-5 rounded-full bg-foreground/10 p-0.5",
        className
      )}
    >
      <span
        className={cn(
          "block size-full rounded-full bg-card transition-[background-image] duration-500"
        )}
        style={{
          backgroundImage: `conic-gradient(${levelColors[level]} ${fill}%, transparent 0)`,
        }}
      />
    </span>
  );
}
