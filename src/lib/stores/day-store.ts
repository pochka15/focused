import {
  DEFAULT_END_TIME,
  DEFAULT_START_TIME,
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
  // "HH:mm" at which work starts; battery's 100% point.
  startTime: string;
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
  setStartTime: (time: string) => void;
  setEndTime: (time: string) => void;
  setIterationMinutes: (minutes: number) => void;
  // +1 fills the next box, -1 empties the last filled one.
  stepProgress: (direction: 1 | -1) => void;
  logTime: (minutes: number) => void;
  // Overwrites today's total, for fixing it by hand.
  setSpentToday: (minutes: number) => void;
  unlogTime: (minutes: number) => void;
  // Logs the finished part of the iteration as spent time and starts over.
  // Returns the minutes logged (0 when nothing was done).
  finishIteration: () => number;
  // `logged` may have been edited down; `progress` is what was filled.
  undoFinishIteration: (logged: number, progress: number) => void;
}

export const useDayStore = create<DayState>()(
  persist(
    immer((set, get) => ({
      dayKey: todayKey(),
      startTime: DEFAULT_START_TIME,
      endTime: DEFAULT_END_TIME,
      iterationMinutes: 30,
      progressMinutes: 0,
      spentMinutes: 0,

      ensureToday: () =>
        set((state) => {
          const key = todayKey();
          if (state.dayKey === key) return;
          state.dayKey = key;
          state.spentMinutes = 0;
          state.progressMinutes = 0;
          state.startTime = DEFAULT_START_TIME;
          state.endTime = DEFAULT_END_TIME;
        }),

      startNewDay: () =>
        set((state) => {
          state.dayKey = todayKey();
          state.spentMinutes = 0;
          state.progressMinutes = 0;
          state.startTime = DEFAULT_START_TIME;
          state.endTime = DEFAULT_END_TIME;
        }),

      setStartTime: (time) =>
        set((state) => {
          state.startTime = time;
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

      setSpentToday: (minutes) =>
        set((state) => {
          state.spentMinutes = Math.max(0, minutes);
        }),

      finishIteration: () => {
        const done = get().progressMinutes;
        if (done <= 0) return 0;
        set((state) => {
          state.spentMinutes += done;
          state.progressMinutes = 0;
        });
        return done;
      },

      undoFinishIteration: (logged, progress) =>
        set((state) => {
          state.spentMinutes = Math.max(0, state.spentMinutes - logged);
          state.progressMinutes = Math.min(state.iterationMinutes, progress);
        }),

      unlogTime: (minutes) =>
        set((state) => {
          state.spentMinutes = Math.max(0, state.spentMinutes - minutes);
        }),
    })),
    {
      name: "day-storage",
      version: 2,
      migrate: (persisted) => {
        // v2: the battery starts at a set time instead of the first open.
        const state = persisted as Partial<DayState> & { startedAt?: number };
        delete state.startedAt;
        state.startTime ??= DEFAULT_START_TIME;
        return state as DayState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        dayKey: state.dayKey,
        startTime: state.startTime,
        endTime: state.endTime,
        iterationMinutes: state.iterationMinutes,
        progressMinutes: state.progressMinutes,
        spentMinutes: state.spentMinutes,
      }),
    }
  )
);
