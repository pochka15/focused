export const ITERATION_MAX = 480;
// Iteration marks: a round is a brick, a pomo and a quick are circles.
export const ROUND_MINUTES = 60;
export const POMO_MINUTES = 30;
export const QUICK_MINUTES = 15;
export const DEFAULT_START_TIME = "10:00";
export const DEFAULT_END_TIME = "18:00";

export const todayKey = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

// "HH:mm" → timestamp of that time on the given day. Invalid input falls back
// to `fallback`.
export const clockToTimestamp = (
  clock: string,
  fallback: string,
  now: Date
): number => {
  const parse = (text: string) => /^(\d{1,2}):(\d{2})$/.exec(text);
  const match = parse(clock) ?? parse(fallback)!;
  const date = new Date(now);
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.getTime();
};

export const startTimeToTimestamp = (
  startTime: string,
  now: Date = new Date()
): number => clockToTimestamp(startTime, DEFAULT_START_TIME, now);

export const endTimeToTimestamp = (
  endTime: string,
  now: Date = new Date()
): number => clockToTimestamp(endTime, DEFAULT_END_TIME, now);

// Share of the working day that is still ahead, 0..1: full before the start
// time, empty after the end time.
export const getRemainingFraction = (
  startTime: string,
  endTime: string,
  now: number = Date.now()
): number => {
  const at = new Date(now);
  const start = startTimeToTimestamp(startTime, at);
  const end = endTimeToTimestamp(endTime, at);
  const total = end - start;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (end - now) / total));
};

export const formatMinutes = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

// "1h 15m", "2h", "45m".
export const formatIterationLabel = formatMinutes;

// Accepts "90", "90m", "1.5h", "1h30", "1h 30m" and "1:30"; null when the text
// isn't a duration.
const parseMinutes = (text: string): number | null => {
  const s = text.trim().toLowerCase().replace(",", ".");
  const clock = /^(\d+):(\d{1,2})$/.exec(s);
  const hours = /^(\d+(?:\.\d+)?)\s*h\s*(?:(\d+)\s*m?)?$/.exec(s);
  const mins = /^(\d+)\s*m?$/.exec(s);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (hours) return Math.round(Number(hours[1]) * 60 + Number(hours[2] ?? 0));
  if (mins) return Number(mins[1]);
  return null;
};

export type IterationMarkKind = "round" | "pomo" | "quick";

export type IterationMark = { kind: IterationMarkKind; minutes: number };

// 1h bricks first, then a 30m circle, then a small 15m circle.
export const iterationMarks = (minutes: number): IterationMark[] => {
  const marks: IterationMark[] = [];
  let left = Math.max(0, minutes);
  while (left >= ROUND_MINUTES) {
    marks.push({ kind: "round", minutes: ROUND_MINUTES });
    left -= ROUND_MINUTES;
  }
  if (left >= POMO_MINUTES) {
    marks.push({ kind: "pomo", minutes: POMO_MINUTES });
    left -= POMO_MINUTES;
  }
  if (left >= QUICK_MINUTES) {
    marks.push({ kind: "quick", minutes: QUICK_MINUTES });
  }
  return marks;
};

// A round takes two steps (started, done); a pomo or a quick takes one.
const stepsOf = (mark: IterationMark): number =>
  mark.kind === "round" ? 2 : 1;

export const totalSteps = (minutes: number): number =>
  iterationMarks(minutes).reduce((sum, mark) => sum + stepsOf(mark), 0);

// How each mark looks after `steps` steps: 0 planned, 1 started, 2 done.
export const markStages = (minutes: number, steps: number): (0 | 1 | 2)[] => {
  let left = Math.max(0, steps);
  return iterationMarks(minutes).map((mark) => {
    const need = stepsOf(mark);
    const used = Math.min(need, left);
    left -= used;
    if (used === 0) return 0;
    return used === need ? 2 : 1;
  });
};

// Minutes the progress is worth: a done mark in full, a started one by half.
export const progressedMinutes = (minutes: number, steps: number): number => {
  const stages = markStages(minutes, steps);
  return iterationMarks(minutes).reduce((sum, mark, i) => {
    const stage = stages[i];
    return (
      sum +
      (stage === 2
        ? mark.minutes
        : stage === 1
          ? Math.round(mark.minutes / 2)
          : 0)
    );
  }, 0);
};

const SPEC_UNITS = { r: ROUND_MINUTES, p: POMO_MINUTES, q: QUICK_MINUTES };

// "3r 1p", "2p", "q": r is a round (1h), p a pomo (30m), q a quick (15m).
// Empty text is zero; null when the text isn't an amount.
export const parseIterationSpec = (text: string): number | null => {
  const tokens = text
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  let minutes = 0;
  for (const token of tokens) {
    const match = /^(\d*)([rpq])$/.exec(token);
    if (!match) return null;
    const count = match[1] === "" ? 1 : Number(match[1]);
    minutes += count * SPEC_UNITS[match[2] as keyof typeof SPEC_UNITS];
  }
  return Math.min(ITERATION_MAX, minutes);
};

// The same amount as text, for the input: 150 -> "2r 1p".
export const formatIterationSpec = (minutes: number): string => {
  const marks = iterationMarks(minutes);
  const count = (kind: IterationMarkKind) =>
    marks.filter((m) => m.kind === kind).length;
  return [
    count("round") > 0 && `${count("round")}r`,
    count("pomo") > 0 && `${count("pomo")}p`,
    count("quick") > 0 && `${count("quick")}q`,
  ]
    .filter(Boolean)
    .join(" ");
};

// Logged time is exact: to the minute, no cap.
export const parseLoggedDuration = parseMinutes;
