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
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/60 select-none"
    >
      <div
        className={cn(
          "flex flex-col items-center gap-6 bg-card px-10 pt-6 pb-10 shadow-lg ring-1 ring-foreground/10 transition-opacity",
          value === null && "opacity-60"
        )}
      >
        <div className="max-w-sm truncate text-sm font-medium">{task.name}</div>

        <div
          className={cn(
            "font-mono text-lg",
            value === null && "text-muted-foreground",
            overMax && "text-red-500"
          )}
        >
          {value === null
            ? "cancel"
            : `${formatMinutes(scale.start)} → ${formatMinutes(shown)} (${delta === 0 ? "±0" : signed(delta)})`}
        </div>

        <div className="relative mt-4 h-3" style={{ width }}>
          <div className="absolute inset-0 border border-foreground/40" />
          <div
            className={cn(
              "absolute inset-y-0 left-0",
              overMax ? "bg-red-500/70" : "bg-foreground/70"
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
              className="bg-emerald-500 text-emerald-500"
            />
          )}
          <Marker
            at={scale.max}
            label={`total ${formatMinutes(scale.max)}`}
            className="bg-orange-500 text-orange-500"
          />
          <span
            className="absolute -top-1.5 -bottom-1.5 w-0.5 -translate-x-1/2 bg-foreground"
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
