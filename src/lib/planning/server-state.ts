import { isTaskSnoozed } from "@/lib/backlog/backlog-task-utils";
import { taskFacts, taskHash, taskTab } from "@/lib/backlog/task-tags";
import { todayKey } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import type { TimelineEvent } from "@/lib/timeline/timeline-models";
import { summarizeDay } from "./day-summary";
import { PLANNING_VERSION, type ServerState } from "./planning-types";

type Input = {
  tasks: BacklogTask[];
  queue: number[];
  events: TimelineEvent[];
  endTime: string;
  iterationMinutes: number;
  spentTodayMinutes: number;
  now?: Date;
};

const pad = (n: number) => String(n).padStart(2, "0");

// Everything the agent needs, with the arithmetic already done locally.
export const buildServerState = ({
  tasks,
  queue,
  events,
  endTime,
  iterationMinutes,
  spentTodayMinutes,
  now = new Date(),
}: Input): ServerState => {
  const summary = summarizeDay(tasks, events, endTime, now);
  const open = tasks.filter((task) => !task.isDone && !task.isPostponed);
  const queued = new Set(queue);

  return {
    version: PLANNING_VERSION,
    sentAt: now.toISOString(),
    day: {
      date: todayKey(now),
      now: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
      endTime,
      iterationMinutes,
      spentTodayMinutes,
      ...summary,
    },
    events: events.map((event) => ({
      time: event.rawTime,
      name: event.name,
      minutes: event.durationMinutes,
      done: !!event.completed,
    })),
    tasks: open.map((task) => {
      const facts = taskFacts(task);
      return {
        id: task.id,
        hash: taskHash(task),
        name: task.name,
        notes: task.description,
        tackle: task.tackle,
        tags: task.tags,
        tab: taskTab(task, now.getTime(), queued.has(task.id)),
        priority: facts.priority,
        reward: facts.reward,
        totalMinutes: facts.totalMinutes,
        chunkMinutes: facts.chunkMinutes,
        spentMinutes: task.spentMinutes,
        remainingMinutes: facts.remainingMinutes,
        todayMinutes: facts.todayMinutes,
        hiddenUntil: isTaskSnoozed(task, now.getTime())
          ? task.snoozeUntil
          : null,
      };
    }),
  };
};
