import { Input } from "@/components/ui/input";
import { formatMinutes } from "@/lib/day/day-utils";
import { parseTags, type ParsedTags } from "@/lib/backlog/task-tags";
import { cn } from "@/lib/utils";
import type { Ref } from "react";

// Read top-down: the question first, then the words that answer it.
const TAG_HELP: [string, string][] = [
  ["must?", "must (mu) should (sh) maybe (mb)"],
  ["reward?", "v1 v2 v3"],
  ["how long?", "15m 2h 1.5h"],
  ["in rounds?", "ch-1 chunk-1h"],
  ["start later?", "in-2h at-16:00"],
];

export function TagHelp({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid h-fit grid-cols-[auto_auto_1fr] gap-x-2 font-mono text-xs leading-relaxed text-muted-foreground",
        className
      )}
    >
      {TAG_HELP.map(([question, words]) => (
        <div key={question} className="contents">
          <span>{question}</span>
          <span>-&gt;</span>
          <span className="text-foreground/80">{words}</span>
        </div>
      ))}
    </div>
  );
}

const summarize = (tags: ParsedTags): string[] => {
  const parts: string[] = [tags.priority];
  if (tags.reward > 1) parts.push(`reward v${tags.reward}`);
  if (tags.totalMinutes) parts.push(formatMinutes(tags.totalMinutes));
  if (tags.chunkMinutes)
    parts.push(`rounds of ${formatMinutes(tags.chunkMinutes)}`);
  if (tags.waitMinutes)
    parts.push(`starts in ${formatMinutes(tags.waitMinutes)}`);
  if (tags.waitAt) parts.push(`starts at ${tags.waitAt}`);
  return parts;
};

// Live chips showing how a tag line was understood. A word that matched
// nothing is shown in red instead of being dropped.
export function TagChips({ value }: { value: string }) {
  const tags = parseTags(value);
  return (
    <div className="flex min-h-6 flex-wrap gap-1.5 font-mono text-xs">
      {value.trim() !== "" &&
        summarize(tags).map((part) => (
          <span
            key={part}
            className="rounded-full bg-accent px-2.5 py-0.5 text-accent-foreground"
          >
            {part}
          </span>
        ))}
      {tags.unknown.map((word) => (
        <span
          key={word}
          className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-destructive"
        >
          ? {word}
        </span>
      ))}
    </div>
  );
}

type Props = {
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
};

// The tag line with live chips showing how it was understood. A word that
// matched nothing is shown in red instead of being dropped.
export function TaskTagsField({ value, onChange, inputRef }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <Input
        ref={inputRef}
        aria-label="Tags"
        placeholder="tags: must 4h ch-1"
        className="h-9 font-mono text-sm md:text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <TagChips value={value} />
    </div>
  );
}

// Help that slides up from the bottom while a card is being edited.
export function TagHelpDrawer() {
  return (
    <div
      role="complementary"
      aria-label="Tag help"
      className="fixed right-4 bottom-4 left-4 z-30 animate-in rounded-2xl bg-card px-8 py-6 shadow-soft-lg duration-150 slide-in-from-bottom sm:right-10 sm:left-30"
    >
      <div className="flex flex-wrap gap-x-10 gap-y-3">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Words
          </span>
          <TagHelp className="gap-y-0.5 text-sm" />
        </div>
        <div className="flex max-w-md min-w-64 flex-1 flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
          <span className="text-xs font-medium tracking-wide uppercase">
            Rules
          </span>
          <p>Words are separated by spaces; later words win.</p>
          <p>
            in-2h and at-16:00 mean start later: the task waits, then shows up
            in Check.
          </p>
          <p>No tags means the task sits in Inbox.</p>
          <p>Enter saves, Esc cancels. In a note field, Cmd+Enter saves.</p>
        </div>
      </div>
    </div>
  );
}
