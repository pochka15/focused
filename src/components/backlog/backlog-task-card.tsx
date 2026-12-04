import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatMinutes } from "@/lib/day/day-utils";
import { SNOOZE_PRESETS } from "@/lib/backlog/snooze-presets";
import { isTaskSnoozed } from "@/lib/backlog/backlog-task-utils";
import { expandTags, taskFacts } from "@/lib/backlog/task-tags";
import type { Suggestion } from "@/lib/planning/planning-types";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { cn, tw } from "@/lib/utils";
import {
  AlarmClock,
  ListChecks,
  ListPlus,
  Moon,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";

const cardStyles = tw`
  flex items-center justify-between gap-4 rounded-xl bg-card px-6 py-4
  shadow-soft transition-[background-color,box-shadow]
`;

const linkRegex = /\b(?:https?:\/\/|www\.)[^\s]+/gi;
const truncateLinks = (description: string): string =>
  description.replace(linkRegex, (link) =>
    link.length > 80 ? `${link.slice(0, 80)}...` : link
  );

type Props = {
  task: BacklogTask;
  isSelected: boolean;
  // Queued tasks show up in the timeline's focus list.
  isQueued?: boolean;
  // A delayed task whose time has come: time to start it.
  isReady?: boolean;
  cardRef: (el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onEdit: () => void;
  onPostpone?: () => void;
  onToggleQueue?: () => void;
  onSnooze?: (minutes: number) => void;
  onClearSnooze?: () => void;
  onDelete?: () => void;
  // What the agent suggests for this task, if anything still applies.
  suggestion?: Suggestion;
  onAcceptSuggestion?: () => void;
  onDismissSuggestion?: () => void;
};

const stop =
  (fn: () => void) =>
  (e: React.MouseEvent): void => {
    e.stopPropagation();
    fn();
  };

export function BacklogTaskCard({
  task,
  isSelected,
  isQueued = false,
  isReady: ready = false,
  cardRef,
  onSelect,
  onEdit,
  onPostpone,
  onToggleQueue,
  onSnooze,
  onClearSnooze,
  onDelete,
  suggestion,
  onAcceptSuggestion,
  onDismissSuggestion,
}: Props) {
  const snoozed = isTaskSnoozed(task);
  const facts = taskFacts(task);

  return (
    <div
      ref={cardRef}
      className={cn(
        cardStyles,
        isQueued && "ring-1 ring-primary/25",
        isSelected && "shadow-soft-lg ring-2 ring-primary/60"
      )}
      onClick={onSelect}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-medium">{task.name}</p>
          {isQueued && (
            <Badge>
              <ListChecks data-icon="inline-start" />
              queued
            </Badge>
          )}
        </div>
        {(task.tags.trim() !== "" || ready) && (
          <p className="flex flex-wrap items-baseline gap-x-3 font-mono text-xs text-muted-foreground">
            {task.tags.trim() !== "" && <span>{expandTags(task.tags)}</span>}
            {facts.remainingMinutes !== null && (
              <span>{formatMinutes(facts.remainingMinutes)} left</span>
            )}
            {ready && (
              <span className="text-warning">
                ready since{" "}
                {new Date(task.snoozeUntil!).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </p>
        )}
        {task.description && (
          <p className="text-sm wrap-break-word text-muted-foreground">
            {truncateLinks(task.description)}
          </p>
        )}
        {suggestion && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-accent/60 py-1.5 pr-1.5 pl-4 text-sm text-accent-foreground">
            <span>AI: {suggestion.why}</span>
            <Button
              size="xs"
              variant="outline"
              onClick={stop(() => onAcceptSuggestion?.())}
            >
              {suggestion.kind === "postpone"
                ? "Postpone"
                : `Add ${suggestion.value}`}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={stop(() => onDismissSuggestion?.())}
            >
              Dismiss
            </Button>
          </div>
        )}
        {snoozed && (
          <div className="flex flex-wrap gap-3">
            <Badge variant="secondary">
              <Moon data-icon="inline-start" />
              until{" "}
              {new Date(task.snoozeUntil!).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Badge>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onToggleQueue && (
          <Button
            variant="ghost"
            className={cn(
              isQueued &&
                "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground"
            )}
            size="icon-sm"
            title={isQueued ? "Remove from queue" : "Add to queue"}
            onClick={stop(onToggleQueue)}
          >
            {isQueued ? <ListChecks /> : <ListPlus />}
          </Button>
        )}
        {onSnooze && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Snooze presets"
                  onClick={(e) => e.stopPropagation()}
                />
              }
            >
              <AlarmClock />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenuGroup>
                {SNOOZE_PRESETS.map((preset) => (
                  <DropdownMenuItem
                    key={preset.key}
                    onClick={() => onSnooze(preset.minutes)}
                  >
                    {preset.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              {snoozed && onClearSnooze && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => onClearSnooze()}
                    >
                      Clear snooze
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {onPostpone && (
          <Button
            variant="ghost"
            size="icon-sm"
            title="Postpone"
            onClick={stop(onPostpone)}
          >
            <RotateCcw />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={stop(onEdit)}>
          <Pencil />
        </Button>
        {onDelete && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={stop(onDelete)}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    </div>
  );
}
