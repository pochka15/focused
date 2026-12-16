import { Button } from "@/components/ui/button";
import { useFinishReminderStore } from "@/lib/stores/finish-reminder-store";

// Shown under the quick note after an iteration is finished, until dismissed.
export function FinishReminder() {
  const visible = useFinishReminderStore((s) => s.visible);
  const dismiss = useFinishReminderStore((s) => s.dismiss);
  if (!visible) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-6 rounded-xl bg-accent px-6 py-4 text-accent-foreground shadow-soft"
    >
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-medium">Iteration finished. Tidy up your tasks:</p>
        <p>
          Fix the time spent on each task, or send it back to the backlog if it
          is not for the next iteration.
        </p>
        <p className="text-accent-foreground/80">
          Tip: drag a task&apos;s title with the mouse to open the radial slider
          and set its time.
        </p>
      </div>
      <Button size="sm" className="ml-auto shrink-0" onClick={dismiss}>
        Ok, got it
      </Button>
    </div>
  );
}
