import type { TimelineEvent } from "@/lib/timeline/timeline-models";
import { TIMELINE_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";
import { isInputFocused } from "@/shared-lib/shortcuts/is-input-focused";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { useDayStore } from "@/lib/stores/day-store";
import { useSyncStore } from "@/lib/stores/sync-store";
import type { Dispatch, RefObject, SetStateAction } from "react";

type UseTimelineShortcutsArgs = {
  eventModalOpen: boolean;
  quickNoteRef: RefObject<HTMLTextAreaElement | null>;
  setEditingEvent: Dispatch<SetStateAction<TimelineEvent | undefined>>;
  setEventModalOpen: Dispatch<SetStateAction<boolean>>;
  focusNotesTab: () => void;
  onNewBacklogTask: () => void;
  onNewQueueTask: () => void;
};

export const useTimelineShortcuts = ({
  eventModalOpen,
  quickNoteRef,
  setEditingEvent,
  setEventModalOpen,
  focusNotesTab,
  onNewBacklogTask,
  onNewQueueTask,
}: UseTimelineShortcutsArgs) => {
  const stepProgress = useDayStore((s) => s.stepProgress);

  useShortcuts({
    name: "timelineView",
    enabled: !eventModalOpen,
    keys: (key, event) => {
      // Typing in a note, the quick note or the finish-time field: stay out.
      if (isInputFocused()) {
        if (key === TIMELINE_SHORTCUTS.escape) {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }
        return true;
      }

      // 1, 2, 3...: jump to that card's note.
      if (/^[1-9]$/.test(key)) {
        const note = document.querySelector<HTMLTextAreaElement>(
          `[data-queue-note="${key}"]`
        );
        if (note) {
          event.preventDefault();
          note.focus();
        }
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.quickNote) {
        event.preventDefault();
        quickNoteRef.current?.focus();
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.openNotes) {
        event.preventDefault();
        focusNotesTab();
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.addIteration) {
        stepProgress(1);
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.subtractIteration) {
        stepProgress(-1);
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.newBacklogTask) {
        event.preventDefault();
        onNewBacklogTask();
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.newQueueTask) {
        event.preventDefault();
        onNewQueueTask();
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.sync) {
        // Same as the Sync button: send the state, run the agent now.
        const sync = useSyncStore.getState();
        if (sync.status !== "syncing") void sync.syncNow(true);
        return true;
      }
      if (key === TIMELINE_SHORTCUTS.newEvent) {
        setEditingEvent(undefined);
        setEventModalOpen(true);
        return true;
      }
      return false;
    },
  });
};
