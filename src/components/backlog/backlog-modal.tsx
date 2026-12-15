import { resolveTaskTimes } from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TaskForm, type TaskFormValues } from "./task-form";

type Props = {
  opened: boolean;
  onClose: () => void;
  onSubmit: (values: Omit<BacklogTask, "id">) => void;
  editing?: BacklogTask;
  // Title for a new task, e.g. when it goes straight into the iteration.
  heading?: string;
};

// The task form in a dialog: for a new task, and wherever there is no card to
// edit in place.
export function BacklogModal({
  opened,
  onClose,
  onSubmit,
  editing,
  heading = "New task",
}: Props) {
  // While typing, no view or root shortcut may fire.
  useShortcuts({ name: "backlogModal", enabled: opened, keys: () => true });

  const handleSubmit = (values: TaskFormValues) => {
    const { snoozeUntil } = resolveTaskTimes(values.tags, editing);
    onSubmit({
      ...values,
      note: editing?.note ?? "",
      spentMinutes: editing?.spentMinutes ?? 0,
      snoozeUntil,
      isDone: editing?.isDone ?? false,
      isPostponed: editing?.isPostponed ?? false,
    });
    onClose();
  };

  return (
    <Dialog
      open={opened}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl" initialFocus={false}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit task" : heading}</DialogTitle>
        </DialogHeader>
        <TaskForm
          key={editing?.id ?? "new"}
          task={editing}
          submitLabel={editing ? "Save" : "Add"}
          onSubmit={handleSubmit}
          onCancel={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
