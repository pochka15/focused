import { groupIntoSections } from "@/lib/backlog/backlog-sections";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { showUndoNotification } from "@/lib/notifications/show-undo-notification";
import { Window as W, type UiWindow } from "@/shared-lib/shortcuts/window";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { tw } from "@/lib/utils";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BacklogModal } from "./backlog-modal";
import { BacklogPostponedOrDone } from "./backlog-postponed-or-done";
import { BacklogTaskCard } from "./backlog-task-card";
import { useBacklogShortcuts } from "./use-backlog-shortcuts";

const sectionTitleStyles = tw`
  flex items-center gap-2 text-[0.625rem] font-semibold tracking-widest
  text-muted-foreground uppercase
`;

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
  const [editingTask, setEditingTask] = useState<BacklogTask | undefined>();

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const queued = useMemo(() => new Set(queue), [queue]);

  const { sections, postponedTasks, doneTasks } = useMemo(() => {
    const active = tasks.filter((task) => !task.isPostponed && !task.isDone);
    return {
      sections: groupIntoSections(active, nowTick),
      postponedTasks: tasks.filter((task) => task.isPostponed && !task.isDone),
      doneTasks: tasks.filter((task) => task.isDone),
    };
  }, [tasks, nowTick]);

  const { sectionTasks, sectionStarts } = useMemo(() => {
    const sectionStarts: number[] = [];
    const sectionTasks: BacklogTask[] = [];
    for (const section of sections) {
      sectionStarts.push(sectionTasks.length);
      sectionTasks.push(...section.tasks);
    }
    return { sectionTasks, sectionStarts };
  }, [sections]);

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
    if (editingTask) {
      updateTask({ ...values, id: editingTask.id });
    } else {
      addTask({ ...values, id: consumeNextId() });
    }
    setEditingTask(undefined);
  };

  const openModal = (task?: BacklogTask) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  useBacklogShortcuts({
    modalOpen,
    sectionTasks,
    sectionStarts,
    sectionsWindow,
    setSectionsWindow,
    openModal,
    postponeTask,
    toggleQueue,
  });

  const setCardRef = (id: number) => (el: HTMLDivElement | null) => {
    cardRefs.current.set(id, el);
  };

  return (
    <div>
      <BacklogModal
        opened={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(undefined);
        }}
        onSubmit={handleSubmit}
        editing={editingTask}
      />

      <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between gap-4 bg-background/90 px-4 py-2 backdrop-blur-sm">
        <h2 className="text-lg font-semibold tracking-wider uppercase">
          Backlog
        </h2>
        <div className="flex items-center gap-2">
          <Button size="xs" variant="outline" onClick={() => openModal()}>
            <Plus data-icon="inline-start" />
            New
          </Button>
        </div>
      </div>

      <div className="flex max-w-4xl flex-col gap-6">
        <div className="contents">
          {sections.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {tasks.length > 0 ? (
                "Everything is parked."
              ) : (
                <>
                  No tasks yet. Press <Kbd>n</Kbd> to add one.
                </>
              )}
            </p>
          )}
          {sections.map((section, sectionIdx) => {
            const start = sectionStarts[sectionIdx] ?? 0;
            const Icon = section.icon;
            return (
              <section key={section.tag} className="flex flex-col gap-2">
                <p className={sectionTitleStyles}>
                  <Icon strokeWidth={1.5} className="size-3.5" />
                  {section.title}
                  <span className="font-mono">({section.tasks.length})</span>
                </p>
                {section.tasks.map((task, idx) => {
                  const flatIdx = start + idx;
                  return (
                    <BacklogTaskCard
                      key={task.id}
                      task={task}
                      isSelected={flatIdx === sectionsWindow.cursor}
                      isQueued={queued.has(task.id)}
                      cardRef={setCardRef(task.id)}
                      onSelect={() => {
                        setSectionsWindow((w) => W.withCursor(w, flatIdx));
                      }}
                      onEdit={() => openModal(task)}
                      onToggleQueue={() => toggleQueue(task.id)}
                      onPostpone={() => postponeTask(task.id)}
                      onSnooze={(minutes) => snoozeTask(task, minutes)}
                      onClearSnooze={() => clearTaskSnooze(task)}
                      onDelete={() => deleteWithUndo(task)}
                    />
                  );
                })}
              </section>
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
