import { create } from "zustand";

type FinishReminderState = {
  visible: boolean;
  show: () => void;
  dismiss: () => void;
};

// Whether the "adjust your time" reminder is up after an iteration finished.
// Not persisted: it only matters right after finishing.
export const useFinishReminderStore = create<FinishReminderState>()((set) => ({
  visible: false,
  show: () => set({ visible: true }),
  dismiss: () => set({ visible: false }),
}));
