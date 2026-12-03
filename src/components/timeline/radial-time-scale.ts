import type { BacklogTask } from "@/lib/stores/backlog-store";

export const DEAD_ZONE_PX = 22;
export const OUTER_RADIUS_PX = 150;

const DEFAULT_RECOMMENDED = 30;

export type TimeScale = {
  recommended: number;
  max: number;
  // Minutes at the outer edge of the wheel.
  top: number;
  step: number;
};

const ceilTo = (value: number, step: number) => Math.ceil(value / step) * step;

export const buildTimeScale = (
  task: Pick<BacklogTask, "recommendedMinutes" | "maxMinutes">
): TimeScale => {
  const recommended = task.recommendedMinutes ?? DEFAULT_RECOMMENDED;
  const max = Math.max(task.maxMinutes ?? recommended * 2, recommended);
  const top = ceilTo(max * 1.5, 15);
  return { recommended, max, top, step: top > 90 ? 15 : 5 };
};

export const radiusFor = (minutes: number, scale: TimeScale): number =>
  DEAD_ZONE_PX +
  Math.min(1, minutes / scale.top) * (OUTER_RADIUS_PX - DEAD_ZONE_PX);

// Distance from the press point → minutes, or null inside the dead zone (cancel).
// Snaps to the recommended and max rings when the pointer is close to them.
export const minutesAtDistance = (
  distance: number,
  scale: TimeScale
): number | null => {
  if (distance < DEAD_ZONE_PX) return null;
  const t = Math.min(
    1,
    (distance - DEAD_ZONE_PX) / (OUTER_RADIUS_PX - DEAD_ZONE_PX)
  );
  const snapped = Math.max(
    scale.step,
    Math.round((t * scale.top) / scale.step) * scale.step
  );
  for (const anchor of [scale.recommended, scale.max]) {
    if (Math.abs(snapped - anchor) <= scale.step / 2) return anchor;
  }
  return snapped;
};
