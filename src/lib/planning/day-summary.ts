import { isTaskSnoozed } from "@/lib/backlog/backlog-task-utils";
import { taskFacts } from "@/lib/backlog/task-tags";
import { clockToTimestamp, endTimeToTimestamp } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import type { TimelineEvent } from "@/lib/timeline/timeline-models";

const MINUTE = 60_000;

export type DaySummary = {
  // Now until the finish time.
  minutesLeft: number;
  // minutesLeft minus the meetings still ahead.
  freeMinutes: number;
  // What the open, awake tasks ask of today.
  plannedMinutes: number;
};

const eventWindow = (event: TimelineEvent, now: Date): [number, number] => {
  const start = clockToTimestamp(event.rawTime, "00:00", now);
  return [start, start + event.durationMinutes * MINUTE];
};

export const summarizeDay = (
  tasks: BacklogTask[],
  events: TimelineEvent[],
  endTime: string,
  now: Date = new Date()
): DaySummary => {
  const nowMs = now.getTime();
  const endMs = endTimeToTimestamp(endTime, now);
  const minutesLeft = Math.max(0, Math.round((endMs - nowMs) / MINUTE));

  let busy = 0;
  for (const event of events) {
    if (event.completed) continue;
    const [start, end] = eventWindow(event, now);
    const from = Math.max(start, nowMs);
    const to = Math.min(end, endMs);
    if (to > from) busy += (to - from) / MINUTE;
  }

  const plannedMinutes = tasks
    .filter(
      (task) => !task.isDone && !task.isPostponed && !isTaskSnoozed(task, nowMs)
    )
    .reduce((sum, task) => sum + taskFacts(task).todayMinutes, 0);

  return {
    minutesLeft,
    freeMinutes: Math.max(0, Math.round(minutesLeft - busy)),
    plannedMinutes,
  };
};
