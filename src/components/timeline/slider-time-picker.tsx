import { formatMinutes } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { cn } from "@/lib/utils";
import { createPortal } from "react-dom";
import type { DragSession } from "./use-press-drag";
import {
  barWidth,
  buildSliderScale,
  positionFor,
  SLIDER_STEP,
  valueAfterDrag,
} from "./slider-time-scale";

type Props = {
  session: DragSession;
  task: BacklogTask;
};

const signed = (delta: number) =>
  `${delta >= 0 ? "+" : "−"}${formatMinutes(Math.abs(delta))}`;

// Dialog-like overlay: a horizontal bar whose handle starts at the time
// already logged. Mouse travel left/right moves it; far up/down cancels.
export function SliderTimePicker({ session, task }: Props) {
  const scale = buildSliderScale(task);
  const dx = session.pointer.x - session.origin.x;
  const dy = session.pointer.y - session.origin.y;
  const value = valueAfterDrag(dx, dy, scale);
  const shown = value ?? scale.start;
  const delta = shown - scale.start;
  const overMax = shown > scale.max;
  const width = barWidth(scale);
  const ticks = Array.from(
    { length: scale.top / SLIDER_STEP + 1 },
    (_, i) => i * SLIDER_STEP
  );

  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-overlay select-none"
    >
      <div
        className={cn(
          "flex flex-col items-center gap-6 rounded-2xl bg-card px-12 pt-8 pb-12 shadow-soft-lg transition-opacity",
          value === null && "opacity-60"
        )}
      >
        <div className="max-w-sm truncate text-base font-semibold">
          {task.name}
        </div>

        <div
          className={cn(
            "font-mono text-lg",
            value === null && "text-muted-foreground",
            overMax && "text-destructive"
          )}
        >
          {value === null
            ? "cancel"
            : `${formatMinutes(scale.start)} → ${formatMinutes(shown)} (${delta === 0 ? "±0" : signed(delta)})`}
        </div>

        <div className="relative mt-4 h-3" style={{ width }}>
          <div className="absolute inset-0 rounded-full bg-muted" />
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              overMax ? "bg-destructive/70" : "bg-primary/80"
            )}
            style={{ width: positionFor(shown) }}
          />
          {ticks.map((m) => (
            <span
              key={m}
              className="absolute top-full h-1 w-px bg-foreground/30"
              style={{ left: positionFor(m) }}
            />
          ))}
          {scale.target !== null && scale.target < scale.max && (
            <Marker
              at={scale.target}
              label={`round ${formatMinutes(scale.target)}`}
              className="bg-success text-success"
            />
          )}
          <Marker
            at={scale.max}
            label={`total ${formatMinutes(scale.max)}`}
            className="bg-warning text-warning"
          />
          <span
            className="absolute -top-1.5 -bottom-1.5 w-1 -translate-x-1/2 rounded-full bg-foreground"
            style={{ left: positionFor(shown) }}
          />
          {scale.start > 0 && (
            <span
              className="absolute top-full mt-2 -translate-x-1/2 font-mono text-[10px] whitespace-nowrap text-muted-foreground"
              style={{ left: positionFor(scale.start) }}
            >
              ▲ was {formatMinutes(scale.start)}
            </span>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function Marker({
  at,
  label,
  className,
}: {
  at: number;
  label: string;
  className: string;
}) {
  return (
    <>
      <span
        className={cn(
          "absolute -top-2 -bottom-2 w-px -translate-x-1/2",
          className
        )}
        style={{ left: positionFor(at) }}
      />
      <span
        className={cn(
          "absolute -top-6 -translate-x-1/2 bg-transparent font-mono text-[10px] whitespace-nowrap",
          className.split(" ").find((c) => c.startsWith("text-"))
        )}
        style={{ left: positionFor(at) }}
      >
        {label}
      </span>
    </>
  );
}
