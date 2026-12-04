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
        "grid h-fit grid-cols-[auto_auto_1fr] gap-x-2 font-mono text-[10px] leading-snug text-muted-foreground",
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

type Props = {
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
};

// The tag line with live chips showing how it was understood. A word that
// matched nothing is shown in red instead of being dropped.
export function TaskTagsField({ value, onChange, inputRef }: Props) {
  const tags = parseTags(value);
  return (
    <div className="flex flex-col gap-1">
      <Input
        ref={inputRef}
        aria-label="Tags"
        placeholder="tags: must 4h ch-1"
        className="h-7 font-mono text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="flex min-h-5 flex-wrap gap-1 font-mono text-[11px]">
        {value.trim() !== "" &&
          summarize(tags).map((part) => (
            <span key={part} className="bg-muted px-1 py-px">
              {part}
            </span>
          ))}
        {tags.unknown.map((word) => (
          <span key={word} className="bg-red-500/15 px-1 py-px text-red-500">
            ? {word}
          </span>
        ))}
      </div>
    </div>
  );
}

// Help that slides up from the bottom while a card is being edited.
export function TagHelpDrawer() {
  return (
    <div
      role="complementary"
      aria-label="Tag help"
      className="fixed inset-x-0 bottom-0 z-30 animate-in border-t border-foreground/10 bg-card px-4 py-3 shadow-lg duration-150 slide-in-from-bottom sm:pl-16"
    >
      <div className="flex flex-wrap gap-x-10 gap-y-3">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            Words
          </span>
          <TagHelp className="gap-y-0.5 text-sm" />
        </div>
        <div className="flex max-w-md min-w-64 flex-1 flex-col gap-1 text-sm leading-snug text-muted-foreground">
          <span className="font-mono text-xs tracking-widest uppercase">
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
