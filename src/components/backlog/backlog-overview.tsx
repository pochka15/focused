import { SyncButton } from "@/components/shell/sync-button";
import { BACKLOG_TABS, type BacklogTab } from "@/lib/backlog/task-tags";
import { useHintsStore } from "@/lib/stores/hints-store";
import { cn } from "@/lib/utils";

const STALE_AFTER_MS = 2 * 60 * 60_000;

const ago = (iso: string, now: number): string => {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.round(minutes / 60)}h ago`;
};

type Props = {
  now: number;
  // How many tasks each tab holds; an arrow to an empty tab is pointless.
  tabCounts: Record<BacklogTab, number>;
  onOpenTab: (tab: BacklogTab) => void;
};

// A few one-line signals from the agent. Never lists tasks; a line about a
// group ends with an arrow to the tab that holds them.
export function BacklogOverview({ now, tabCounts, onOpenTab }: Props) {
  const hints = useHintsStore((s) => s.hints);
  const status = useHintsStore((s) => s.status);

  const stale = hints
    ? now - Date.parse(hints.generatedAt) > STALE_AFTER_MS
    : false;

  const message =
    status === "offline"
      ? "AI offline: start the planning server."
      : status === "empty" || (status === "ok" && !hints)
        ? "No hints yet."
        : hints && hints.overview.length === 0
          ? "Nothing to flag."
          : null;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-card px-6 py-5 shadow-soft">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium tracking-wide uppercase">
          AI overview
          {hints && ` · ${ago(hints.generatedAt, now)}`}
          {stale && " · stale"}
        </span>
        <SyncButton />
      </div>

      {message && <p className="text-base text-muted-foreground">{message}</p>}

      {hints && (
        <div className={cn("flex flex-col gap-2.5", stale && "opacity-50")}>
          {hints.overview.slice(0, 3).map((line) => (
            <div
              key={`${line.kind}-${line.text}`}
              className="flex items-baseline gap-3 text-base"
            >
              <span className="w-20 shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-center font-mono text-xs text-muted-foreground">
                {line.kind}
              </span>
              <span>{line.text}</span>
              {line.tab && line.tab !== "check" && tabCounts[line.tab] > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenTab(line.tab!)}
                  className="shrink-0 rounded-full px-2 text-sm text-primary hover:bg-accent"
                >
                  → {BACKLOG_TABS.find((t) => t.id === line.tab)?.label}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
