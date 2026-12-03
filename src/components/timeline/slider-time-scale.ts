import type { BacklogTask } from "@/lib/stores/backlog-store";

export const SLIDER_STEP = 15;
// Mouse travel per step; the handle moves 1:1 with the pointer.
export const PX_PER_STEP = 24;
// Moving this far up or down cancels the gesture.
export const CANCEL_DISTANCE_PX = 90;

const DEFAULT_RECOMMENDED = 30;

export type SliderScale = {
  recommended: number;
  max: number;
  // Minutes at the right end of the bar.
  top: number;
  // Total already logged; where the handle starts.
  start: number;
};

const ceilTo = (value: number, step: number) => Math.ceil(value / step) * step;

export const buildSliderScale = (
  task: Pick<BacklogTask, "recommendedMinutes" | "maxMinutes" | "spentMinutes">
): SliderScale => {
  const recommended = task.recommendedMinutes ?? DEFAULT_RECOMMENDED;
  const max = Math.max(task.maxMinutes ?? recommended * 2, recommended);
  const start = task.spentMinutes;
  const top = Math.max(
    ceilTo(max * 1.25, SLIDER_STEP),
    ceilTo(start + 60, SLIDER_STEP)
  );
  return { recommended, max, top, start };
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
