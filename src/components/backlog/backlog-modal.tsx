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
import {
  composeTags,
  emptyPicks,
  handlePickKey,
  TagScreen,
  type Picks,
} from "./new-task-screens";

// A new task goes through three screens: the text fields, then two screens
// of tags. Editing an existing task keeps the single form.
const LAST_STEP = 2;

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
  // Title for a new task, e.g. when it goes straight into the iteration.
  heading?: string;
};

export function BacklogModal({
  opened,
  onClose,
  onSubmit,
  editing,
  heading = "New task",
}: Props) {
  const nameRef = useRef<HTMLInputElement>(null);
  useDeferredFocus(nameRef, opened);
  const { values, setValues, reset } = useSimpleForm<BacklogFormValues>(
    defaultValues(editing)
  );
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<Picks>(emptyPicks);

  useEffect(() => {
    if (opened) {
      setValues(defaultValues(editing));
      setStep(0);
      setPicks(emptyPicks());
    }
  }, [opened, editing, setValues]);

  // The tag line: typed when editing, built from the picks for a new task.
  const tagLine = editing ? values.tags : composeTags(picks);

  const handleSubmit = () => {
    if (!values.name.trim()) return;
    const { snoozeUntil } = resolveTaskTimes(tagLine, editing);
    onSubmit({
      name: values.name.trim(),
      description: values.description,
      tags: tagLine.trim(),
      tackle: values.tackle,
      note: editing?.note ?? "",
      spentMinutes: editing?.spentMinutes ?? 0,
      snoozeUntil,
      isDone: editing?.isDone ?? false,
      isPostponed: editing?.isPostponed ?? false,
    });
    reset();
    onClose();
  };

  // Enter moves on; on the last screen it adds the task.
  const advance = () => {
    if (editing || step === LAST_STEP) handleSubmit();
    else if (values.name.trim()) setStep(step + 1);
  };

  useShortcuts({
    name: "backlogModal",
    enabled: opened,
    keys: (key, event) => {
      if (
        (BACKLOG_MODAL_SHORTCUTS.forceSubmit as readonly string[]).includes(key)
      ) {
        event.preventDefault();
        handleSubmit();
        return true;
      }
      if (key === BACKLOG_MODAL_SHORTCUTS.submit) {
        event.preventDefault();
        advance();
        return true;
      }
      if (!editing && step > 0) {
        const el = document.activeElement as HTMLElement | null;
        const typing = el?.tagName === "INPUT" || el?.tagName === "TEXTAREA";
        // Keys typed into a value field are text, not picks.
        if (typing) return true;
        if (handlePickKey(step as 1 | 2, key, setPicks)) {
          event.preventDefault();
          return true;
        }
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

      return true;
    },
  });

  const resolved = resolveTaskTimes(tagLine, editing);
  const lands = taskTab({
    tags: tagLine,
    snoozeUntil: resolved.snoozeUntil,
  });
  const landsLabel = BACKLOG_TABS.find((t) => t.id === lands)?.label;
  const fieldStyles = "text-sm md:text-sm";

  return (
    <Dialog
      open={opened}
      onOpenChange={(open, details) => {
        if (open) return;
        // Esc steps back through the screens before it closes the dialog.
        if (!editing && step > 0 && details.reason === "escape-key") {
          setStep(step - 1);
        } else {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-xl" initialFocus={false}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit task" : heading}</DialogTitle>
        </DialogHeader>

        {editing ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6">
            <div className="flex min-w-0 flex-col gap-2.5">
              <Input
                ref={nameRef}
                aria-label="Name"
                placeholder="Name"
                className={cn("h-10", fieldStyles)}
                value={values.name}
                onChange={(e) =>
                  setValues((v) => ({ ...v, name: e.target.value }))
                }
              />
              <TaskTagsField
                value={values.tags}
                onChange={(tags) => setValues((v) => ({ ...v, tags }))}
              />
              <Textarea
                aria-label="Notes"
                placeholder="Notes"
                rows={1}
                className={cn("max-h-32 min-h-0 py-2.5", fieldStyles)}
                value={values.description}
                onChange={(e) =>
                  setValues((v) => ({ ...v, description: e.target.value }))
                }
              />
              <Textarea
                aria-label="Tackle, only the AI reads this"
                placeholder="Tackle (AI only): e.g. before 16:00, API first"
                rows={1}
                className={cn("max-h-32 min-h-0 py-2.5", fieldStyles)}
                value={values.tackle}
                onChange={(e) =>
                  setValues((v) => ({ ...v, tackle: e.target.value }))
                }
              />
            </div>
            <TagHelp />
          </div>
        ) : step === 0 ? (
          <div className="flex min-w-0 flex-col gap-2.5">
            <Input
              ref={nameRef}
              aria-label="Name"
              placeholder="Name"
              className={cn("h-10", fieldStyles)}
              value={values.name}
              onChange={(e) =>
                setValues((v) => ({ ...v, name: e.target.value }))
              }
            />
            <Textarea
              aria-label="Notes"
              placeholder="Notes"
              rows={2}
              className={cn("max-h-32 min-h-0 py-2.5", fieldStyles)}
              value={values.description}
              onChange={(e) =>
                setValues((v) => ({ ...v, description: e.target.value }))
              }
            />
            <Textarea
              aria-label="AI notes, only the AI reads this"
              placeholder="AI notes: e.g. before 16:00, API first"
              rows={2}
              className={cn("max-h-32 min-h-0 py-2.5", fieldStyles)}
              value={values.tackle}
              onChange={(e) =>
                setValues((v) => ({ ...v, tackle: e.target.value }))
              }
            />
          </div>
        ) : (
          <TagScreen screen={step as 1 | 2} picks={picks} setPicks={setPicks} />
        )}

        <DialogFooter className="items-center">
          <span className="mr-auto text-xs text-muted-foreground">
            Lands in{" "}
            <span className="ml-1 rounded-full bg-accent px-2.5 py-1 font-medium text-accent-foreground">
              {landsLabel}
            </span>
          </span>
          {!editing && (
            <span
              aria-label={`Step ${step + 1} of ${LAST_STEP + 1}`}
              className="mr-2 flex items-center gap-1.5"
            >
              {Array.from({ length: LAST_STEP + 1 }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    i === step ? "w-5 bg-primary" : "w-1.5 bg-foreground/15"
                  )}
                />
              ))}
            </span>
          )}
          {!editing && step > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" disabled={!values.name.trim()} onClick={advance}>
            {editing ? "Save" : step === LAST_STEP ? "Add" : "Next"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
