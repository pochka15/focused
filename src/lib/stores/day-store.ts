import {
  DEFAULT_END_TIME,
  DEFAULT_START_TIME,
  ITERATION_MAX,
  progressedMinutes,
  totalSteps,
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
  // Planned length of the next iteration, 0 until set. Visual only, never
  // counted as spent.
  iterationMinutes: number;
  // Progress through the iteration's marks: two steps per round, one per
  // pomo or quick.
  progressSteps: number;
  // The iteration amount input is open (not persisted).
  editingIteration: boolean;
  // Minutes the user explicitly logged by finishing tasks today.
  spentMinutes: number;
  // A short reminder of what comes next; kept across days.
  nextHint: string;

  ensureToday: () => void;
  startNewDay: () => void;
  setStartTime: (time: string) => void;
  setEndTime: (time: string) => void;
  setIterationMinutes: (minutes: number) => void;
  setEditingIteration: (editing: boolean) => void;
  // +1 advances the next mark, -1 steps back.
  stepProgress: (direction: 1 | -1) => void;
  logTime: (minutes: number) => void;
  // Overwrites today's total, for fixing it by hand.
  setSpentToday: (minutes: number) => void;
  setNextHint: (text: string) => void;
  unlogTime: (minutes: number) => void;
  // Logs the finished part of the iteration as spent time and resets the
  // amount to zero, so the next one has to be set again. Returns the minutes
  // logged (0 when nothing was done).
  finishIteration: () => number;
  // `logged` may have been edited down; `steps` and `minutes` are what the
  // iteration was before finishing.
  undoFinishIteration: (logged: number, steps: number, minutes: number) => void;
}

export const useDayStore = create<DayState>()(
  persist(
    immer((set, get) => ({
      dayKey: todayKey(),
      startTime: DEFAULT_START_TIME,
      endTime: DEFAULT_END_TIME,
      iterationMinutes: 0,
      progressSteps: 0,
      editingIteration: false,
      spentMinutes: 0,
      nextHint: "",

      setEditingIteration: (editing) =>
        set((state) => {
          state.editingIteration = editing;
        }),

      setNextHint: (text) =>
        set((state) => {
          state.nextHint = text;
        }),

      ensureToday: () =>
        set((state) => {
          const key = todayKey();
          if (state.dayKey === key) return;
          state.dayKey = key;
          state.spentMinutes = 0;
          state.progressSteps = 0;
          state.startTime = DEFAULT_START_TIME;
          state.endTime = DEFAULT_END_TIME;
        }),

      startNewDay: () =>
        set((state) => {
          state.dayKey = todayKey();
          state.spentMinutes = 0;
          state.progressSteps = 0;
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
          state.progressSteps = 0;
        }),

      stepProgress: (direction) =>
        set((state) => {
          const max = totalSteps(state.iterationMinutes);
          state.progressSteps = Math.min(
            max,
            Math.max(0, state.progressSteps + direction)
          );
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
        const { iterationMinutes, progressSteps } = get();
        const done = progressedMinutes(iterationMinutes, progressSteps);
        if (done <= 0) return 0;
        set((state) => {
          state.spentMinutes += done;
          state.progressSteps = 0;
          state.iterationMinutes = 0;
        });
        return done;
      },

      undoFinishIteration: (logged, steps, minutes) =>
        set((state) => {
          state.spentMinutes = Math.max(0, state.spentMinutes - logged);
          state.iterationMinutes = minutes;
          state.progressSteps = Math.min(steps, totalSteps(minutes));
        }),

      unlogTime: (minutes) =>
        set((state) => {
          state.spentMinutes = Math.max(0, state.spentMinutes - minutes);
        }),
    })),
    {
      name: "day-storage",
      version: 3,
      migrate: (persisted) => {
        // v2: the battery starts at a set time instead of the first open.
        const state = persisted as Partial<DayState> & {
          startedAt?: number;
          progressMinutes?: number;
        };
        delete state.startedAt;
        // v3: progress counts marks, not minutes.
        delete state.progressMinutes;
        state.progressSteps = 0;
        state.startTime ??= DEFAULT_START_TIME;
        state.nextHint ??= "";
        return state as DayState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        dayKey: state.dayKey,
        startTime: state.startTime,
        endTime: state.endTime,
        iterationMinutes: state.iterationMinutes,
        progressSteps: state.progressSteps,
        spentMinutes: state.spentMinutes,
        nextHint: state.nextHint,
      }),
    }
  )
);
