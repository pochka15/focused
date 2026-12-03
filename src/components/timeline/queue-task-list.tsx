import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatMinutes } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { showUndoNotification } from "@/lib/notifications/show-undo-notification";
import { cn } from "@/lib/utils";
import { Check, Pencil, RotateCcw, X } from "lucide-react";
import { SliderTimePicker } from "./slider-time-picker";
import { buildSliderScale, valueAfterDrag } from "./slider-time-scale";
import { usePressDrag } from "./use-press-drag";

type RowProps = {
  task: BacklogTask;
  onEdit: (task: BacklogTask) => void;
};

function QueueTaskRow({ task, onEdit }: RowProps) {
  const updateTask = useBacklogStore((s) => s.updateTask);
  const dequeue = useBacklogStore((s) => s.dequeue);
  const enqueue = useBacklogStore((s) => s.enqueue);
  const setSpent = useBacklogStore((s) => s.setSpent);
  const logTime = useDayStore((s) => s.logTime);

  // Done tasks leave the queue (the store does that) and wait in the backlog's
  // done list until the next new day.
  const markDone = () => {
    updateTask({ ...task, isDone: true });
    showUndoNotification(
      `done-${task.id}`,
      `"${task.name}" done`,
      () => {
        updateTask({ ...task, isDone: false });
        enqueue(task.id);
      },
      "bottom-left"
    );
  };

  // The slider sets the task's new total; today's total moves by the change.
  // The task stays queued so a big task can be advanced iteration by iteration.
  const { session, begin } = usePressDrag((dx, dy) => {
    const total = valueAfterDrag(dx, dy, buildSliderScale(task));
    const delta = total === null ? 0 : total - task.spentMinutes;
    if (total === null || delta === 0) return;
    const previous = task.spentMinutes;
    setSpent(task.id, total);
    logTime(delta);
    showUndoNotification(
      `log-${task.id}`,
      `"${task.name}" ${delta > 0 ? "+" : "−"}${formatMinutes(Math.abs(delta))} (${formatMinutes(total)} total)`,
      () => {
        setSpent(task.id, previous);
        logTime(-delta);
      },
      "bottom-left"
    );
  });

  const estimates = [task.recommendedMinutes, task.maxMinutes]
    .filter((m): m is number => m !== null)
    .map(formatMinutes)
    .join(" / ");
  const plan = task.recommendedMinutes ?? task.maxMinutes;
  const overMax =
    task.maxMinutes !== null && task.spentMinutes > task.maxMinutes;

  // Same as postponing in the backlog; leaves the queue the same way.
  const postpone = () => {
    updateTask({ ...task, isPostponed: true });
    showUndoNotification(
      `postpone-${task.id}`,
      `"${task.name}" postponed`,
      () => {
        updateTask({ ...task, isPostponed: false });
        enqueue(task.id);
      },
      "bottom-left"
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-1 bg-card pb-1 shadow-xs ring-1 ring-foreground/5">
      <button
        type="button"
        title={estimates ? `rec / max: ${estimates}` : undefined}
        onPointerDown={begin}
        className="flex max-w-xl min-w-0 touch-none items-baseline gap-1.5 self-start px-3 pt-3 pb-1 text-left text-sm font-medium select-none"
      >
        <span className="truncate">{task.name}</span>
        {task.spentMinutes > 0 && (
          <span
            className={cn(
              "ml-auto pl-2 font-mono text-xs whitespace-nowrap",
              overMax ? "text-red-500" : "text-muted-foreground"
            )}
          >
            {formatMinutes(task.spentMinutes)}
            {plan !== null && ` / ${formatMinutes(plan)}`}
          </span>
        )}
      </button>

      <div className="group/note flex min-w-0 items-start gap-1 px-3">
        <Textarea
          value={task.note}
          onChange={(e) => updateTask({ ...task, note: e.currentTarget.value })}
          placeholder="Note..."
          rows={1}
          className="min-h-0 border-b-transparent py-1 text-sm"
        />
        <div className="flex shrink-0 opacity-0 transition-opacity group-focus-within/note:opacity-100 group-hover/note:opacity-100">
          <Button
            variant="ghost"
            size="icon-sm"
            title="Mark done"
            onClick={markDone}
          >
            <Check />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Postpone"
            onClick={postpone}
          >
            <RotateCcw />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Edit task"
            onClick={() => onEdit(task)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Remove from queue"
            onClick={() => dequeue(task.id)}
          >
            <X />
          </Button>
        </div>
      </div>

      {session && <SliderTimePicker session={session} task={task} />}
    </div>
  );
}

type Props = {
  tasks: BacklogTask[];
  onEdit: (task: BacklogTask) => void;
};

export function QueueTaskList({ tasks, onEdit }: Props) {
  if (tasks.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Queue is empty. Pick tasks for the next iteration in the backlog.
      </p>
    );
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      {tasks.map((task) => (
        <QueueTaskRow key={task.id} task={task} onEdit={onEdit} />
      ))}
    </div>
  );
}
