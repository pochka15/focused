import { postState } from "@/lib/planning/post-state";
import { useHintsStore } from "@/lib/stores/hints-store";
import { create } from "zustand";

type SyncStatus = "idle" | "syncing" | "ok" | "failed";

type SyncState = {
  status: SyncStatus;
  // When the server last stored our state.
  lastSyncedAt: number | null;
  // Sends the state, then fetches the latest hints. `analyze` (the Sync
  // button) asks the server to run the agent now; automatic syncs leave the
  // debounce and minimum gap to the server.
  syncNow: (analyze?: boolean) => Promise<void>;
};

export const useSyncStore = create<SyncState>()((set) => ({
  status: "idle",
  lastSyncedAt: null,

  syncNow: async (analyze = false) => {
    set({ status: "syncing" });
    // Send our state, then pick up whatever the agent last wrote. The agent
    // answers on its own schedule, so these hints may predate this state.
    const ok = await postState(analyze);
    await useHintsStore.getState().fetchHints();
    set(ok ? { status: "ok", lastSyncedAt: Date.now() } : { status: "failed" });
  },
}));
