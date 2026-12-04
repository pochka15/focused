import { PLANNING_SERVER_URL } from "@/lib/planning/planning-server";
import { PLANNING_VERSION, type Hints } from "@/lib/planning/planning-types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type HintsStatus = "idle" | "loading" | "ok" | "empty" | "offline";

const MAX_DISMISSED = 200;

type HintsState = {
  hints: Hints | null;
  status: HintsStatus;
  // taskId:taskHash:kind of suggestions the user waved away.
  dismissed: string[];
  // `quiet` skips the "loading" status, for polling.
  fetchHints: (quiet?: boolean) => Promise<void>;
  dismiss: (key: string) => void;
};

export const useHintsStore = create<HintsState>()(
  persist(
    (set) => ({
      hints: null,
      status: "idle",
      dismissed: [],

      fetchHints: async (quiet = false) => {
        if (!quiet) set({ status: "loading" });
        try {
          const response = await fetch(`${PLANNING_SERVER_URL}/hints`);
          if (response.status === 404) {
            set({ hints: null, status: "empty" });
            return;
          }
          if (!response.ok) throw new Error(String(response.status));
          const hints = (await response.json()) as Hints;
          if (hints.version !== PLANNING_VERSION) {
            set({ hints: null, status: "empty" });
            return;
          }
          set({ hints, status: "ok" });
        } catch {
          set({ status: "offline" });
        }
      },

      dismiss: (key) =>
        set((state) => ({
          dismissed: [...state.dismissed, key].slice(-MAX_DISMISSED),
        })),
    }),
    {
      name: "hints-storage",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ dismissed: state.dismissed }),
    }
  )
);
