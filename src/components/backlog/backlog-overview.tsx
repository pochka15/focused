import { SyncButton } from "@/components/shell/sync-button";
import { BACKLOG_TABS, type BacklogTab } from "@/lib/backlog/task-tags";
import { useHintsStore } from "@/lib/stores/hints-store";
import { useSyncStore } from "@/lib/stores/sync-store";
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
  const syncStatus = useSyncStore((s) => s.status);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);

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
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground">
        <span>
          AI overview
          {hints && ` · ${ago(hints.generatedAt, now)}`}
          {stale && " · stale"}
        </span>
        <SyncButton />
        <span>
          {syncStatus === "failed"
            ? "sync failed"
            : lastSyncedAt !== null
              ? `synced ${ago(new Date(lastSyncedAt).toISOString(), now)}`
              : ""}
        </span>
      </div>

      {message && <p className="text-sm text-muted-foreground">{message}</p>}

      {hints && (
        <div className={cn("flex flex-col gap-1.5", stale && "opacity-50")}>
          {hints.overview.slice(0, 3).map((line) => (
            <div
              key={`${line.kind}-${line.text}`}
              className="flex items-baseline gap-3 text-sm"
            >
              <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                {line.kind}
              </span>
              <span>{line.text}</span>
              {line.tab && line.tab !== "check" && tabCounts[line.tab] > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenTab(line.tab!)}
                  className="font-mono text-xs text-muted-foreground hover:text-foreground"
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
