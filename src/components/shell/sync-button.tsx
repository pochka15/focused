import { Button } from "@/components/ui/button";
import { useSyncStore } from "@/lib/stores/sync-store";
import { cn } from "@/lib/utils";

const TITLES = {
  idle: "Ask the AI to analyse the backlog",
  running: "AI is working…",
  done: "AI is done",
  failed: "AI did not answer",
} as const;

// "AI" button: sends the state and starts the agent. A small dot shows the
// run: pulsing while it works, green when new hints arrived, red when not.
export function SyncButton() {
  const status = useSyncStore((s) => s.status);
  const syncNow = useSyncStore((s) => s.syncNow);

  return (
    <Button
      size="xs"
      variant="outline"
      aria-label="AI"
      title={TITLES[status]}
      onClick={() => void syncNow()}
      className="font-mono"
    >
      AI
      {status !== "idle" && (
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full",
            status === "running" && "animate-pulse bg-muted-foreground",
            status === "done" && "bg-success",
            status === "failed" && "bg-destructive"
          )}
        />
      )}
    </Button>
  );
}
