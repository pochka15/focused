export const NAVIGATION_SHORTCUTS = {
  timeline: "t",
  backlog: "b",
  notifications: "r",
} as const;

export const ROOT_SHORTCUTS = {
  help: "shift+?",
  notifications: NAVIGATION_SHORTCUTS.notifications,
  backlog: NAVIGATION_SHORTCUTS.backlog,
  timeline: NAVIGATION_SHORTCUTS.timeline,
  syncing: "s",
} as const;

export const TIMELINE_SHORTCUTS = {
  escape: "Escape",
  newBacklogTask: "shift+N",
  newEvent: "v",
  openNotes: "m",
  addIteration: "i",
  subtractIteration: "shift+I",
  quickNote: "cmd+k",
} as const;

export const BACKLOG_SHORTCUTS = {
  escape: "Escape",
  newTask: "n",
  edit: "e",
  postpone: "x",
  toggleQueue: "a",
  toggleQueueEnter: "Enter",
  taskDown: "j",
  taskUp: "k",
  taskDownArrow: "ArrowDown",
  taskUpArrow: "ArrowUp",
  taskFirst: "g",
  taskLast: "shift+G",
  // Jump between sections.
  shiftDown: "shift+J",
  shiftUp: "shift+K",
} as const;

export const BACKLOG_MODAL_SHORTCUTS = {
  submit: "Enter",
  toggleFocus: "ctrl+n",
  tagKeys: ["n", "m", "h", "j", "k", "l"],
} as const;

export const EVENT_MODAL_SHORTCUTS = {
  submit: "Enter",
} as const;

export const TIMELINE_NOTES_SHORTCUTS = {
  close: "Escape",
} as const;
