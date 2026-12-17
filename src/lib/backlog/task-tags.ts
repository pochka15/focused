import { isTaskSnoozed, toTimestamp } from "@/lib/backlog/backlog-task-utils";
import { clockToTimestamp } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";

// Tailwind-style task tags: a line of lowercase words, e.g. "must 4h ch-1".

export type TagPriority = "must" | "should" | "maybe";

export type ParsedTags = {
  priority: TagPriority;
  forMe: boolean;
  // Total time to finish.
  totalMinutes: number | null;
  // Planner hint: it can be sliced into chunks of this size.
  chunkMinutes: number | null;
  // at-16:00: start working at 16:00; the task waits until then. The form
  // writes every "start later" as at-HH:MM. in-2h / w-2h / wait-2h (start in
  // 2 hours) are still read, e.g. from older tags.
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

export const FOR_ME_WORD = "me";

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
    forMe: false,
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
    if (priority) result.priority = priority;
    else if (word === FOR_ME_WORD) result.forMe = true;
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
  forMe: boolean;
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
    forMe: tags.forMe,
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
  { id: "todo", label: "Rest" },
  { id: "waiting", label: "Postponed" },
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
  if (isSmall(tags)) return "small";
  return "todo";
};

const isSmall = (tags: ParsedTags) =>
  tags.totalMinutes !== null && tags.totalMinutes <= SMALL_MAX_MINUTES;

// ─── Sections inside a tab ────────────────────────────────────────────────────

export type TabSection = { label: string | null; tasks: BacklogTask[] };

// What a tab shows, in order, under subheadings. The tiles still count each
// task once (by `taskTab`), but the Small tab also lists the small musts, so
// it shows everything that fits a short gap.
export const tabSections = (
  tab: BacklogTab,
  byTab: Record<BacklogTab, BacklogTask[]>
): TabSection[] => {
  // Each task goes under the first heading whose rule it matches; empty
  // headings are left out.
  const split = (
    tasks: BacklogTask[],
    rules: [string, (tags: ParsedTags) => boolean][]
  ): TabSection[] => {
    const sections = rules.map(([label]) => ({
      label,
      tasks: [] as BacklogTask[],
    }));
    for (const task of tasks) {
      const tags = parseTags(task.tags);
      const index = rules.findIndex(([, rule]) => rule(tags));
      sections[index === -1 ? sections.length - 1 : index]!.tasks.push(task);
    }
    return sections.filter((s) => s.tasks.length > 0);
  };
  const always = () => true;

  switch (tab) {
    case "must":
      return split(byTab.must, [
        ["Thank me later", (t) => t.forMe],
        ["Must", always],
      ]);
    case "small":
      return split(
        [
          ...byTab.must.filter((t) => isSmall(parseTags(t.tags))),
          ...byTab.small,
        ],
        [
          ["Must", (t) => t.priority === "must"],
          ["The rest", always],
        ]
      );
    case "todo":
      return split(byTab.todo, [
        ["Thank me later", (t) => t.forMe],
        ["Should", (t) => t.priority !== "maybe"],
        ["Maybe", always],
      ]);
    default:
      return byTab[tab].length > 0 ? [{ label: null, tasks: byTab[tab] }] : [];
  }
};

// ─── Start later: at-16:00 ────────────────────────────────────────────────────

const pad2 = (n: number) => String(n).padStart(2, "0");

// The tag word for a moment, e.g. "at-16:30".
export const waitWordAt = (date: Date): string =>
  `at-${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

const isWaitWord = (word: string) => /^(?:in|at|w|wait)-/.test(word);

// The tag line with its start-later word replaced (or removed, for null).
export const withWaitWord = (tagLine: string, word: string | null): string =>
  [...tagLine.split(/\s+/).filter((w) => w && !isWaitWord(w)), word]
    .filter(Boolean)
    .join(" ");

const sameWait = (a: ParsedTags, b: ParsedTags) =>
  a.waitMinutes === b.waitMinutes && a.waitAt === b.waitAt;

// The snooze follows the start-later word when a task is saved. A word that
// did not change keeps the earlier time, so editing a note does not push the
// start back. A clock that already passed today means tomorrow. No word, no
// snooze.
export const resolveTaskTimes = (
  tagLine: string,
  previous: Pick<BacklogTask, "tags" | "snoozeUntil"> | undefined,
  now: Date = new Date()
): { snoozeUntil: string | null } => {
  const tags = parseTags(tagLine);
  const before = previous ? parseTags(previous.tags) : null;

  const hasWait = tags.waitMinutes !== null || tags.waitAt !== null;
  if (!hasWait) return { snoozeUntil: null };
  if (before && sameWait(tags, before))
    return { snoozeUntil: previous?.snoozeUntil ?? null };

  if (tags.waitMinutes !== null)
    return {
      snoozeUntil: new Date(
        now.getTime() + tags.waitMinutes * 60_000
      ).toISOString(),
    };
  const until = new Date(clockToTimestamp(tags.waitAt!, "00:00", now));
  if (until.getTime() <= now.getTime()) until.setDate(until.getDate() + 1);
  return { snoozeUntil: until.toISOString() };
};

// The Snooze button: the task's tags and snooze with the start-later word set
// to `minutes` from now.
export const snoozedFor = (
  task: Pick<BacklogTask, "tags" | "snoozeUntil">,
  minutes: number,
  now: Date = new Date()
): { tags: string; snoozeUntil: string | null } => {
  const word = waitWordAt(new Date(now.getTime() + minutes * 60_000));
  const tags = withWaitWord(task.tags, word);
  return { tags, ...resolveTaskTimes(tags, task, now) };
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
