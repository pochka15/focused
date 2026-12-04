import { postState } from "@/lib/planning/post-state";
import { useHintsStore } from "@/lib/stores/hints-store";
import { create } from "zustand";

// "running": the agent was asked and we are waiting for new hints.
// "done" / "failed": shown for a moment, then back to "idle".
type SyncStatus = "idle" | "running" | "done" | "failed";

const POLL_INTERVAL_MS = 1_000;
const POLL_ATTEMPTS = 30;
const RESULT_VISIBLE_MS = 3_000;

const isLocalHost = () =>
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

type SyncState = {
  status: SyncStatus;
  clientOnlyOpen: boolean;
  setClientOnlyOpen: (open: boolean) => void;
  // Sends the state; the server stores it and starts the agent. Then polls
  // the hints once a second, up to 30 times, until new ones show up.
  syncNow: () => Promise<void>;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useSyncStore = create<SyncState>()((set, get) => ({
  status: "idle",
  clientOnlyOpen: false,
  setClientOnlyOpen: (clientOnlyOpen) => set({ clientOnlyOpen }),

  syncNow: async () => {
    if (!isLocalHost()) {
      set({ clientOnlyOpen: true });
      return;
    }
    if (get().status === "running") return;
    set({ status: "running" });

    const hints = useHintsStore.getState();
    // The agent counts as done when the hints carry a newer generatedAt.
    await hints.fetchHints(true);
    const before = useHintsStore.getState().hints?.generatedAt ?? null;

    let outcome: "done" | "failed" = "failed";
    if ((await postState()) !== "failed") {
      for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
        await sleep(POLL_INTERVAL_MS);
        await hints.fetchHints(true);
        const now = useHintsStore.getState().hints?.generatedAt ?? null;
        if (now !== null && now !== before) {
          outcome = "done";
          break;
        }
      }
    }

    set({ status: outcome });
    await sleep(RESULT_VISIBLE_MS);
    if (get().status === outcome) set({ status: "idle" });
  },
}));
