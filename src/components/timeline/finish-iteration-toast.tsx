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
    <div className="flex w-96 items-center gap-2 rounded-full bg-popover py-2 pr-2 pl-5 text-sm text-popover-foreground shadow-soft-lg">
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
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Close"
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  );
}
