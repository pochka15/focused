import { Input } from "@/components/ui/input";
import {
  formatIterationLabel,
  formatMinutes,
  ITERATION_ADD,
  ITERATION_STEP,
  parseDuration,
} from "@/lib/day/day-utils";
import { useDayStore } from "@/lib/stores/day-store";
import { cn } from "@/lib/utils";
import { useSoonEvent } from "@/lib/timeline/use-soon-event";
import { CalendarClock, Flag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FinishIterationToast } from "./finish-iteration-toast";

// A 30 minute box is a rectangle; a trailing 15 is the same, but round.
const markStyles =
  "h-3 w-9 border border-foreground/70 hover:border-foreground";
const filledStyles = "bg-foreground/70";

// Locked time for the next iteration: one box per 30 min, a circle for a
// trailing 15. Click the label to set the size; `i` fills the next box.
export function IterationBar() {
  const minutes = useDayStore((s) => s.iterationMinutes);
  const progress = useDayStore((s) => s.progressMinutes);
  const setMinutes = useDayStore((s) => s.setIterationMinutes);
  const stepProgress = useDayStore((s) => s.stepProgress);
  const finishIteration = useDayStore((s) => s.finishIteration);
  const undoFinishIteration = useDayStore((s) => s.undoFinishIteration);
  const logTime = useDayStore((s) => s.logTime);
  const unlogTime = useDayStore((s) => s.unlogTime);
  const [editing, setEditing] = useState(false);
  const soon = useSoonEvent();

  const boxes = Math.floor(minutes / ITERATION_ADD);
  const circles = Math.floor((minutes % ITERATION_ADD) / ITERATION_STEP);

  const commit = (text: string) => {
    const parsed = parseDuration(text);
    if (parsed !== null) setMinutes(parsed);
    setEditing(false);
  };

  // Same as the i / shift+I shortcuts.
  const step = (e: React.MouseEvent) => stepProgress(e.shiftKey ? -1 : 1);

  const finish = () => {
    const done = progress;
    const logged = finishIteration();
    if (logged === 0) return;
    // The toast lets the time be corrected; `current` is what is logged now.
    let current = logged;
    toast.custom(
      (id) => (
        <FinishIterationToast
          getLogged={() => current}
          onChange={(minutes) => {
            if (minutes > current) logTime(minutes - current);
            else unlogTime(current - minutes);
            current = minutes;
          }}
          onUndo={() => {
            undoFinishIteration(current, done);
            toast.dismiss(id);
          }}
          onClose={() => toast.dismiss(id)}
        />
      ),
      // A fresh id each time: a reused one would keep the old field value.
      {
        id: `finish-iteration-${Date.now()}`,
        duration: 15000,
        position: "bottom-left",
      }
    );
  };

  return (
    <div className="flex h-6 items-center gap-1.5">
      {Array.from({ length: boxes }, (_, i) => (
        <button
          type="button"
          key={`box-${i}`}
          aria-label="Fill the next box, shift to empty the last one"
          onClick={step}
          className={cn(
            markStyles,
            progress >= (i + 1) * ITERATION_ADD && filledStyles
          )}
        />
      ))}
      {circles > 0 && (
        <button
          type="button"
          aria-label="Fill the next box, shift to empty the last one"
          onClick={step}
          className={cn(
            markStyles,
            "w-3 rounded-full",
            progress >= minutes && filledStyles
          )}
        />
      )}
      {editing ? (
        <Input
          autoFocus
          aria-label="Iteration length, for example 1.5h or 45m"
          defaultValue={formatIterationLabel(minutes)}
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
          aria-label={`Iteration length ${formatIterationLabel(minutes)}. Click to change`}
          onClick={() => setEditing(true)}
          className="pt-px font-mono text-xs text-muted-foreground hover:text-foreground"
        >
          {formatIterationLabel(minutes)}
        </button>
      )}
      <button
        type="button"
        disabled={progress === 0}
        title={
          progress === 0
            ? "Fill a box with i first"
            : `Finish iteration: log ${formatMinutes(progress)} and start over`
        }
        aria-label="Finish iteration"
        onClick={finish}
        className="text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:hover:text-muted-foreground"
      >
        <Flag className="size-3.5" />
      </button>
      {soon && (
        <CalendarClock
          aria-label={`Event soon: ${soon.event.rawTime} ${soon.event.name}`}
          className={cn(
            "size-3.5",
            soon.minutesUntil <= 10
              ? "text-orange-500"
              : "text-muted-foreground"
          )}
        >
          <title>{`${soon.event.rawTime} ${soon.event.name}`}</title>
        </CalendarClock>
      )}
    </div>
  );
}
