import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

type Props = {
  title: string;
  hint: string;
  buttonLabel: string;
  onButtonClick: () => void;
};

export const TimelineSectionHeader = ({
  title,
  hint,
  buttonLabel,
  onButtonClick,
}: Props) => {
  return (
    <div className="mb-6 flex max-w-4xl items-center justify-between">
      <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
      <div className="flex items-center gap-2">
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
        {buttonLabel && (
          <Button size="sm" onClick={onButtonClick}>
            <Plus data-icon="inline-start" />
            {buttonLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
