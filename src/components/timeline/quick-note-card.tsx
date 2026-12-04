import { Textarea } from "@/components/ui/textarea";

type Props = {
  value: string;
  onChange: (value: string) => void;
  textareaRef: (el: HTMLTextAreaElement | null) => void;
};

export const QuickNoteCard = ({ value, onChange, textareaRef }: Props) => {
  return (
    <div className="rounded-xl bg-card px-3 py-2 shadow-soft">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        placeholder="Quick note..."
        className="max-h-[150px] min-h-14 overflow-y-auto bg-transparent text-base focus-visible:border-transparent focus-visible:bg-transparent focus-visible:ring-0 md:text-base"
      />
    </div>
  );
};
