import { getMinutesUntil } from "@/lib/notifications/notifications-utils";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { isTimelineEvent, type TimelineEvent } from "./timeline-models";
import { useEffect, useState } from "react";

const SOON_THRESHOLD_MINUTES = 30;
const TICK_MS = 30_000;

export type SoonEvent = { event: TimelineEvent; minutesUntil: number };

const minutesUntilEvent = (event: TimelineEvent): number | null => {
  const match = event.rawTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return getMinutesUntil(Number(match[1]), Number(match[2]));
};

// The next event that starts within half an hour, or is still running.
export const useSoonEvent = (): SoonEvent | null => {
  const items = useTimelineStore((s) => s.items);
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const soon = items
    .filter(isTimelineEvent)
    .filter((event) => !event.completed)
    .map((event) => ({ event, minutesUntil: minutesUntilEvent(event) }))
    .filter(
      (entry): entry is SoonEvent =>
        entry.minutesUntil !== null &&
        entry.minutesUntil <= SOON_THRESHOLD_MINUTES &&
        entry.minutesUntil > -entry.event.durationMinutes
    )
    .sort((a, b) => a.minutesUntil - b.minutesUntil);

  return soon[0] ?? null;
};
