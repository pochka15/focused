import { isTaskSnoozed, toTimestamp } from "@/lib/backlog/backlog-task-utils";
import { clockToTimestamp } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";

// Tailwind-style task tags: a line of lowercase words, e.g. "must 4h ch-1".

export type TagPriority = "must" | "should" | "maybe";
export type TagReward = 1 | 2 | 3;

export type ParsedTags = {
  priority: TagPriority;
  // v1 / v2 / v3: how much finishing it is worth. No word means v1.
  reward: TagReward;
  // Total time to finish.
  totalMinutes: number | null;
  // Planner hint: it can be sliced into chunks of this size.
  chunkMinutes: number | null;
  // in-2h / w-2h / wait-2h / at-16:00 all mean the same: start working in 2
  // hours (or at 16:00). The task waits until then.
  waitMinutes: number | null;
  waitAt: string | null;
  // Words that matched nothing, so typos are visible instead of dropped.
  unknown: string[];
};

const PRIORITIES: Record<string, TagPriority> = {
  must: "must",
  mu: "must",
  should: "should",
  sh: "should",
  maybe: "maybe",
  mb: "maybe",
};

const REWARDS: Record<string, TagReward> = { v1: 1, v2: 2, v3: 3 };

// The tag line with short words written out ("mu" -> "must"), for display.
export const expandTags = (text: string): string =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => PRIORITIES[word.toLowerCase()] ?? word)
    .join(" ");

// "15m", "2h", "1.5h"; a bare number is hours when `bareHours` is set ("ch-1").
const toMinutes = (text: string, bareHours = false): number | null => {
  const match = /^(\d+(?:\.\d+)?)([mh]?)$/.exec(text);
  if (!match || (!match[2] && !bareHours)) return null;
  const value = Number(match[1]);
  return Math.round(match[2] === "m" ? value : value * 60);
};

// All of these say "start later"; the number or clock after the dash is when.
const DELAY_WORDS = new Set(["in", "at", "w", "wait"]);

const isClock = (text: string) => /^\d{1,2}:\d{2}$/.test(text);

export const parseTags = (text: string): ParsedTags => {
  const result: ParsedTags = {
    priority: "should",
    reward: 1,
    totalMinutes: null,
    chunkMinutes: null,
    waitMinutes: null,
    waitAt: null,
    unknown: [],
  };

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);

  // Later words override earlier ones, so "should must" is a must.
  for (const word of words) {
    const [name, ...rest] = word.split("-");
    const value = rest.join("-");
    const priority = PRIORITIES[word];
    const reward = REWARDS[word];
    if (priority) result.priority = priority;
    else if (reward) result.reward = reward;
    else if (toMinutes(word) !== null) result.totalMinutes = toMinutes(word);
    else if ((name === "chunk" || name === "ch") && toMinutes(value, true))
      result.chunkMinutes = toMinutes(value, true);
    else if (DELAY_WORDS.has(name ?? "") && toMinutes(value) !== null)
      result.waitMinutes = toMinutes(value);
    else if (DELAY_WORDS.has(name ?? "") && isClock(value))
      result.waitAt = value;
    else result.unknown.push(word);
  }
  return result;
};

// ─── Derived task facts ───────────────────────────────────────────────────────

export type TaskFacts = {
  tags: ParsedTags;
  priority: TagPriority;
  reward: TagReward;
  totalMinutes: number | null;
  chunkMinutes: number | null;
  remainingMinutes: number | null;
  // What the task adds to today's load: one round if it is sliced, else what
  // is left. Unsized tasks add nothing.
  todayMinutes: number;
};

export const taskFacts = (
  task: Pick<BacklogTask, "tags" | "spentMinutes">
): TaskFacts => {
  const tags = parseTags(task.tags);
  const remaining =
    tags.totalMinutes === null
      ? null
      : Math.max(0, tags.totalMinutes - task.spentMinutes);
  const today =
    remaining === null
      ? 0
      : tags.chunkMinutes
        ? Math.min(remaining, tags.chunkMinutes)
        : remaining;
  return {
    tags,
    priority: tags.priority,
    reward: tags.reward,
    totalMinutes: tags.totalMinutes,
    chunkMinutes: tags.chunkMinutes,
    remainingMinutes: remaining,
    todayMinutes: today,
  };
};

// ─── Tabs ─────────────────────────────────────────────────────────────────────

export type BacklogTab =
  | "check"
  | "inbox"
  | "must"
  | "small"
  | "todo"
  | "waiting";

export const BACKLOG_TABS: { id: BacklogTab; label: string }[] = [
  { id: "check", label: "Overview" },
  { id: "inbox", label: "Inbox" },
  { id: "must", label: "Must" },
  { id: "small", label: "Small" },
  { id: "todo", label: "To-Do" },
  { id: "waiting", label: "Waiting" },
];

const SMALL_MAX_MINUTES = 15;

// A delayed task whose time came today and that is not queued yet: it is time
// to start it.
export const isWoken = (
  task: Pick<BacklogTask, "snoozeUntil">,
  now: number
): boolean => {
  const ts = toTimestamp(task.snoozeUntil);
  if (ts === null || ts > now) return false;
  const startOfDay = new Date(now).setHours(0, 0, 0, 0);
  return ts >= startOfDay;
};

// Each task lives in exactly one tab; the first matching rule wins.
export const taskTab = (
  task: Pick<BacklogTask, "tags" | "snoozeUntil">,
  now: number = Date.now(),
  queued: boolean = false
): BacklogTab => {
  if (isTaskSnoozed(task as BacklogTask, now)) return "waiting";
  if (!queued && isWoken(task, now)) return "check";
  if (task.tags.trim() === "") return "inbox";
  const tags = parseTags(task.tags);
  if (tags.priority === "must") return "must";
  if (tags.totalMinutes !== null && tags.totalMinutes <= SMALL_MAX_MINUTES)
    return "small";
  return "todo";
};

// ─── Resolving in-2h / at-16:00 ───────────────────────────────────────────────

const sameWait = (a: ParsedTags, b: ParsedTags) =>
  a.waitMinutes === b.waitMinutes && a.waitAt === b.waitAt;
// Turns the relative words into an absolute time when a task is saved. A word
// that did not change keeps the earlier time, so editing a note does not push
// the start back. A removed word leaves the snooze alone (the Snooze button
// may have set it).
export const resolveTaskTimes = (
  tagLine: string,
  previous: Pick<BacklogTask, "tags" | "snoozeUntil"> | undefined,
  now: Date = new Date()
): { snoozeUntil: string | null } => {
  const tags = parseTags(tagLine);
  const before = previous ? parseTags(previous.tags) : null;

  let snoozeUntil = previous?.snoozeUntil ?? null;
  const hasWait = tags.waitMinutes !== null || tags.waitAt !== null;
  if (hasWait && !(before && sameWait(tags, before))) {
    const until =
      tags.waitMinutes !== null
        ? new Date(now.getTime() + tags.waitMinutes * 60_000)
        : new Date(clockToTimestamp(tags.waitAt!, "00:00", now));
    snoozeUntil = until.getTime() > now.getTime() ? until.toISOString() : null;
  }
  return { snoozeUntil };
};

// ─── Hash ─────────────────────────────────────────────────────────────────────

// Changes whenever something the agent looked at changes. The agent echoes it
// back, so the two sides never need to share an algorithm.
export const taskHash = (
  task: Pick<
    BacklogTask,
    "name" | "tags" | "description" | "tackle" | "spentMinutes"
  >
): string => {
  const text = [
    task.name,
    task.tags,
    task.description,
    task.tackle,
    task.spentMinutes,
  ].join("\n");
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};
