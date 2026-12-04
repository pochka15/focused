export const ITERATION_MAX = 240;
export const ITERATION_STEP = 15;
export const ITERATION_ADD = 30;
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

// "1.5h" for an hour or more, "45m" below. Matches what parseDuration accepts.
export const formatIterationLabel = (minutes: number): string =>
  minutes < 60 ? `${minutes}m` : `${Number((minutes / 60).toFixed(2))}h`;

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

// Iteration sizes: rounded to the step and capped at the max.
export const parseDuration = (text: string): number | null => {
  const minutes = parseMinutes(text);
  if (minutes === null) return null;
  const snapped = Math.round(minutes / ITERATION_STEP) * ITERATION_STEP;
  return Math.min(ITERATION_MAX, snapped);
};

// Logged time is exact: to the minute, no cap.
export const parseLoggedDuration = parseMinutes;
