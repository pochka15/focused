import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { waitWordAt, withWaitWord } from "@/lib/backlog/task-tags";

export type BacklogTask = {
  id: number;
  name: string;
  description: string;
  snoozeUntil: string | null;
  isDone: boolean;
  isPostponed: boolean;
  // Short free-text comment rendered next to the task on the timeline.
  note: string;
  // Raw tag line, e.g. "feature 4h ch-1". Everything else is derived from it.
  tags: string;
  // Hints for the AI only; never shown on the timeline.
  tackle: string;
  // Total minutes logged on this task across iterations.
  spentMinutes: number;
};

type BacklogState = {
  nextId: number;
  consumeNextId: () => number;
  tasks: BacklogTask[];
  // Ordered task ids planned to be picked next (first = top).
  queue: number[];
  addTask: (task: BacklogTask) => void;
  updateTask: (task: BacklogTask) => void;
  removeTask: (id: number) => void;
  enqueue: (id: number) => void;
  dequeue: (id: number) => void;
  toggleQueue: (id: number) => void;
  setSpent: (id: number, minutes: number) => void;
};

export const useBacklogStore = create<BacklogState>()(
  persist(
    immer((set, get) => ({
      nextId: 1,
      consumeNextId: () => {
        const id = get().nextId;
        set((state) => {
          state.nextId += 1;
        });
        return id;
      },
      tasks: [],
      queue: [],
      addTask: (task) =>
        set((state) => {
          state.tasks.push(task);
        }),
      updateTask: (task) =>
        set((state) => {
          const idx = state.tasks.findIndex((t) => t.id === task.id);
          if (idx !== -1) state.tasks[idx] = task;
          if (task.isDone || task.isPostponed) {
            state.queue = state.queue.filter((id) => id !== task.id);
          }
        }),
      removeTask: (id) =>
        set((state) => {
          state.tasks = state.tasks.filter((t) => t.id !== id);
          state.queue = state.queue.filter((qid) => qid !== id);
        }),
      enqueue: (id) =>
        set((state) => {
          if (!state.queue.includes(id)) state.queue.push(id);
        }),
      dequeue: (id) =>
        set((state) => {
          state.queue = state.queue.filter((qid) => qid !== id);
        }),
      toggleQueue: (id) =>
        set((state) => {
          state.queue = state.queue.includes(id)
            ? state.queue.filter((qid) => qid !== id)
            : [...state.queue, id];
        }),
      setSpent: (id, minutes) =>
        set((state) => {
          const task = state.tasks.find((t) => t.id === id);
          if (task) task.spentMinutes = Math.max(0, minutes);
        }),
    })),
    {
      name: "backlog-storage",
      version: 7,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        nextId: state.nextId,
        tasks: state.tasks,
        queue: state.queue,
      }),
      migrate: (persisted, version) => {
        const state = persisted as Partial<BacklogState>;
        if (version < 2) {
          // v2: time estimates and timeline note added.
          state.tasks = (state.tasks ?? []).map((task) => ({
            ...task,
            note: task.note ?? "",
          }));
        }
        if (version < 3) {
          // v3: per-task spent time added.
          state.tasks = (state.tasks ?? []).map((task) => ({
            ...task,
            spentMinutes: task.spentMinutes ?? 0,
          }));
        }
        if (version < 1) {
          // v1: "next" flag replaced by the queue.
          const legacy = (state.tasks ?? []) as (BacklogTask & {
            isNext?: boolean;
          })[];
          state.queue = legacy
            .filter((t) => t.isNext && !t.isDone && !t.isPostponed)
            .map((t) => t.id);
          state.tasks = legacy.map((task) => {
            const copy = { ...task };
            delete copy.isNext;
            return copy;
          });
        }
        if (version < 4) {
          // v4: tag line and tackle replace the minute estimates; tasks start
          // clean and land in the inbox.
          state.tasks = (state.tasks ?? []).map((task) => {
            const legacy = task as BacklogTask & {
              recommendedMinutes?: number | null;
              maxMinutes?: number | null;
            };
            const rest = { ...legacy };
            delete rest.recommendedMinutes;
            delete rest.maxMinutes;
            return { ...rest, tags: "", tackle: "" };
          });
        }
        if (version < 5) {
          // v5: the category tag is gone; tabs and tag words replace it.
          state.tasks = (state.tasks ?? []).map((task) => {
            const rest = { ...task } as BacklogTask & { tag?: string };
            delete rest.tag;
            return rest;
          });
        }
        if (version < 6) {
          // v6: in-/at-/w- are one delay now; no separate deadline.
          state.tasks = (state.tasks ?? []).map((task) => {
            const rest = { ...task } as BacklogTask & { dueAt?: string | null };
            delete rest.dueAt;
            return rest;
          });
        }
        if (version < 7) {
          // v7: v1/v2/v3 are gone ("me" replaces them), and the start-later
          // word is the one source of the snooze, always written as at-HH:MM.
          state.tasks = (state.tasks ?? []).map((task) => {
            const until = task.snoozeUntil ? new Date(task.snoozeUntil) : null;
            const waiting = until !== null && until.getTime() > Date.now();
            const words = task.tags
              .split(/\s+/)
              .filter((w) => w && !/^v[123]$/.test(w));
            return {
              ...task,
              tags: withWaitWord(
                words.join(" "),
                waiting ? waitWordAt(until) : null
              ),
              snoozeUntil: waiting ? task.snoozeUntil : null,
            };
          });
        }
        return state as BacklogState;
      },
    }
  )
);
