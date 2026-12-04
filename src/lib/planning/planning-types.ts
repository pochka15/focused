import type { BacklogTab } from "@/lib/backlog/task-tags";

// Contract with the Go server and the Claude agent. Keep in sync with
// server/README.md. Both files carry a version so either side can evolve.
export const PLANNING_VERSION = 1;

export type ServerStateTask = {
  id: number;
  // Changes whenever name, tags, notes, tackle or spent time change.
  hash: string;
  name: string;
  notes: string;
  tackle: string;
  tags: string;
  tab: BacklogTab;
  priority: "must" | "should" | "maybe";
  // 1-3, from the v1/v2/v3 tag; 1 when the task has none.
  reward: 1 | 2 | 3;
  totalMinutes: number | null;
  chunkMinutes: number | null;
  spentMinutes: number;
  remainingMinutes: number | null;
  todayMinutes: number;
  hiddenUntil: string | null;
};

export type ServerState = {
  version: typeof PLANNING_VERSION;
  sentAt: string;
  day: {
    date: string;
    now: string;
    endTime: string;
    iterationMinutes: number;
    spentTodayMinutes: number;
    minutesLeft: number;
    freeMinutes: number;
    plannedMinutes: number;
  };
  events: { time: string; name: string; minutes: number; done: boolean }[];
  tasks: ServerStateTask[];
};

export type OverviewKind = "focus" | "time" | "small";

export type OverviewLine = {
  kind: OverviewKind;
  text: string;
  tab?: BacklogTab;
};

export type Suggestion = { taskId: number; taskHash: string; why: string } & (
  | { kind: "postpone" }
  | { kind: "tags"; value: string }
);

export type Hints = {
  version: typeof PLANNING_VERSION;
  generatedAt: string;
  basedOnSentAt: string;
  overview: OverviewLine[];
  suggestions: Suggestion[];
};

export const suggestionKey = (
  s: Pick<Suggestion, "taskId" | "taskHash" | "kind">
) => `${s.taskId}:${s.taskHash}:${s.kind}`;
