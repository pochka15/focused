import { taskFacts } from "@/lib/backlog/task-tags";
import { formatMinutes } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { cn } from "@/lib/utils";
import { buildSliderScale } from "./slider-time-scale";

// Tasks this long are worth tracking across iterations even without rounds.
const LONG_TASK_MINUTES = 60;

const percent = (value: number, of: number) =>
  `${Math.min(100, Math.max(0, (value / of) * 100))}%`;

// Only tasks that span more than one sitting get the miniature.
export const showsProgressMini = (
  task: Pick<BacklogTask, "tags" | "spentMinutes">
) => {
  const { chunkMinutes, totalMinutes } = taskFacts(task);
  return (
    chunkMinutes !== null ||
    (totalMinutes !== null && totalMinutes > LONG_TASK_MINUTES)
  );
};

// A tiny copy of the time slider in front of the task name: how much is
// logged out of the total, with a tick at each round. A reminder to update
// the slider after working on it.
export function TaskProgressMini({
  task,
}: {
  task: Pick<BacklogTask, "tags" | "spentMinutes">;
}) {
  const { chunkMinutes, totalMinutes } = taskFacts(task);
  // Same total as the big slider, so both tell the same story.
  const { max, target } = buildSliderScale(task);
  const spent = task.spentMinutes;
  const over = totalMinutes !== null && spent > totalMinutes;

  const rounds: number[] = [];
  if (chunkMinutes)
    for (let m = chunkMinutes; m < max; m += chunkMinutes) rounds.push(m);

  const label = [
    totalMinutes !== null
      ? `${formatMinutes(spent)} of ${formatMinutes(totalMinutes)} logged`
      : `${formatMinutes(spent)} logged`,
    target !== null && target < max && `round ends at ${formatMinutes(target)}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="relative h-2 w-12 shrink-0 self-center border border-foreground/40"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0",
          over ? "bg-red-500/70" : "bg-foreground/60"
        )}
        style={{ width: percent(spent, max) }}
      />
      {rounds.map((m) => (
        <span
          key={m}
          className="absolute inset-y-0 w-px bg-emerald-500/40"
          style={{ left: percent(m, max) }}
        />
      ))}
      {/* Where this round ends, like the green marker on the big slider. */}
      {target !== null && target < max && (
        <span
          className="absolute -inset-y-0.5 w-px bg-emerald-500"
          style={{ left: percent(target, max) }}
        />
      )}
    </span>
  );
}
