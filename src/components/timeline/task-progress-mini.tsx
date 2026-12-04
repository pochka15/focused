// A wave in front of the name of a long task: a reminder that it takes more
// than one sitting and the time slider is worth updating.
export function TaskProgressMini() {
  return (
    <span
      role="img"
      aria-label="Long task"
      title="Long task"
      className="shrink-0 font-mono text-muted-foreground"
    >
      ~
    </span>
  );
}
