export const NAVIGATION_SHORTCUTS = {
  timeline: "t",
  backlog: "b",
  events: "o",
  notifications: "r",
} as const;

export const ROOT_SHORTCUTS = {
  help: "shift+?",
  notifications: NAVIGATION_SHORTCUTS.notifications,
  backlog: NAVIGATION_SHORTCUTS.backlog,
  events: NAVIGATION_SHORTCUTS.events,
  timeline: NAVIGATION_SHORTCUTS.timeline,
  syncing: "s",
} as const;

export const TIMELINE_SHORTCUTS = {
  escape: "Escape",
  newBacklogTask: "n",
  // Also puts the new task into the current iteration's queue.
  newQueueTask: "shift+N",
  newEvent: "v",
  openNotes: "m",
  addIteration: "i",
  subtractIteration: "shift+I",
  // Opens the amount input, e.g. "2r 1p".
  editIteration: "e",
  finishIteration: "f",
  quickNote: "cmd+k",
  sync: "p",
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
  // Switch tabs.
  tabNext: "l",
  tabPrev: "h",
} as const;

// The tag screens of a new task: a key picks the word, or focuses its field.
export const BACKLOG_WIZARD_SHORTCUTS = {
  must: "m",
  should: "s",
  maybe: "y",
  reward1: "1",
  reward2: "2",
  reward3: "3",
  wait: "w",
  total: "t",
  chunk: "r",
} as const;

export const BACKLOG_MODAL_SHORTCUTS = {
  submit: "Enter",
  // Adds the task right away, from any screen.
  forceSubmit: ["ctrl+Enter", "cmd+Enter"],
  toggleFocus: "ctrl+n",
} as const;

export const EVENTS_SHORTCUTS = {
  newEvent: "n",
} as const;

export const EVENT_MODAL_SHORTCUTS = {
  submit: "Enter",
} as const;

export const TIMELINE_NOTES_SHORTCUTS = {
  close: "Escape",
} as const;
