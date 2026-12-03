import { BACKLOG_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { Window as W, type UiWindow } from "@/shared-lib/shortcuts/window";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import type { Dispatch, SetStateAction } from "react";

type Params = {
  modalOpen: boolean;
  sectionTasks: BacklogTask[];
  // Index in sectionTasks where each section begins.
  sectionStarts: number[];
  sectionsWindow: UiWindow;
  setSectionsWindow: Dispatch<SetStateAction<UiWindow>>;
  openModal: (task?: BacklogTask) => void;
  postponeTask: (taskId: number) => void;
  toggleQueue: (taskId: number) => void;
};

const findSectionIdx = (starts: number[], cursor: number): number => {
  let idx = 0;
  starts.forEach((start, i) => {
    if (start <= cursor) idx = i;
  });
  return idx;
};

export function useBacklogShortcuts({
  modalOpen,
  sectionTasks,
  sectionStarts,
  sectionsWindow,
  setSectionsWindow,
  openModal,
  postponeTask,
  toggleQueue,
}: Params) {
  const bh = BACKLOG_SHORTCUTS;

  useShortcuts({
    name: "backlogView",
    enabled: !modalOpen,
    keys: (key, event) => {
      const n = sectionTasks.length;
      const cursor = sectionsWindow.cursor;
      const task = sectionTasks[cursor];

      if (key === bh.toggleQueue || key === bh.toggleQueueEnter) {
        event.preventDefault();
        if (task) toggleQueue(task.id);
        return true;
      }
      if (key === bh.newTask) {
        openModal();
        return true;
      }
      if (key === bh.edit) {
        if (task) openModal(task);
        return true;
      }
      if (key === bh.postpone) {
        if (task) postponeTask(task.id);
        return true;
      }

      if (key === bh.taskDown || key === bh.taskDownArrow) {
        event.preventDefault();
        setSectionsWindow((w) => W.moveSingle(w, 1, n));
        return true;
      }
      if (key === bh.taskUp || key === bh.taskUpArrow) {
        event.preventDefault();
        setSectionsWindow((w) => W.moveSingle(w, -1, n));
        return true;
      }
      if (key === bh.taskFirst) {
        setSectionsWindow(W.first);
        return true;
      }
      if (key === bh.taskLast) {
        setSectionsWindow((w) => W.last(w, n));
        return true;
      }

      const direction = key === bh.shiftDown ? 1 : key === bh.shiftUp ? -1 : 0;
      if (!direction) return false;

      const sectionIdx = findSectionIdx(sectionStarts, cursor);
      const currentStart = sectionStarts[sectionIdx] ?? 0;
      const target =
        direction === 1
          ? sectionStarts[sectionIdx + 1]
          : cursor > currentStart
            ? currentStart
            : sectionStarts[sectionIdx - 1];
      if (target !== undefined) {
        setSectionsWindow((w) => W.withCursor(w, target));
      }
      return true;
    },
  });
}
