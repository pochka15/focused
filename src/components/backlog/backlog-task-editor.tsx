import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { resolveTaskTimes } from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { useState, type KeyboardEvent } from "react";
import { TaskTagsField } from "./task-tags-field";

type Props = {
  task: BacklogTask;
  // Tags the agent suggested for this untagged task; pre-filled on open.
  suggestedTags?: string;
  onSave: (task: BacklogTask) => void;
  onCancel: () => void;
};

// The task card turned into a form: name, tags, notes and tackle are edited
// right where the card is.
export function BacklogTaskEditor({
  task,
  suggestedTags,
  onSave,
  onCancel,
}: Props) {
  const [name, setName] = useState(task.name);
  const [tags, setTags] = useState(task.tags || suggestedTags || "");
  const [description, setDescription] = useState(task.description);
  const [tackle, setTackle] = useState(task.tackle);

  // While typing, no view or root shortcut may fire.
  useShortcuts({ name: "backlogEdit", enabled: true, keys: () => true });

  const save = () => {
    if (!name.trim()) return;
    onSave({
      ...task,
      name: name.trim(),
      tags: tags.trim(),
      description,
      tackle,
      ...resolveTaskTimes(tags, task),
    });
  };

  // The handled key must not reach the document-level shortcuts: the editor
  // closes on this very keypress, and the view's shortcuts would then see the
  // same Enter (queue the task) or Escape (leave the group).
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
      return;
    }
    const inInput = (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "Enter" && (inInput || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      e.stopPropagation();
      save();
    }
  };

  return (
    <div
      className="flex flex-col gap-2.5 rounded-xl bg-card px-6 py-5 shadow-soft-lg ring-2 ring-primary/40"
      onKeyDown={onKeyDown}
    >
      <Input
        autoFocus
        aria-label="Name"
        placeholder="Name"
        className="h-11 text-base font-medium md:text-base"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TaskTagsField value={tags} onChange={setTags} />
      {suggestedTags && tags === suggestedTags && (
        <p className="px-1 text-xs text-accent-foreground">
          AI pre-filled these tags. Edit or clear them.
        </p>
      )}
      <Textarea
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
      <div className="flex justify-end gap-2 pt-1">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}
