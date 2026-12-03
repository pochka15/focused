export const ITERATION_MAX = 240;
export const ITERATION_STEP = 15;
export const ITERATION_ADD = 30;
export const DEFAULT_END_TIME = "18:00";

export const todayKey = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

// "HH:mm" → timestamp of that time today. Invalid input falls back to the default.
export const endTimeToTimestamp = (
  endTime: string,
  now: Date = new Date()
): number => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(endTime) ?? [];
  const hours = Number(match[1] ?? 18);
  const minutes = Number(match[2] ?? 0);
  const end = new Date(now);
  end.setHours(hours, minutes, 0, 0);
  return end.getTime();
};

// Share of the working day that is still ahead, 0..1.
export const getRemainingFraction = (
  startedAt: number,
  endTime: string,
  now: number = Date.now()
): number => {
  const end = endTimeToTimestamp(endTime, new Date(now));
  const total = end - startedAt;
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

// Accepts "90", "90m", "1.5h", "1h30", "1h 30m" and "1:30". Rounded to the
// step and capped at the max; null when the text isn't a duration.
export const parseDuration = (text: string): number | null => {
  const s = text.trim().toLowerCase().replace(",", ".");
  let minutes: number | null = null;

  const clock = /^(\d+):(\d{1,2})$/.exec(s);
  const hours = /^(\d+(?:\.\d+)?)\s*h\s*(?:(\d+)\s*m?)?$/.exec(s);
  const mins = /^(\d+)\s*m?$/.exec(s);
  if (clock) minutes = Number(clock[1]) * 60 + Number(clock[2]);
  else if (hours) minutes = Number(hours[1]) * 60 + Number(hours[2] ?? 0);
  else if (mins) minutes = Number(mins[1]);

  if (minutes === null) return null;
  const snapped = Math.round(minutes / ITERATION_STEP) * ITERATION_STEP;
  return Math.min(ITERATION_MAX, snapped);
};
