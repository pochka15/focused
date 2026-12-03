import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { useSyncStore } from "@/lib/stores/sync-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { useEffect } from "react";

const SYNC_INTERVAL_MS = 15 * 60_000;
// After a change, wait for this much quiet before sending.
const CHANGE_DEBOUNCE_MS = 5_000;

// Sends the state at start, every 15 minutes, and shortly after anything the
// agent looks at changes. The Sync button on the backlog sends it on demand.
export const useServerSync = () => {
  useEffect(() => {
    const sync = () => void useSyncStore.getState().syncNow();
    let debounce: number | undefined;
    const onChange = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(sync, CHANGE_DEBOUNCE_MS);
    };

    sync();
    const timer = window.setInterval(sync, SYNC_INTERVAL_MS);

    const unsubscribers = [
      useBacklogStore.subscribe((s, prev) => {
        if (s.tasks !== prev.tasks || s.queue !== prev.queue) onChange();
      }),
      useDayStore.subscribe((s, prev) => {
        if (
          s.spentMinutes !== prev.spentMinutes ||
          s.iterationMinutes !== prev.iterationMinutes ||
          s.endTime !== prev.endTime ||
          s.startTime !== prev.startTime
        )
          onChange();
      }),
      // Not the quick note: typing there must not trigger sends.
      useTimelineStore.subscribe((s, prev) => {
        if (s.items !== prev.items) onChange();
      }),
    ];

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(debounce);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);
};
