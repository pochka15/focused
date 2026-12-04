import { taskFacts } from "@/lib/backlog/task-tags";
import type { BacklogTask } from "@/lib/stores/backlog-store";

export const SLIDER_STEP = 15;
// Mouse travel per step; the handle moves 1:1 with the pointer.
export const PX_PER_STEP = 24;
// Moving this far up or down cancels the gesture.
export const CANCEL_DISTANCE_PX = 90;

export type SliderScale = {
  // End of the next round (green), or null when the task is not sliced.
  target: number | null;
  // The task's total (orange); going past it turns the label red.
  max: number;
  // Minutes at the right end of the bar.
  top: number;
  // Total already logged; where the handle starts.
  start: number;
};

const ceilTo = (value: number, step: number) => Math.ceil(value / step) * step;
const UNSIZED_ROOM_MINUTES = 60;

export const buildSliderScale = (
  task: Pick<BacklogTask, "tags" | "spentMinutes">
): SliderScale => {
  const { totalMinutes, chunkMinutes } = taskFacts(task);
  const start = task.spentMinutes;
  const max = totalMinutes ?? Math.max(UNSIZED_ROOM_MINUTES, start + 30);
  const target = chunkMinutes ? Math.min(max, start + chunkMinutes) : null;
  const top = Math.max(
    ceilTo(max * 1.25, SLIDER_STEP),
    ceilTo(start + 60, SLIDER_STEP)
  );
  return { target, max, top, start };
};

export const barWidth = (scale: SliderScale): number =>
  (scale.top / SLIDER_STEP) * PX_PER_STEP;

export const positionFor = (minutes: number): number =>
  (minutes / SLIDER_STEP) * PX_PER_STEP;

// Pointer travel since the press → new total, or null when it is off the bar.
export const valueAfterDrag = (
  dx: number,
  dy: number,
  scale: SliderScale
): number | null => {
  if (Math.abs(dy) > CANCEL_DISTANCE_PX) return null;
  const value = scale.start + Math.round(dx / PX_PER_STEP) * SLIDER_STEP;
  return Math.min(scale.top, Math.max(0, value));
};

// Tasks longer than this take more than one sitting and get a stripe.
const LONG_TASK_MINUTES = 45;

export const showsProgressMini = (
  task: Pick<BacklogTask, "tags" | "spentMinutes">
) => {
  const { chunkMinutes, totalMinutes } = taskFacts(task);
  return (
    chunkMinutes !== null ||
    (totalMinutes !== null && totalMinutes > LONG_TASK_MINUTES)
  );
};
