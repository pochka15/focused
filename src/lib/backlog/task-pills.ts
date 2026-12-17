import { formatMinutes, parseLoggedDuration } from "@/lib/day/day-utils";
import { FOR_ME_WORD, parseTags, waitWordAt } from "./task-tags";

// The tag line of a task as five answers, one per question, in the order the
// form asks them.
export const PILLS = [
  { key: "priority", question: "must?" },
  { key: "me", question: "for me?" },
  { key: "total", question: "how long?" },
  { key: "chunk", question: "in rounds?" },
  { key: "wait", question: "start later?" },
] as const;

export type PillKey = (typeof PILLS)[number]["key"];
export type Pills = Record<PillKey, string>;

export const emptyPills = (): Pills => ({
  priority: "",
  me: "",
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

// Splits a stored tag line into pills. A word that fits no question lands in
// "how long?", where it shows up in red instead of being dropped.
export const pillsFromTags = (tags: string): Pills => {
  const pills = emptyPills();
  for (const word of tags.toLowerCase().split(/\s+/).filter(Boolean)) {
    if (SHORT_PRIORITY[word]) pills.priority = SHORT_PRIORITY[word];
    else if (PRIORITY_CODES.includes(word)) pills.priority = word;
    else if (word === FOR_ME_WORD) pills.me = FOR_ME_WORD;
    else if (/^(ch|chunk)-/.test(word)) pills.chunk = word;
    else if (/^(in|at|w|wait)-/.test(word)) pills.wait = word;
    else pills.total = word;
  }
  return pills;
};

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

// Every "start later" answer becomes a clock, at-HH:MM, so the snooze has one
// source: "in 2h" -> now + 2h, "at 16" / "16" -> 16:00, "16:30" stays. A bare
// number up to 23 is an hour of the day, anything else a duration.
const normalizeWait = (t: string, now: Date): string => {
  if (t === "") return t;
  const head = /^(wait|in|at|w)-?/.exec(t);
  const prefix = head?.[1];
  const value = t.slice(head?.[0].length ?? 0);
  const asClock = (text: string): string | null => {
    const match = /^(\d{1,2})(?::(\d{2}))?$/.exec(text);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2] ?? 0);
    if (h > 23 || m > 59) return null;
    return `at-${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  const inMinutes = (text: string): string | null => {
    const minutes = parseLoggedDuration(text);
    return minutes === null || minutes <= 0
      ? null
      : waitWordAt(new Date(now.getTime() + minutes * 60_000));
  };
  if (prefix === "at") return asClock(value) ?? t;
  if (prefix) return inMinutes(value) ?? t;
  if (value.includes(":") || /^\d{1,2}$/.test(value))
    return (Number(value.split(":")[0]) <= 23 && asClock(value)) || t;
  return inMinutes(value) ?? t;
};

const wordFor = (key: PillKey, raw: string, now: Date): string => {
  // Spaces are fine while typing ("1h 45m", "in 2h") but never part of a tag
  // word.
  const value = raw.replace(/\s+/g, "").toLowerCase();
  switch (key) {
    case "priority":
      return value;
    case "me":
      return value;
    case "total":
      return normalizeTotal(value);
    case "chunk":
      return normalizeChunk(value);
    case "wait":
      return normalizeWait(value, now);
  }
};

// What a pill holds once it is left: "in 2h" turns into the clock it means.
export const settlePill = (
  key: PillKey,
  raw: string,
  now: Date = new Date()
): string => {
  if (key !== "wait") return raw;
  const word = wordFor(key, raw, now);
  return isPillValid(key, raw, now) ? word : raw;
};

// The tag line the pills stand for. Words that mean nothing are kept, so they
// stay visible.
export const composeTags = (pills: Pills, now: Date = new Date()): string =>
  PILLS.map(({ key }) => wordFor(key, pills[key], now))
    .filter(Boolean)
    .join(" ");

// A tag line written the way the form writes it, e.g. a suggested "in-2h"
// becomes "at-16:30".
export const normalizeTagLine = (tags: string, now: Date = new Date()) =>
  composeTags(pillsFromTags(tags), now);

// Whether a pill's text is (or can still become, for the priority) a word the
// tag rules understand.
export const isPillValid = (
  key: PillKey,
  raw: string,
  now: Date = new Date()
): boolean => {
  const value = raw.trim().toLowerCase();
  if (value === "") return true;
  if (key === "priority")
    return PRIORITY_CODES.some((c) => c.startsWith(value));
  if (key === "me") return value === FOR_ME_WORD;
  return parseTags(wordFor(key, value, now)).unknown.length === 0;
};

// One line shown while a pill is focused: what can be typed there.
export const PILL_HINTS: Record<PillKey, string> = {
  priority: "must (mu)  should (sh)  maybe (mb)",
  me: "y: thank me later, it moves my own goals",
  total: "15m  1h  2h15m",
  chunk: "15m  1h  2h15m",
  wait: "in 2h, at 16, 16:30",
};

const PRIORITY_LABELS: Record<string, string> = {
  mu: "must",
  sh: "should",
  mb: "maybe",
};

// What an answered pill reads as once it is left, e.g. "mu" -> "must".
export const pillLabel = (key: PillKey, raw: string): string => {
  const value = raw.trim().toLowerCase();
  if (value === "" || !isPillValid(key, value)) return raw;
  const tags = parseTags(wordFor(key, value, new Date()));
  switch (key) {
    case "priority":
      return PRIORITY_LABELS[value] ?? raw;
    case "me":
      return "thank me later";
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
