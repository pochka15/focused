import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatIterationLabel, parseLoggedDuration } from "@/lib/day/day-utils";
import { X } from "lucide-react";

type Props = {
  // What is logged now; read on every render, so a remount shows it too.
  getLogged: () => number;
  // Called with the corrected time when the field is committed.
  onChange: (minutes: number) => void;
  onUndo: () => void;
  onClose: () => void;
};

// "Iteration finished: logged [1h]" where the time can be edited, in case
// less was really spent.
export function FinishIterationToast({
  getLogged,
  onChange,
  onUndo,
  onClose,
}: Props) {
  const commit = (input: HTMLInputElement) => {
    const parsed = parseLoggedDuration(input.value);
    if (parsed === null) {
      input.value = formatIterationLabel(getLogged());
      return;
    }
    onChange(parsed);
    input.value = formatIterationLabel(parsed);
  };

  return (
    <div className="relative flex w-96 items-center gap-2 rounded-full bg-popover py-2 pr-3 pl-5 text-sm text-popover-foreground shadow-soft-lg">
      <span className="whitespace-nowrap">Iteration finished, logged</span>
      <Input
        aria-label="Time logged, for example 1h30 or 45m"
        defaultValue={formatIterationLabel(getLogged())}
        className="h-6 w-16 font-mono text-xs"
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          e.stopPropagation();
        }}
      />
      <Button size="xs" variant="outline" className="ml-auto" onClick={onUndo}>
        Undo
      </Button>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute -top-2 -left-2 flex size-6 items-center justify-center rounded-full border border-border bg-popover text-popover-foreground shadow-soft-lg hover:bg-muted"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
