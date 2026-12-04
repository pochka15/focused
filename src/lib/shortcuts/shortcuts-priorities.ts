let priority = 1;
const next = () => priority++;

// Note: only one shortcuts handler can be bound to the name at a time, so no two
// useShortcuts should be enabled with the same name.
export const shortcutsPriorities = {
  shortcutsHelp: next(),
  // Modals (absorb all keys when open)
  eventModal: next(),
  backlogModal: next(),
  // Inline edit of a backlog card (absorbs all keys while typing)
  backlogEdit: next(),
  // Views
  notificationsView: next(),
  timelineNotes: next(),
  timelineView: next(),
  backlogView: next(),
  eventsView: next(),
  // Root (lowest)
  root: next(),
} as const;
