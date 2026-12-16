import { useDayStore } from "@/lib/stores/day-store";
import { useFinishReminderStore } from "@/lib/stores/finish-reminder-store";
import { toast } from "sonner";
import { FinishIterationToast } from "./finish-iteration-toast";

// Logs the finished part of the iteration, resets the amount to zero and
// shows a toast to correct the time or undo. Used by the flag and `f`.
export function useFinishIteration() {
  const finishIteration = useDayStore((s) => s.finishIteration);
  const undoFinishIteration = useDayStore((s) => s.undoFinishIteration);
  const logTime = useDayStore((s) => s.logTime);
  const unlogTime = useDayStore((s) => s.unlogTime);

  return () => {
    const { progressSteps: steps, iterationMinutes: minutes } =
      useDayStore.getState();
    const logged = finishIteration();
    if (logged === 0) return;
    useFinishReminderStore.getState().show();
    // The toast lets the time be corrected; `current` is what is logged now.
    let current = logged;
    toast.custom(
      (id) => (
        <FinishIterationToast
          getLogged={() => current}
          onChange={(value) => {
            if (value > current) logTime(value - current);
            else unlogTime(current - value);
            current = value;
          }}
          onUndo={() => {
            undoFinishIteration(current, steps, minutes);
            toast.dismiss(id);
          }}
          onClose={() => toast.dismiss(id)}
        />
      ),
      // A fresh id each time: a reused one would keep the old field value.
      {
        id: `finish-iteration-${Date.now()}`,
        duration: 15000,
        position: "bottom-left",
      }
    );
  };
}
