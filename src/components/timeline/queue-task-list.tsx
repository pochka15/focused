import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatMinutes } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { showUndoNotification } from "@/lib/notifications/show-undo-notification";
import { cn } from "@/lib/utils";
import { omit } from "lodash";
import { Check, Pencil, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { RadialTimePicker } from "./radial-time-picker";
import { buildTimeScale, minutesAtDistance } from "./radial-time-scale";
import { useRadialPicker } from "./use-radial-picker";

// After logging time the row fades; the task leaves the queue when this passes.
const KICK_DELAY_MS = 5000;

type RowProps = {
  task: BacklogTask;
  // Minutes logged on this row while it is waiting to be kicked, else null.
  loggedMinutes: number | null;
  onLog: (task: BacklogTask, minutes: number) => void;
  onUndoLog: (task: BacklogTask) => void;
  onEdit: (task: BacklogTask) => void;
};

function QueueTaskRow({
  task,
  loggedMinutes,
  onLog,
  onUndoLog,
  onEdit,
}: RowProps) {
  const updateTask = useBacklogStore((s) => s.updateTask);
  const dequeue = useBacklogStore((s) => s.dequeue);
  const enqueue = useBacklogStore((s) => s.enqueue);
  const faded = loggedMinutes !== null;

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

  const { session, begin } = useRadialPicker((distance) => {
    const minutes = minutesAtDistance(distance, buildTimeScale(task));
    if (minutes !== null) onLog(task, minutes);
  });

  const estimates = [task.recommendedMinutes, task.maxMinutes]
    .filter((m): m is number => m !== null)
    .map(formatMinutes)
    .join(" / ");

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
    <div className="contents">
      <button
        type="button"
        title={estimates ? `rec / max: ${estimates}` : undefined}
        onPointerDown={(e) => {
          // Pressing a faded name again takes the logged time back.
          if (faded) onUndoLog(task);
          else begin(e);
        }}
        className={cn(
          "flex min-w-0 touch-none items-baseline gap-1.5 bg-card px-3 py-2 text-left text-sm font-medium shadow-xs ring-1 ring-foreground/5 select-none",
          "transition-opacity hover:bg-accent",
          faded && "opacity-35"
        )}
      >
        <span className="font-mono text-muted-foreground">#{task.id}</span>
        <span className="truncate">{task.name}</span>
        {faded && (
          <span className="ml-auto pl-2 font-mono text-xs text-muted-foreground">
            {formatMinutes(loggedMinutes)}
          </span>
        )}
      </button>

      <div className="group/note flex min-w-0 items-start gap-1 bg-muted/40 px-3 py-1">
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

      {session && (
        <RadialTimePicker
          origin={session.origin}
          pointer={session.pointer}
          task={task}
        />
      )}
    </div>
  );
}

type Props = {
  tasks: BacklogTask[];
  onEdit: (task: BacklogTask) => void;
};

export function QueueTaskList({ tasks, onEdit }: Props) {
  const dequeue = useBacklogStore((s) => s.dequeue);
  const logTime = useDayStore((s) => s.logTime);
  const unlogTime = useDayStore((s) => s.unlogTime);

  const [logged, setLogged] = useState<Record<number, number>>({});
  const loggedRef = useRef(logged);
  const timers = useRef(new Map<number, number>());

  useEffect(() => {
    loggedRef.current = logged;
  }, [logged]);

  const clearPending = useCallback((taskId: number) => {
    window.clearTimeout(timers.current.get(taskId));
    timers.current.delete(taskId);
    setLogged((current) => omit(current, taskId));
  }, []);

  const handleLog = (task: BacklogTask, minutes: number) => {
    logTime(minutes);
    setLogged((current) => ({ ...current, [task.id]: minutes }));
    timers.current.set(
      task.id,
      window.setTimeout(() => {
        timers.current.delete(task.id);
        dequeue(task.id);
        clearPending(task.id);
      }, KICK_DELAY_MS)
    );
  };

  const handleUndo = (task: BacklogTask) => {
    const minutes = loggedRef.current[task.id];
    if (minutes === undefined) return;
    unlogTime(minutes);
    clearPending(task.id);
  };

  // Leaving the view must not strand a logged task in the queue.
  useEffect(() => {
    const pendingTimers = timers.current;
    return () => {
      for (const [taskId, timer] of pendingTimers) {
        window.clearTimeout(timer);
        useBacklogStore.getState().dequeue(taskId);
      }
      pendingTimers.clear();
    };
  }, []);

  if (tasks.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Queue is empty. Pick tasks for the next iteration in the backlog.
      </p>
    );
  }

  return (
    <div className="grid max-w-4xl grid-cols-[fit-content(18rem)_minmax(0,1fr)] gap-x-2 gap-y-1">
      {tasks.map((task) => (
        <QueueTaskRow
          key={task.id}
          task={task}
          loggedMinutes={logged[task.id] ?? null}
          onLog={handleLog}
          onUndoLog={handleUndo}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}
