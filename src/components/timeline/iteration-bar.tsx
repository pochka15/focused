import { Input } from "@/components/ui/input";
import {
  formatIterationSpec,
  formatMinutes,
  iterationMarks,
  markStages,
  parseIterationSpec,
  progressedMinutes,
  type IterationMarkKind,
} from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { cn } from "@/lib/utils";
import { useSoonEvent } from "@/lib/timeline/use-soon-event";
import { ArrowRight, CalendarClock, Flag } from "lucide-react";
import { useFinishIteration } from "./use-finish-iteration";

const shapes: Record<IterationMarkKind, string> = {
  round: "h-3.5 w-10 rounded-full",
  pomo: "size-3.5 rounded-full",
  quick: "size-2.5 rounded-full",
};

// Planned: dashed and faint. Started: dashed with a faint accent fill. Done:
// solid accent.
const stages = [
  "border-dashed border-primary/35",
  "border-dashed border-primary/60 bg-primary/20",
  "border-solid border-primary bg-primary",
];

// The next iteration: a brick per round (1h), a circle for a pomo (30m) and a
// small one for a quick (15m). Click it, or press `e`, to type the amount
// ("3r 1p", "q"); `i` advances a mark, `f` finishes and starts over at zero.
export function IterationBar() {
  const minutes = useDayStore((s) => s.iterationMinutes);
  const steps = useDayStore((s) => s.progressSteps);
  const setMinutes = useDayStore((s) => s.setIterationMinutes);
  const editing = useDayStore((s) => s.editingIteration);
  const setEditing = useDayStore((s) => s.setEditingIteration);
  const nextHint = useDayStore((s) => s.nextHint);
  const setNextHint = useDayStore((s) => s.setNextHint);
  const finish = useFinishIteration();
  const soon = useSoonEvent();

  const marks = iterationMarks(minutes);
  const markStageList = markStages(minutes, steps);
  const progress = progressedMinutes(minutes, steps);

  const commit = (text: string) => {
    const parsed = parseIterationSpec(text);
    if (parsed !== null && parsed !== minutes) setMinutes(parsed);
    setEditing(false);
  };

  return (
    <div className="flex min-h-16 items-center gap-3 rounded-xl bg-card px-6 py-4 shadow-soft">
      {editing ? (
        <Input
          autoFocus
          aria-label="Iteration amount, for example 3r 1p. r is a round, p a pomo, q a quick"
          placeholder="3r 1p q"
          defaultValue={formatIterationSpec(minutes)}
          className="h-8 w-32 text-sm"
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
          aria-label="Set the iteration amount"
          title="Set the amount (e)"
          onClick={() => setEditing(true)}
          className="flex items-center gap-2"
        >
          {marks.length === 0 ? (
            <span className="h-3.5 w-10 rounded-full border border-dashed border-primary/35" />
          ) : (
            marks.map((mark, i) => (
              <span
                key={i}
                className={cn(
                  "block border",
                  shapes[mark.kind],
                  stages[markStageList[i] ?? 0]
                )}
              />
            ))
          )}
        </button>
      )}
      <button
        type="button"
        disabled={progress === 0}
        title={
          progress === 0
            ? "Advance a mark with i first"
            : `Finish iteration (f): log ${formatMinutes(progress)} and start over`
        }
        aria-label="Finish iteration"
        onClick={finish}
        className="ml-1 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
      >
        <Flag className="size-4" />
      </button>
      <ArrowRight className="size-4 text-muted-foreground" />
      <input
        aria-label="What is next"
        placeholder="What is next…"
        value={nextHint}
        onChange={(e) => setNextHint(e.currentTarget.value)}
        className="field-sizing-content min-w-24 bg-transparent text-base outline-none placeholder:text-muted-foreground"
      />
      {soon && (
        <CalendarClock
          aria-label={`Event soon: ${soon.event.rawTime} ${soon.event.name}`}
          className={cn(
            "ml-auto size-4",
            soon.minutesUntil <= 10 ? "text-warning" : "text-muted-foreground"
          )}
        >
          <title>{`${soon.event.rawTime} ${soon.event.name}`}</title>
        </CalendarClock>
      )}
    </div>
  );
}
