import { Textarea } from "@/components/ui/textarea";
import { useEffect, useRef } from "react";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { useDebouncedSync } from "@/hooks/use-debounced-sync";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { TIMELINE_NOTES_SHORTCUTS } from "@/lib/shortcuts/shortcut-mappings";

type Props = {
  active: boolean;
  onClose: () => void;
};

export const TimelineNotesTab = ({ active, onClose }: Props) => {
  const notesText = useTimelineStore((s) => s.notesText);
  const setNotesText = useTimelineStore((s) => s.setNotesText);
  const [draft, setDraft] = useDebouncedSync(notesText, setNotesText, {
    debounceMs: 350,
  });
  const internalRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (active) {
      internalRef.current?.focus();
    }
  }, [active]);

  useShortcuts({
    name: "timelineNotes",
    enabled: active,
    keys: (key, event) => {
      if (key === TIMELINE_NOTES_SHORTCUTS.close) {
        event.preventDefault();
        onClose();
        return true;
      }
      return document.activeElement === internalRef.current;
    },
  });

  return (
    <div className="w-full max-w-4xl pb-8">
      <div className="rounded-2xl bg-card p-4 shadow-soft">
        <Textarea
          ref={internalRef}
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
          placeholder="Write freely..."
          className="min-h-[68vh] bg-transparent px-5 text-lg leading-relaxed tracking-[0.01em] focus-visible:border-transparent focus-visible:bg-transparent focus-visible:ring-0 md:text-lg"
        />
      </div>
    </div>
  );
};
