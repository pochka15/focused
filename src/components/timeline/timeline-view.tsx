import { BacklogModal } from "@/components/backlog/backlog-modal";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import type {
  NewTimelineEvent,
  TimelineEvent,
} from "@/lib/timeline/timeline-models";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState } from "react";
import { SyncButton } from "@/components/shell/sync-button";
import { DayBattery } from "./day-battery";
import { EventModal } from "./event-modal";
import { FinishReminder } from "./finish-reminder";
import { IterationBar } from "./iteration-bar";
import { QueueTaskList } from "./queue-task-list";
import { QuickNoteCard } from "./quick-note-card";
import { SpentToday } from "./spent-today";
import { TimelineNotesTab } from "./timeline-notes-tab";
import { useTimelineShortcuts } from "./use-timeline-shortcuts";

type TimelineTab = "focus" | "notes";

export function TimelineView() {
  const addItem = useTimelineStore((s) => s.addItem);
  const editItem = useTimelineStore((s) => s.editItem);
  const quickNote = useTimelineStore((s) => s.quickNote);
  const setQuickNote = useTimelineStore((s) => s.setQuickNote);
  const ensureToday = useDayStore((s) => s.ensureToday);

  const [activeTab, setActiveTab] = useState<TimelineTab>("focus");
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | undefined>();
  const [editedBacklogTask, setEditedBacklogTask] = useState<
    BacklogTask | undefined
  >();
  // A new task: for the backlog, or straight into this iteration's queue.
  const [creating, setCreating] = useState<"backlog" | "queue" | null>(null);

  const showBacklogModal = editedBacklogTask !== undefined || creating !== null;
  const closeBacklogModal = () => {
    setEditedBacklogTask(undefined);
    setCreating(null);
  };
  const updateTask = useBacklogStore((s) => s.updateTask);
  const queue = useBacklogStore((s) => s.queue);
  const addTask = useBacklogStore((s) => s.addTask);
  const consumeNextId = useBacklogStore((s) => s.consumeNextId);
  const enqueue = useBacklogStore((s) => s.enqueue);
  const backlog = useBacklogStore((s) => s.tasks);

  const queueTasks = useMemo(() => {
    const byId = new Map(backlog.map((t) => [t.id, t]));
    return queue
      .map((id) => byId.get(id))
      .filter((task): task is BacklogTask => !!task && !task.isDone);
  }, [queue, backlog]);

  const quickNoteRef = useRef<HTMLTextAreaElement | null>(null);

  // The day rolls over while the app stays open.
  useEffect(() => {
    ensureToday();
    const timer = window.setInterval(ensureToday, 60_000);
    return () => window.clearInterval(timer);
  }, [ensureToday]);

  useTimelineShortcuts({
    eventModalOpen,
    quickNoteRef,
    setEditingEvent,
    setEventModalOpen,
    focusNotesTab: () => setActiveTab("notes"),
    onNewBacklogTask: () => setCreating("backlog"),
    onNewQueueTask: () => setCreating("queue"),
  });

  const handleEventSubmit = (newItem: NewTimelineEvent) => {
    if (editingEvent) {
      editItem({ ...editingEvent, ...newItem });
    } else {
      addItem(newItem);
    }
    setEditingEvent(undefined);
  };

  return (
    <div className="relative">
      <BacklogModal
        opened={showBacklogModal}
        onClose={closeBacklogModal}
        onSubmit={(values) => {
          if (editedBacklogTask) {
            updateTask({ ...editedBacklogTask, ...values });
          } else {
            const id = consumeNextId();
            addTask({ id, ...values });
            if (creating === "queue") enqueue(id);
            toast.success(
              creating === "queue"
                ? "Added to this iteration"
                : "Added to backlog",
              { description: values.name }
            );
          }
          closeBacklogModal();
        }}
        editing={editedBacklogTask}
        heading={
          creating === "queue" ? "New task for this iteration" : "New task"
        }
      />
      <EventModal
        opened={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(undefined);
        }}
        onSubmit={handleEventSubmit}
        editing={editingEvent}
      />

      <div className="absolute top-1 right-0 z-10 flex items-center gap-2">
        <SyncButton />
        <DayBattery />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) =>
          setActiveTab((value as TimelineTab) ?? "focus")
        }
      >
        <TabsList>
          <TabsTrigger value="focus">Focus</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="focus" keepMounted className="pt-6">
          <div className="flex max-w-4xl flex-col gap-5">
            <IterationBar />
            <QuickNoteCard
              textareaRef={(el) => {
                quickNoteRef.current = el;
              }}
              value={quickNote}
              onChange={setQuickNote}
            />
            <FinishReminder />
            <QueueTaskList tasks={queueTasks} onEdit={setEditedBacklogTask} />
          </div>

          {activeTab === "focus" && <SpentToday />}
        </TabsContent>

        <TabsContent value="notes" keepMounted className="pt-6">
          <TimelineNotesTab
            active={activeTab === "notes"}
            onClose={() => setActiveTab("focus")}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
