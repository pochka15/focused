import { BACKLOG_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";
import type { BacklogTask } from "@/lib/stores/backlog-store";
import { Window as W, type UiWindow } from "@/shared-lib/shortcuts/window";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import type { Dispatch, SetStateAction } from "react";

type Params = {
  modalOpen: boolean;
  sectionTasks: BacklogTask[];
  sectionsWindow: UiWindow;
  setSectionsWindow: Dispatch<SetStateAction<UiWindow>>;
  openModal: () => void;
  editTask: (task: BacklogTask) => void;
  postponeTask: (taskId: number) => void;
  toggleQueue: (taskId: number) => void;
  changeTab: (delta: 1 | -1) => void;
  openTabAt: (index: number) => void;
  inTab: boolean;
  closeTab: () => void;
};

export function useBacklogShortcuts({
  modalOpen,
  sectionTasks,
  sectionsWindow,
  setSectionsWindow,
  openModal,
  editTask,
  postponeTask,
  toggleQueue,
  changeTab,
  openTabAt,
  inTab,
  closeTab,
}: Params) {
  const bh = BACKLOG_SHORTCUTS;

  useShortcuts({
    name: "backlogView",
    enabled: !modalOpen,
    keys: (key, event) => {
      const n = sectionTasks.length;
      const cursor = sectionsWindow.cursor;
      const task = sectionTasks[cursor];

      if (key === bh.escape) {
        if (!inTab) return false;
        closeTab();
        return true;
      }

      if (key === bh.toggleQueue || key === bh.toggleQueueEnter) {
        event.preventDefault();
        if (task) toggleQueue(task.id);
        return true;
      }
      if (key === bh.newTask) {
        event.preventDefault();
        openModal();
        return true;
      }
      if (key === bh.edit) {
        // The editor autofocuses the name; without this the "e" lands in it.
        event.preventDefault();
        if (task) editTask(task);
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

      if (/^[1-9]$/.test(key)) {
        openTabAt(Number(key) - 1);
        return true;
      }
      if (inTab && key === bh.tabNext) {
        changeTab(1);
        return true;
      }
      if (inTab && key === bh.tabPrev) {
        changeTab(-1);
        return true;
      }
      return false;
    },
  });
}
