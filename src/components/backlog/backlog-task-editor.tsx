import { resolveTaskTimes } from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { TaskForm } from "./task-form";

type Props = {
  task: BacklogTask;
  // Tags the agent suggested for this untagged task; pre-filled on open.
  suggestedTags?: string;
  onSave: (task: BacklogTask) => void;
  onCancel: () => void;
};

// The task card turned into the task form, right where the card is.
export function BacklogTaskEditor({
  task,
  suggestedTags,
  onSave,
  onCancel,
}: Props) {
  // While typing, no view or root shortcut may fire.
  useShortcuts({ name: "backlogEdit", enabled: true, keys: () => true });

  return (
    <div className="rounded-xl bg-card px-6 py-5 shadow-soft-lg ring-2 ring-primary/40">
      <TaskForm
        task={task}
        suggestedTags={suggestedTags}
        onCancel={onCancel}
        onSubmit={(values) =>
          onSave({ ...task, ...values, ...resolveTaskTimes(values.tags, task) })
        }
      />
    </div>
  );
}
