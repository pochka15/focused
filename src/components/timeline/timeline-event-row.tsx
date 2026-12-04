import { Button } from "@/components/ui/button";
import type { TimelineEvent } from "@/lib/timeline/timeline-models";
import { cn, tw } from "@/lib/utils";
import { Pencil, Trash2 } from "lucide-react";
import { formatDuration, isEventBehind } from "./timeline-utils";

const rowStyles = tw`
  flex items-center justify-between gap-4 rounded-xl bg-card px-6 py-4
  shadow-soft
`;

type Props = {
  event: TimelineEvent;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (event: TimelineEvent) => void;
};

export const TimelineEventRow = ({ event, onEdit, onDelete }: Props) => {
  return (
    <div className={cn(rowStyles, isEventBehind(event) && "opacity-35")}>
      <div className="flex items-center gap-5">
        <span className="w-16 rounded-full bg-accent px-2.5 py-1 text-center font-mono text-sm text-accent-foreground tabular-nums">
          {event.rawTime}
        </span>
        <div>
          <p className="text-base font-medium">{event.name}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {formatDuration(event.durationMinutes)}
          </p>
        </div>
      </div>
      <div className="flex gap-1">
        <Button variant="ghost" size="icon-sm" onClick={() => onEdit(event)}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="hover:text-destructive"
          onClick={() => onDelete(event)}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
};
