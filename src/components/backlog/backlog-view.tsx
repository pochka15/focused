import { toTimestamp } from "@/lib/backlog/backlog-task-utils";
import {
  BACKLOG_TABS,
  resolveTaskTimes,
  taskHash,
  isWoken,
  taskTab,
  type BacklogTab,
} from "@/lib/backlog/task-tags";
import { formatMinutes } from "@/lib/day/day-utils";
import { summarizeDay } from "@/lib/planning/day-summary";
import { suggestionKey, type Suggestion } from "@/lib/planning/planning-types";
import { useDayStore } from "@/lib/stores/day-store";
import { useHintsStore } from "@/lib/stores/hints-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { isTimelineEvent } from "@/lib/timeline/timeline-models";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { showUndoNotification } from "@/lib/notifications/show-undo-notification";
import { Window as W, type UiWindow } from "@/shared-lib/shortcuts/window";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BacklogModal } from "./backlog-modal";
import { BacklogOverview } from "./backlog-overview";
import { BacklogTaskEditor } from "./backlog-task-editor";
import { BacklogPostponedOrDone } from "./backlog-postponed-or-done";
import { BacklogTaskCard } from "./backlog-task-card";
import { TagHelpDrawer } from "./task-tags-field";
import { useBacklogShortcuts } from "./use-backlog-shortcuts";

export function BacklogView() {
  const tasks = useBacklogStore((s) => s.tasks);
  const queue = useBacklogStore((s) => s.queue);
  const addTask = useBacklogStore((s) => s.addTask);
  const updateTask = useBacklogStore((s) => s.updateTask);
  const removeTask = useBacklogStore((s) => s.removeTask);
  const consumeNextId = useBacklogStore((s) => s.consumeNextId);
  const toggleQueue = useBacklogStore((s) => s.toggleQueue);

  // Periodic re-render so snoozed tasks wake up without interaction.
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [sectionsWindow, setSectionsWindow] = useState<UiWindow>(W.create());
  const [modalOpen, setModalOpen] = useState(false);
  // The card being edited in place, if any.
  const [editingIdState, setEditingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const [tab, setTab] = useState<BacklogTab>("check");

  const hints = useHintsStore((s) => s.hints);
  const dismissed = useHintsStore((s) => s.dismissed);
  const fetchHints = useHintsStore((s) => s.fetchHints);
  const dismissSuggestion = useHintsStore((s) => s.dismiss);

  const endTime = useDayStore((s) => s.endTime);
  const timelineItems = useTimelineStore((s) => s.items);

  useEffect(() => {
    void fetchHints();
  }, [fetchHints]);

  const queued = useMemo(() => new Set(queue), [queue]);

  const { byTab, postponedTasks, doneTasks, active } = useMemo(() => {
    const active = tasks.filter((task) => !task.isPostponed && !task.isDone);
    const byTab = Object.fromEntries(
      BACKLOG_TABS.map((t) => [t.id, [] as BacklogTask[]])
    ) as Record<BacklogTab, BacklogTask[]>;
    for (const task of active)
      byTab[taskTab(task, nowTick, queued.has(task.id))].push(task);

    const by =
      (value: (t: BacklogTask) => number) => (a: BacklogTask, b: BacklogTask) =>
        value(a) - value(b);
    byTab.check.sort(by((t) => toTimestamp(t.snoozeUntil) ?? 0));
    byTab.waiting.sort(by((t) => toTimestamp(t.snoozeUntil) ?? 0));
    for (const id of ["inbox", "must", "small", "todo"] as const)
      byTab[id].sort(by((t) => t.id));

    return {
      byTab,
      active,
      postponedTasks: tasks.filter((task) => task.isPostponed && !task.isDone),
      doneTasks: tasks.filter((task) => task.isDone),
    };
  }, [tasks, queued, nowTick]);

  const summary = useMemo(
    () =>
      summarizeDay(
        active,
        timelineItems.filter(isTimelineEvent),
        endTime,
        new Date(nowTick)
      ),
    [active, timelineItems, endTime, nowTick]
  );
  const over = summary.plannedMinutes - summary.freeMinutes;

  const tabCounts = Object.fromEntries(
    BACKLOG_TABS.map((t) => [t.id, byTab[t.id].length])
  ) as Record<BacklogTab, number>;

  const sectionTasks = byTab[tab];
  // The editor lives in the card's place; if the task left this tab (it woke
  // up, got snoozed, was removed) there is nothing left to edit.
  const editingId =
    editingIdState !== null && sectionTasks.some((t) => t.id === editingIdState)
      ? editingIdState
      : null;

  const openTab = (next: BacklogTab) => {
    setTab(next);
    setSectionsWindow(W.create());
    setEditingId(null);
  };

  const changeTab = (delta: 1 | -1) => {
    const index = BACKLOG_TABS.findIndex((t) => t.id === tab);
    const next = BACKLOG_TABS[index + delta];
    if (next) openTab(next.id);
  };

  const openTabAt = (index: number) => {
    const next = BACKLOG_TABS[index];
    if (next) openTab(next.id);
  };

  const suggestionFor = (task: BacklogTask): Suggestion | undefined => {
    const hash = taskHash(task);
    return hints?.suggestions.find(
      (s) =>
        s.taskId === task.id &&
        s.taskHash === hash &&
        !dismissed.includes(suggestionKey(s))
    );
  };

  // Tags the agent suggested for an untagged task, to pre-fill its edit form.
  const suggestedTagsFor = (task: BacklogTask): string | undefined => {
    if (task.tags.trim() !== "") return undefined;
    const suggestion = suggestionFor(task);
    return suggestion?.kind === "tags" ? suggestion.value : undefined;
  };

  const acceptSuggestion = (task: BacklogTask, suggestion: Suggestion) => {
    const before = task;
    if (suggestion.kind === "postpone") {
      updateTask({ ...task, isPostponed: true });
    } else {
      const tags = `${task.tags} ${suggestion.value}`.trim();
      updateTask({
        ...task,
        tags,
        ...resolveTaskTimes(tags, task),
      });
    }
    dismissSuggestion(suggestionKey(suggestion));
    showUndoNotification(
      `suggestion-${task.id}`,
      suggestion.kind === "postpone"
        ? `"${task.name}" postponed`
        : `"${task.name}" tagged ${suggestion.value}`,
      () => updateTask(before),
      "bottom-left"
    );
  };

  const cardRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());

  useEffect(() => {
    setSectionsWindow((w) => W.shrinkTo(w, sectionTasks.length));
  }, [sectionTasks.length]);

  const focusedTask = sectionTasks[sectionsWindow.cursor];

  useEffect(() => {
    if (focusedTask) {
      cardRefs.current
        .get(focusedTask.id)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [focusedTask]);

  const snoozeTask = (task: BacklogTask, minutes: number) => {
    const snoozeUntil = new Date(Date.now() + minutes * 60_000).toISOString();
    updateTask({ ...task, snoozeUntil });
  };

  const clearTaskSnooze = (task: BacklogTask) => {
    if (!task.snoozeUntil) return;
    updateTask({ ...task, snoozeUntil: null });
  };

  const deleteWithUndo = (task: BacklogTask) => {
    removeTask(task.id);
    showUndoNotification(
      `del-task-${task.id}`,
      `"${task.name}" removed`,
      () => addTask(task),
      "bottom-left"
    );
  };

  const handleDeleteAllDone = () => {
    tasks.filter((t) => t.isDone).forEach((task) => removeTask(task.id));
  };

  const postponeTask = (taskId: number) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task) updateTask({ ...task, isPostponed: true });
  };

  const activateTask = (taskId: number) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task) updateTask({ ...task, isPostponed: false });
  };

  const handleSubmit = (values: Omit<BacklogTask, "id">) => {
    addTask({ ...values, id: consumeNextId() });
  };

  const openModal = () => setModalOpen(true);

  const startEdit = (task: BacklogTask) => {
    const index = sectionTasks.findIndex((t) => t.id === task.id);
    if (index >= 0) setSectionsWindow((w) => W.withCursor(w, index));
    setEditingId(task.id);
  };

  const saveEdit = (task: BacklogTask) => {
    updateTask(task);
    setEditingId(null);
  };

  useBacklogShortcuts({
    modalOpen: modalOpen || editingId !== null,
    sectionTasks,
    sectionsWindow,
    setSectionsWindow,
    openModal,
    editTask: startEdit,
    postponeTask,
    toggleQueue,
    changeTab,
    openTabAt,
  });

  const setCardRef = (id: number) => (el: HTMLDivElement | null) => {
    cardRefs.current.set(id, el);
  };

  return (
    <div className={cn(editingId !== null && "pb-72")}>
      <BacklogModal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between gap-4 bg-background/90 px-4 py-2 backdrop-blur-sm">
        <h2 className="text-lg font-semibold tracking-wider uppercase">
          Backlog
        </h2>
        <div className="flex items-center gap-2">
          <Button size="xs" variant="outline" onClick={openModal}>
            <Plus data-icon="inline-start" />
            New
          </Button>
        </div>
      </div>

      <div className="flex max-w-4xl flex-col gap-3">
        <div className="flex items-center gap-3 font-mono text-xs">
          <span
            className={cn(
              over > 0 ? "text-orange-500" : "text-muted-foreground"
            )}
          >
            {formatMinutes(summary.plannedMinutes)} planned of{" "}
            {formatMinutes(summary.freeMinutes)} free
            {over > 0 && ` · ${formatMinutes(over)} over`}
          </span>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-foreground/10 text-xs">
          {BACKLOG_TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => openTab(t.id)}
              className={cn(
                "pb-1.5",
                tab === t.id
                  ? "border-b-2 border-foreground text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="mr-1 font-mono text-muted-foreground">
                {i + 1}
              </span>
              {t.label}
              <span
                className={cn(
                  "ml-1 font-mono",
                  t.id === "must" && byTab.must.length > 0 && "text-orange-500"
                )}
              >
                {byTab[t.id].length}
              </span>
            </button>
          ))}
        </div>

        {tab === "check" && (
          <BacklogOverview
            now={nowTick}
            tabCounts={tabCounts}
            onOpenTab={openTab}
          />
        )}

        {sectionTasks.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {tasks.length === 0 ? (
              <>
                No tasks yet. Press <Kbd>n</Kbd> to add one.
              </>
            ) : (
              "Nothing here."
            )}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {sectionTasks.map((task, idx) => {
            if (task.id === editingId) {
              return (
                <BacklogTaskEditor
                  key={task.id}
                  task={task}
                  suggestedTags={suggestedTagsFor(task)}
                  onSave={saveEdit}
                  onCancel={() => setEditingId(null)}
                />
              );
            }
            const suggestion = suggestionFor(task);
            return (
              <BacklogTaskCard
                key={task.id}
                task={task}
                isSelected={idx === sectionsWindow.cursor}
                isQueued={queued.has(task.id)}
                isReady={!queued.has(task.id) && isWoken(task, nowTick)}
                cardRef={setCardRef(task.id)}
                onSelect={() => {
                  setSectionsWindow((w) => W.withCursor(w, idx));
                }}
                onEdit={() => startEdit(task)}
                onToggleQueue={() => toggleQueue(task.id)}
                onPostpone={() => postponeTask(task.id)}
                onSnooze={(minutes) => snoozeTask(task, minutes)}
                onClearSnooze={() => clearTaskSnooze(task)}
                onDelete={() => deleteWithUndo(task)}
                suggestion={suggestion}
                onAcceptSuggestion={() =>
                  suggestion && acceptSuggestion(task, suggestion)
                }
                onDismissSuggestion={() =>
                  suggestion && dismissSuggestion(suggestionKey(suggestion))
                }
              />
            );
          })}
        </div>
      </div>

      {editingId !== null && <TagHelpDrawer />}

      <BacklogPostponedOrDone
        postponedTasks={postponedTasks}
        doneTasks={doneTasks}
        onActivate={activateTask}
        onDelete={deleteWithUndo}
        onDeleteDone={handleDeleteAllDone}
      />
    </div>
  );
}
