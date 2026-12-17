import { toTimestamp } from "@/lib/backlog/backlog-task-utils";
import { normalizeTagLine } from "@/lib/backlog/task-pills";
import {
  BACKLOG_TABS,
  resolveTaskTimes,
  tabSections,
  taskHash,
  isWoken,
  snoozedFor,
  taskTab,
  withWaitWord,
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
import { TimelineSectionHeader } from "@/components/timeline/timeline-section-header";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { BacklogModal } from "./backlog-modal";
import { BacklogOverview } from "./backlog-overview";
import { BacklogTaskEditor } from "./backlog-task-editor";
import { BacklogPostponedOrDone } from "./backlog-postponed-or-done";
import { BacklogTaskCard } from "./backlog-task-card";
import { useBacklogShortcuts } from "./use-backlog-shortcuts";

// Few tasks get a tidy shape: centered, side by side, a triangle, a rectangle.
const DOT_SHAPES: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [34, 50],
    [66, 50],
  ],
  3: [
    [50, 28],
    [33, 70],
    [67, 70],
  ],
  4: [
    [33, 30],
    [67, 30],
    [33, 70],
    [67, 70],
  ],
};

// From five on the dots sit in a fixed scatter: it looks random but never
// jumps around between renders.
const DOT_SPOTS: [number, number][] = [
  [30, 35],
  [72, 62],
  [48, 18],
  [18, 70],
  [84, 24],
  [56, 80],
  [10, 40],
  [66, 40],
  [38, 58],
  [90, 78],
  [26, 12],
  [78, 8],
];

// The task count as accent dots in the corner box, one per task.
function CountDots({ count }: { count: number }) {
  return (
    <span
      role="img"
      aria-label={`${count} tasks`}
      className="absolute top-4 right-4 h-12 w-16 rounded-lg bg-accent"
    >
      {(DOT_SHAPES[count] ?? DOT_SPOTS.slice(0, count)).map(([x, y], i) => (
        <span
          key={i}
          className="absolute size-2 -translate-1/2 rounded-full bg-primary"
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      ))}
    </span>
  );
}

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

  const [tab, setTab] = useState<BacklogTab | null>(null);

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

  // `tab === null` shows the grid of tiles instead of a task list. A tab may
  // hold more than its tile counts (Small lists the small musts too), under
  // subheadings; the cursor walks the flat list in that order.
  const sections = useMemo(
    () => (tab === null ? [] : tabSections(tab, byTab)),
    [tab, byTab]
  );
  const sectionTasks = useMemo(
    () => sections.flatMap((s) => s.tasks),
    [sections]
  );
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

  const closeTab = () => {
    setTab(null);
    setEditingId(null);
  };

  const changeTab = (delta: 1 | -1) => {
    if (tab === null) return;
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
      const tags = normalizeTagLine(`${task.tags} ${suggestion.value}`);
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

  // The Snooze button fills in the start-later word; the word is what snoozes.
  const snoozeTask = (task: BacklogTask, minutes: number) => {
    updateTask({ ...task, ...snoozedFor(task, minutes) });
  };

  const clearTaskSnooze = (task: BacklogTask) => {
    updateTask({
      ...task,
      tags: withWaitWord(task.tags, null),
      snoozeUntil: null,
    });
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
    inTab: tab !== null,
    closeTab,
  });

  const setCardRef = (id: number) => (el: HTMLDivElement | null) => {
    cardRefs.current.set(id, el);
  };

  // One task of the open tab: its card, or the editor in its place.
  const renderTask = (task: BacklogTask, idx: number) => {
    if (task.id === editingId) {
      return (
        <BacklogTaskEditor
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
  };

  return (
    <div>
      <BacklogModal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <TimelineSectionHeader
        title="Backlog"
        hint=""
        buttonLabel="New"
        onButtonClick={openModal}
      />

      <div className="flex max-w-4xl flex-col gap-4">
        <div className="flex items-center gap-3 text-sm tabular-nums">
          <span
            className={cn(
              "rounded-full px-4 py-1.5",
              over > 0
                ? "bg-warning/15 text-warning"
                : "bg-card text-muted-foreground shadow-soft"
            )}
          >
            {formatMinutes(summary.plannedMinutes)} planned of{" "}
            {formatMinutes(summary.freeMinutes)} free
            {over > 0 && ` · ${formatMinutes(over)} over`}
          </span>
        </div>

        {tab === null ? (
          <div className="grid grid-cols-2 items-start gap-4">
            {BACKLOG_TABS.map((t, i) => {
              const count = byTab[t.id].length;
              const empty = count === 0 && t.id !== "check";
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTab(t.id)}
                  className={cn(
                    "relative flex w-full rounded-xl px-6 text-left transition-[box-shadow,background-color,color,translate] outline-none focus-visible:ring-4 focus-visible:ring-ring/20",
                    empty
                      ? "h-14 items-center bg-card/50 text-muted-foreground hover:bg-card hover:text-foreground"
                      : "h-40 items-start bg-card py-5 shadow-soft hover:-translate-y-0.5 hover:shadow-soft-lg"
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center gap-2.5",
                      empty ? "text-sm" : "text-lg font-semibold tracking-tight"
                    )}
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-muted font-mono text-xs font-normal text-muted-foreground">
                      {i + 1}
                    </span>
                    {t.label}
                  </span>
                  {count > 0 && <CountDots count={count} />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-4 py-1">
            <button
              type="button"
              onClick={closeTab}
              className="h-9 rounded-full bg-card px-4 text-sm text-muted-foreground shadow-soft transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              ← Back
            </button>
            <span className="text-2xl font-semibold tracking-tight">
              {BACKLOG_TABS.find((t) => t.id === tab)?.label}
            </span>
            <Kbd>Esc</Kbd>
          </div>
        )}

        {tab === "check" && (
          <BacklogOverview
            now={nowTick}
            tabCounts={tabCounts}
            onOpenTab={openTab}
          />
        )}

        {tab !== null && sectionTasks.length === 0 && (
          <p className="px-1 text-base text-muted-foreground">
            {tasks.length === 0 ? (
              <>
                No tasks yet. Press <Kbd>n</Kbd> to add one.
              </>
            ) : (
              "Nothing here."
            )}
          </p>
        )}

        <div className="flex flex-col gap-3">
          {sectionTasks.map((task, idx) => {
            const heading = sections.find((s) => s.tasks[0] === task)?.label;
            return (
              <Fragment key={task.id}>
                {heading && (
                  <h3
                    className={cn(
                      "px-1 text-sm font-medium text-muted-foreground",
                      idx > 0 && "pt-3"
                    )}
                  >
                    {heading}
                  </h3>
                )}
                {renderTask(task, idx)}
              </Fragment>
            );
          })}
        </div>
      </div>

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
