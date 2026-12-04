import { EventModal } from "@/components/timeline/event-modal";
import { TimelineEventRow } from "@/components/timeline/timeline-event-row";
import { TimelineSectionHeader } from "@/components/timeline/timeline-section-header";
import { Kbd } from "@/components/ui/kbd";
import { showUndoNotification } from "@/lib/notifications/show-undo-notification";
import { EVENTS_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import {
  isTimelineEvent,
  type NewTimelineEvent,
  type TimelineEvent,
} from "@/lib/timeline/timeline-models";
import { isInputFocused } from "@/shared-lib/shortcuts/is-input-focused";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { useMemo, useState } from "react";

export function EventsView() {
  const items = useTimelineStore((s) => s.items);
  const addItem = useTimelineStore((s) => s.addItem);
  const editItem = useTimelineStore((s) => s.editItem);
  const archiveItem = useTimelineStore((s) => s.archiveItem);
  const restoreItem = useTimelineStore((s) => s.restoreItem);

  const events = useMemo(
    () =>
      items
        .filter(isTimelineEvent)
        .sort((a, b) => a.rawTime.localeCompare(b.rawTime)),
    [items]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | undefined>();

  const openNew = () => {
    setEditingEvent(undefined);
    setModalOpen(true);
  };

  useShortcuts({
    name: "eventsView",
    enabled: !modalOpen,
    keys: (key, event) => {
      if (isInputFocused()) return false;
      if (key === EVENTS_SHORTCUTS.newEvent) {
        event.preventDefault();
        openNew();
        return true;
      }
      return false;
    },
  });

  const deleteWithUndo = (item: TimelineEvent) => {
    archiveItem(item.id);
    showUndoNotification(
      `del-${item.id}`,
      `"${item.name}" removed`,
      () => restoreItem(item),
      "bottom-left"
    );
  };

  const handleSubmit = (values: NewTimelineEvent) => {
    if (editingEvent) editItem({ ...editingEvent, ...values });
    else addItem(values);
    setEditingEvent(undefined);
  };

  return (
    <div>
      <EventModal
        opened={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(undefined);
        }}
        onSubmit={handleSubmit}
        editing={editingEvent}
      />

      <TimelineSectionHeader
        title="Events"
        hint=""
        buttonLabel="New"
        onButtonClick={openNew}
      />

      {events.length === 0 && (
        <p className="mb-4 text-base text-muted-foreground">
          No events today. Press <Kbd>{EVENTS_SHORTCUTS.newEvent}</Kbd> to add
          one.
        </p>
      )}

      <div className="flex max-w-4xl flex-col gap-3">
        {events.map((ev) => (
          <TimelineEventRow
            key={ev.id}
            event={ev}
            onEdit={(event) => {
              setEditingEvent(event);
              setModalOpen(true);
            }}
            onDelete={deleteWithUndo}
          />
        ))}
      </div>
    </div>
  );
}
