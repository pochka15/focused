import { formatMinutes } from "@/lib/day/day-utils";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import {
  buildTimeScale,
  DEAD_ZONE_PX,
  minutesAtDistance,
  OUTER_RADIUS_PX,
  radiusFor,
  type TimeScale,
} from "./radial-time-scale";
import { createPortal } from "react-dom";

type RingProps = {
  cx: number;
  cy: number;
  minutes: number;
  scale: TimeScale;
  label: string;
  className: string;
  textClassName: string;
};

const Ring = ({
  cx,
  cy,
  minutes,
  scale,
  label,
  className,
  textClassName,
}: RingProps) => {
  const r = radiusFor(minutes, scale);
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" className={className} />
      <text
        x={cx}
        y={cy - r - 4}
        textAnchor="middle"
        className={textClassName}
        style={{
          paintOrder: "stroke",
          stroke: "var(--background)",
          strokeWidth: 3,
        }}
      >
        {label}
      </text>
    </g>
  );
};

type Props = {
  // Where the press started and where the pointer is now.
  origin: { x: number; y: number };
  pointer: { x: number; y: number };
  task: BacklogTask;
};

export function RadialTimePicker({ origin, pointer, task }: Props) {
  const scale = buildTimeScale(task);
  const distance = Math.hypot(pointer.x - origin.x, pointer.y - origin.y);
  const selected = minutesAtDistance(distance, scale);
  const selectedRadius = selected === null ? null : radiusFor(selected, scale);
  const overMax = selected !== null && selected > scale.max;

  const guideStep = scale.top > 90 ? 30 : 15;
  const guides: number[] = [];
  for (let m = guideStep; m <= scale.top; m += guideStep) {
    const nearAnchor = [scale.recommended, scale.max].some(
      (anchor) => Math.abs(radiusFor(anchor, scale) - radiusFor(m, scale)) < 14
    );
    if (!nearAnchor) guides.push(m);
  }

  const { x: cx, y: cy } = origin;

  return createPortal(
    <svg
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 size-full font-mono text-[10px] select-none"
    >
      <rect width="100%" height="100%" className="fill-background/60" />

      {selectedRadius !== null && (
        <circle
          cx={cx}
          cy={cy}
          r={selectedRadius}
          className={
            overMax ? "fill-red-500/15 stroke-red-500" : "fill-foreground/10"
          }
          strokeWidth={1.5}
        />
      )}

      {guides.map((m) => (
        <Ring
          key={m}
          cx={cx}
          cy={cy}
          minutes={m}
          scale={scale}
          label={formatMinutes(m)}
          className="stroke-foreground/20"
          textClassName="fill-muted-foreground"
        />
      ))}
      <Ring
        cx={cx}
        cy={cy}
        minutes={scale.recommended}
        scale={scale}
        label={`rec ${formatMinutes(scale.recommended)}`}
        className="stroke-emerald-500"
        textClassName="fill-emerald-500"
      />
      <Ring
        cx={cx}
        cy={cy}
        minutes={scale.max}
        scale={scale}
        label={`max ${formatMinutes(scale.max)}`}
        className="stroke-orange-500"
        textClassName="fill-orange-500"
      />

      <circle
        cx={cx}
        cy={cy}
        r={DEAD_ZONE_PX}
        className="fill-card stroke-foreground/40"
      />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-muted-foreground text-sm"
      >
        ×
      </text>

      <text
        x={cx}
        y={cy + OUTER_RADIUS_PX + 24}
        textAnchor="middle"
        className={overMax ? "fill-red-500 text-sm" : "fill-foreground text-sm"}
      >
        {selected === null ? "cancel" : `log ${formatMinutes(selected)}`}
      </text>
    </svg>,
    document.body
  );
}
