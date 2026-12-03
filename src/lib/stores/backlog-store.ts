import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

export type BacklogTask = {
  id: number;
  name: string;
  description: string;
  tag: string;
  snoozeUntil: string | null;
  isDone: boolean;
  isPostponed: boolean;
  // Time estimates in minutes, shown as rings on the timeline time picker.
  recommendedMinutes: number | null;
  maxMinutes: number | null;
  // Short free-text comment rendered next to the task on the timeline.
  note: string;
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
    })),
    {
      name: "backlog-storage",
      version: 2,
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
            recommendedMinutes: task.recommendedMinutes ?? null,
            maxMinutes: task.maxMinutes ?? null,
            note: task.note ?? "",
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
        return state as BacklogState;
      },
    }
  )
);
