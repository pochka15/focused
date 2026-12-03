import { TagHelp, TaskTagsField } from "./task-tags-field";
import { useDeferredFocus } from "@/hooks/use-deferred-focus";
import { useSimpleForm } from "@/hooks/use-simple-form";
import {
  resolveTaskTimes,
  taskTab,
  BACKLOG_TABS,
} from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { BACKLOG_MODAL_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

// ─── Form ─────────────────────────────────────────────────────────────────────

type BacklogFormValues = {
  name: string;
  tags: string;
  description: string;
  tackle: string;
};

const defaultValues = (task?: BacklogTask): BacklogFormValues => ({
  name: task?.name ?? "",
  tags: task?.tags ?? "",
  description: task?.description ?? "",
  tackle: task?.tackle ?? "",
});

type Props = {
  opened: boolean;
  onClose: () => void;
  onSubmit: (values: Omit<BacklogTask, "id">) => void;
  editing?: BacklogTask;
  // Only the name; new tasks land in the inbox.
  simple?: boolean;
};

export function BacklogModal({
  opened,
  onClose,
  onSubmit,
  editing,
  simple: simpleProp = false,
}: Props) {
  // Latched on open so the closing animation doesn't flip the layout.
  const [simple, setSimple] = useState(simpleProp);
  const nameRef = useRef<HTMLInputElement>(null);
  useDeferredFocus(nameRef, opened);
  const { values, setValues, reset } = useSimpleForm<BacklogFormValues>(
    defaultValues(editing)
  );

  useEffect(() => {
    if (opened) {
      setValues(defaultValues(editing));
      setSimple(simpleProp);
    }
  }, [opened, editing, setValues, simpleProp]);

  const handleSubmit = () => {
    if (!values.name.trim()) return;
    const { snoozeUntil } = resolveTaskTimes(
      simple ? "" : values.tags,
      editing
    );
    onSubmit({
      name: values.name.trim(),
      description: simple ? "" : values.description,
      tags: simple ? "" : values.tags.trim(),
      tackle: simple ? "" : values.tackle,
      note: editing?.note ?? "",
      spentMinutes: editing?.spentMinutes ?? 0,
      snoozeUntil,
      isDone: editing?.isDone ?? false,
      isPostponed: editing?.isPostponed ?? false,
    });
    reset();
    onClose();
  };

  useShortcuts({
    name: "backlogModal",
    enabled: opened,
    keys: (key, event) => {
      if (key === BACKLOG_MODAL_SHORTCUTS.submit) {
        event.preventDefault();
        handleSubmit();
        return true;
      }
      const el = document.activeElement as HTMLElement | null;
      const inputFocused =
        el?.tagName === "INPUT" || el?.tagName === "TEXTAREA";
      const isCtrlN = key === BACKLOG_MODAL_SHORTCUTS.toggleFocus;

      if (isCtrlN) {
        event.preventDefault();
        if (inputFocused) el.blur();
        else nameRef.current?.focus();
        return true;
      }

      if (inputFocused || simple) return true;

      return true;
    },
  });

  const resolved = resolveTaskTimes(values.tags, editing);
  const lands = taskTab({
    tags: values.tags,
    snoozeUntil: resolved.snoozeUntil,
  });
  const landsLabel = BACKLOG_TABS.find((t) => t.id === lands)?.label;
  const fieldStyles = "text-xs";

  return (
    <Dialog open={opened} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={simple ? "sm:max-w-xs" : "sm:max-w-xl"}
        initialFocus={false}
      >
        <DialogHeader>
          <DialogTitle className="text-sm">
            {editing ? "Edit task" : simple ? "New inbox task" : "New task"}
          </DialogTitle>
        </DialogHeader>

        <div
          className={cn(
            "grid gap-x-6",
            !simple && "grid-cols-[minmax(0,1fr)_auto]"
          )}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <Input
              ref={nameRef}
              aria-label="Name"
              placeholder="Name"
              className={cn("h-7", fieldStyles)}
              value={values.name}
              onChange={(e) =>
                setValues((v) => ({ ...v, name: e.target.value }))
              }
            />
            {!simple && (
              <>
                <TaskTagsField
                  value={values.tags}
                  onChange={(tags) => setValues((v) => ({ ...v, tags }))}
                />
                <Textarea
                  aria-label="Notes"
                  placeholder="Notes"
                  rows={1}
                  className={cn("max-h-32 min-h-0 py-1", fieldStyles)}
                  value={values.description}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, description: e.target.value }))
                  }
                />
                <Textarea
                  aria-label="Tackle, only the AI reads this"
                  placeholder="Tackle (AI only): e.g. before 16:00, API first"
                  rows={1}
                  className={cn("max-h-32 min-h-0 py-1", fieldStyles)}
                  value={values.tackle}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, tackle: e.target.value }))
                  }
                />
              </>
            )}
          </div>
          {!simple && <TagHelp />}
        </div>

        <DialogFooter className="items-center">
          <span className="mr-auto text-[11px] text-muted-foreground">
            Lands in{" "}
            <span className="font-mono text-foreground">{landsLabel}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit}>
            {editing ? "Save" : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
