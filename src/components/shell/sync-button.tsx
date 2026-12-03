import { Button } from "@/components/ui/button";
import { useHintsStore } from "@/lib/stores/hints-store";
import { useSyncStore } from "@/lib/stores/sync-store";
import { cn } from "@/lib/utils";
import { RefreshCw } from "lucide-react";

// Icon-only sync: sends the state to the planning server, then fetches the
// latest hints.
export function SyncButton() {
  const syncStatus = useSyncStore((s) => s.status);
  const hintsStatus = useHintsStore((s) => s.status);
  const syncNow = useSyncStore((s) => s.syncNow);

  const busy = syncStatus === "syncing" || hintsStatus === "loading";

  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label="Sync"
      title="Sync: send the state, then fetch the latest hints"
      disabled={busy}
      onClick={() => void syncNow(true)}
    >
      <RefreshCw className={cn(busy && "animate-spin")} />
    </Button>
  );
}
