import {
  DEFAULT_END_TIME,
  ITERATION_ADD,
  ITERATION_MAX,
  todayKey,
} from "@/lib/day/day-utils";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

interface DayState {
  // Calendar day this state belongs to; a different day resets the counters.
  dayKey: string;
  // When the working day began (first open of the day); battery's 100% point.
  startedAt: number;
  // "HH:mm" at which work ends today; battery's 0% point.
  endTime: string;
  // Planned length of the next iteration. Visual only, never counted as spent.
  iterationMinutes: number;
  // How much of the iteration is done, in minutes; moved a box at a time.
  progressMinutes: number;
  // Minutes the user explicitly logged by finishing tasks today.
  spentMinutes: number;

  ensureToday: () => void;
  startNewDay: () => void;
  setEndTime: (time: string) => void;
  setIterationMinutes: (minutes: number) => void;
  // +1 fills the next box, -1 empties the last filled one.
  stepProgress: (direction: 1 | -1) => void;
  logTime: (minutes: number) => void;
  unlogTime: (minutes: number) => void;
}

export const useDayStore = create<DayState>()(
  persist(
    immer((set) => ({
      dayKey: todayKey(),
      startedAt: Date.now(),
      endTime: DEFAULT_END_TIME,
      iterationMinutes: 30,
      progressMinutes: 0,
      spentMinutes: 0,

      ensureToday: () =>
        set((state) => {
          const key = todayKey();
          if (state.dayKey === key) return;
          state.dayKey = key;
          state.startedAt = Date.now();
          state.spentMinutes = 0;
          state.progressMinutes = 0;
        }),

      startNewDay: () =>
        set((state) => {
          state.dayKey = todayKey();
          state.startedAt = Date.now();
          state.spentMinutes = 0;
          state.progressMinutes = 0;
        }),

      setEndTime: (time) =>
        set((state) => {
          state.endTime = time;
        }),

      // A new size starts a fresh iteration.
      setIterationMinutes: (minutes) =>
        set((state) => {
          state.iterationMinutes = Math.min(
            ITERATION_MAX,
            Math.max(0, minutes)
          );
          state.progressMinutes = 0;
        }),

      stepProgress: (direction) =>
        set((state) => {
          const { progressMinutes: done, iterationMinutes: size } = state;
          state.progressMinutes =
            direction === 1
              ? Math.min(size, done + ITERATION_ADD)
              : done % ITERATION_ADD === 0
                ? Math.max(0, done - ITERATION_ADD)
                : Math.floor(done / ITERATION_ADD) * ITERATION_ADD;
        }),

      logTime: (minutes) =>
        set((state) => {
          state.spentMinutes += minutes;
        }),

      unlogTime: (minutes) =>
        set((state) => {
          state.spentMinutes = Math.max(0, state.spentMinutes - minutes);
        }),
    })),
    {
      name: "day-storage",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        dayKey: state.dayKey,
        startedAt: state.startedAt,
        endTime: state.endTime,
        iterationMinutes: state.iterationMinutes,
        progressMinutes: state.progressMinutes,
        spentMinutes: state.spentMinutes,
      }),
    }
  )
);
