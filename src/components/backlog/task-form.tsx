import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDeferredFocus } from "@/hooks/use-deferred-focus";
import {
  composeTags,
  pillsFromTags,
  type Pills,
} from "@/lib/backlog/task-pills";
import {
  BACKLOG_TABS,
  resolveTaskTimes,
  taskTab,
} from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useRef, useState, type KeyboardEvent } from "react";
import { TaskPillsField } from "./task-pills-field";

export type TaskFormValues = {
  name: string;
  tags: string;
  description: string;
  tackle: string;
};

type Props = {
  // The task being edited; leave out for a new one.
  task?: BacklogTask;
  // Tags the agent suggested for this untagged task; pre-filled on open.
  suggestedTags?: string;
  submitLabel?: string;
  onSubmit: (values: TaskFormValues) => void;
  onCancel: () => void;
};

// The one task form, used inline on a backlog card and in the dialog: name,
// five tag pills, notes and tackle. Enter in the name moves to the pills, Enter
// in a pill (or Cmd/Ctrl+Enter anywhere) saves, Esc cancels.
export function TaskForm({
  task,
  suggestedTags,
  submitLabel = "Save",
  onSubmit,
  onCancel,
}: Props) {
  const nameRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);
  useDeferredFocus(nameRef, true);

  const [name, setName] = useState(task?.name ?? "");
  const [pills, setPills] = useState<Pills>(() =>
    pillsFromTags(task?.tags || suggestedTags || "")
  );
  const [description, setDescription] = useState(task?.description ?? "");
  const [tackle, setTackle] = useState(task?.tackle ?? "");

  const tags = composeTags(pills);
  const prefilled =
    !!suggestedTags &&
    !task?.tags &&
    tags === composeTags(pillsFromTags(suggestedTags));

  const lands = BACKLOG_TABS.find(
    (t) =>
      t.id ===
      taskTab({
        tags,
        snoozeUntil: resolveTaskTimes(tags, task).snoozeUntil,
      })
  )?.label;

  const save = () => {
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), tags, description, tackle });
  };

  const focusFirstPill = () =>
    pillsRef.current?.querySelector("input")?.focus();

  // A handled key must not reach the document-level shortcuts: the form closes
  // on this very keypress, and the view's shortcuts would then see the same
  // Enter (queue the task) or Escape (leave the group).
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    const target = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      e.stopPropagation();
      save();
    } else if (target === nameRef.current) {
      e.preventDefault();
      e.stopPropagation();
      if (name.trim()) focusFirstPill();
    } else if (target.tagName === "INPUT") {
      e.preventDefault();
      e.stopPropagation();
      save();
    }
  };

  return (
    <div className="flex flex-col gap-2.5" onKeyDown={onKeyDown}>
      <Input
        ref={nameRef}
        aria-label="Name"
        placeholder="Name"
        className="h-11 text-base font-medium md:text-base"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div ref={pillsRef}>
        <TaskPillsField
          pills={pills}
          onChange={setPills}
          onExit={(direction) =>
            direction === "up"
              ? nameRef.current?.focus()
              : notesRef.current?.focus()
          }
        />
      </div>
      {prefilled && (
        <p className="px-1 text-xs text-accent-foreground">
          AI pre-filled these tags. Edit or clear them.
        </p>
      )}
      <Textarea
        ref={notesRef}
        aria-label="Notes"
        placeholder="Notes"
        rows={1}
        className="max-h-32 min-h-0 py-2.5 text-sm"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Textarea
        aria-label="Tackle, only the AI reads this"
        placeholder="Tackle (AI only): e.g. before 16:00, API first"
        rows={1}
        className="max-h-32 min-h-0 py-2.5 text-sm"
        value={tackle}
        onChange={(e) => setTackle(e.target.value)}
      />
      <div className="flex items-center justify-end gap-2 pt-1">
        <span className="mr-auto text-xs text-muted-foreground">
          Lands in{" "}
          <span className="ml-1 rounded-full bg-accent px-2.5 py-1 font-medium text-accent-foreground">
            {lands}
          </span>
        </span>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!name.trim()} onClick={save}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
