import { formatMinutes, parseLoggedDuration } from "@/lib/day/day-utils";
import { parseTags } from "./task-tags";

// The tag line of a task as five answers, one per question, in the order the
// form asks them.
export const PILLS = [
  { key: "priority", question: "must?" },
  { key: "reward", question: "reward?" },
  { key: "total", question: "how long?" },
  { key: "chunk", question: "in rounds?" },
  { key: "wait", question: "start later?" },
] as const;

export type PillKey = (typeof PILLS)[number]["key"];
export type Pills = Record<PillKey, string>;

export const emptyPills = (): Pills => ({
  priority: "",
  reward: "",
  total: "",
  chunk: "",
  wait: "",
});

const PRIORITY_CODES = ["mu", "sh", "mb"];
const SHORT_PRIORITY: Record<string, string> = {
  must: "mu",
  should: "sh",
  maybe: "mb",
};

// A priority pill is done as soon as it holds one of the short words.
export const isPriorityComplete = (value: string): boolean =>
  PRIORITY_CODES.includes(value);

// Splits a stored tag line into pills. A word that fits no question lands in
// "how long?", where it shows up in red instead of being dropped.
export const pillsFromTags = (tags: string): Pills => {
  const pills = emptyPills();
  for (const word of tags.toLowerCase().split(/\s+/).filter(Boolean)) {
    if (SHORT_PRIORITY[word]) pills.priority = SHORT_PRIORITY[word];
    else if (PRIORITY_CODES.includes(word)) pills.priority = word;
    else if (/^v[123]$/.test(word)) pills.reward = word.slice(1);
    else if (/^(ch|chunk)-/.test(word)) pills.chunk = word;
    else if (/^(in|at|w|wait)-/.test(word)) pills.wait = word;
    else pills.total = word;
  }
  return pills;
};

const CLOCK = /^\d{1,2}:\d{2}$/;

// "1h45m", "1h 30m", "1.5h" and "90" all become "105m" etc.
const minutesWord = (text: string): string | null => {
  const minutes = parseLoggedDuration(text);
  return minutes === null ? null : `${minutes}m`;
};

const normalizeTotal = (t: string): string => minutesWord(t) ?? t;

const normalizeChunk = (t: string): string => {
  if (t === "") return t;
  const prefixed = /^(?:ch|chunk)-(.*)$/.exec(t);
  const value = prefixed ? prefixed[1]! : t;
  // "ch-1" is one hour, as the tag rules say.
  if (prefixed && /^\d+(?:\.\d+)?$/.test(value)) return t;
  const minutes = minutesWord(value);
  return minutes ? `ch-${minutes}` : t;
};

const normalizeWait = (t: string): string => {
  if (t === "") return t;
  const value = t.replace(/^(?:in|at|w|wait)-/, "");
  if (CLOCK.test(value)) return `at-${value}`;
  const minutes = minutesWord(value);
  return minutes ? `in-${minutes}` : t;
};

const wordFor = (key: PillKey, raw: string): string => {
  // Spaces are fine while typing ("1h 45m") but never part of a tag word.
  const value = raw.replace(/\s+/g, "").toLowerCase();
  switch (key) {
    case "priority":
      return value;
    case "reward":
      return value && `v${value}`;
    case "total":
      return normalizeTotal(value);
    case "chunk":
      return normalizeChunk(value);
    case "wait":
      return normalizeWait(value);
  }
};

// The tag line the pills stand for. Words that mean nothing are kept, so they
// stay visible.
export const composeTags = (pills: Pills): string =>
  PILLS.map(({ key }) => wordFor(key, pills[key]))
    .filter(Boolean)
    .join(" ");

// Whether a pill's text is (or can still become, for the priority) a word the
// tag rules understand.
export const isPillValid = (key: PillKey, raw: string): boolean => {
  const value = raw.trim().toLowerCase();
  if (value === "") return true;
  if (key === "priority")
    return PRIORITY_CODES.some((c) => c.startsWith(value));
  if (key === "reward") return /^[123]$/.test(value);
  return parseTags(wordFor(key, value)).unknown.length === 0;
};

// One line shown while a pill is focused: what can be typed there.
export const PILL_HINTS: Record<PillKey, string> = {
  priority: "must (mu)  should (sh)  maybe (mb)",
  reward: "1  2  3",
  total: "15m  1h  2h15m",
  chunk: "15m  1h  2h15m",
  wait: "in-2h  at-16:00",
};

const PRIORITY_LABELS: Record<string, string> = {
  mu: "must",
  sh: "should",
  mb: "maybe",
};
const REWARD_LABELS: Record<string, string> = {
  "1": "low",
  "2": "med",
  "3": "high",
};

// What an answered pill reads as once it is left, e.g. "mu" -> "must".
export const pillLabel = (key: PillKey, raw: string): string => {
  const value = raw.trim().toLowerCase();
  if (value === "" || !isPillValid(key, value)) return raw;
  const tags = parseTags(wordFor(key, value));
  switch (key) {
    case "priority":
      return PRIORITY_LABELS[value] ?? raw;
    case "reward":
      return `reward = ${REWARD_LABELS[value] ?? value}`;
    case "total":
      return tags.totalMinutes === null
        ? raw
        : formatMinutes(tags.totalMinutes);
    case "chunk":
      return tags.chunkMinutes === null
        ? raw
        : `split by ${formatMinutes(tags.chunkMinutes)}`;
    case "wait":
      if (tags.waitAt) return `at ${tags.waitAt}`;
      return tags.waitMinutes === null
        ? raw
        : `in ${formatMinutes(tags.waitMinutes)}`;
  }
};
