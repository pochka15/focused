import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Notification } from "@/lib/notifications/notifications-models";
import { resetNotificationTimes } from "@/lib/notifications/notifications-utils";
import { parseRepeatDuration } from "@/lib/notifications/repeat-duration-utils";
import { useNotificationsStore } from "@/lib/stores/notifications-store";
import { useShortcuts } from "@/shared-lib/shortcuts/use-shortcuts";
import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function newNotification(): Notification {
  return {
    id: crypto.randomUUID(),
    notificationName: "",
    timeH: 9,
    timeM: 0,
    repeatsInMinutes: 0,
    isComplete: false,
  };
}

function formatRepeats(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

type RepeatsInputProps = {
  minutes: number;
  onChange: (minutes: number) => void;
};

function RepeatsInput({ minutes, onChange }: RepeatsInputProps) {
  const [text, setText] = useState(() => formatRepeats(minutes));
  const [focused, setFocused] = useState(false);

  // Only follow external updates while the field isn't being edited.
  useEffect(() => {
    if (!focused) setText(formatRepeats(minutes));
  }, [minutes, focused]);

  return (
    <Input
      className="h-8 font-mono"
      autoComplete="off"
      placeholder="1h 20m"
      value={text}
      aria-invalid={parseRepeatDuration(text) === null}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        const parsed = parseRepeatDuration(next);
        if (parsed !== null) onChange(parsed);
      }}
      onBlur={() => {
        setFocused(false);
        setText(formatRepeats(minutes));
      }}
    />
  );
}

type TimePartInputProps = {
  value: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function TimePartInput({ value, max, label, onChange }: TimePartInputProps) {
  const [text, setText] = useState(() => pad2(value));
  const [focused, setFocused] = useState(false);

  // Only follow external updates (e.g. "Reset times") while not editing.
  useEffect(() => {
    if (!focused) setText(pad2(value));
  }, [value, focused]);

  return (
    <Input
      className="h-8 w-12 px-1 text-center font-mono"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      value={text}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(-2);
        setText(digits);
        if (digits === "") return;
        const parsed = parseInt(digits, 10);
        if (parsed <= max) onChange(parsed);
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseInt(text, 10);
        const next = Number.isNaN(parsed) ? value : Math.min(parsed, max);
        onChange(next);
        setText(pad2(next));
      }}
    />
  );
}

export function NotificationsView() {
  const notifications = useNotificationsStore((s) => s.notifications);
  const addNotification = useNotificationsStore((s) => s.addNotification);
  const editNotification = useNotificationsStore((s) => s.editNotification);
  const removeNotification = useNotificationsStore((s) => s.removeNotification);
  const moveNotification = useNotificationsStore((s) => s.moveNotification);
  const setNotifications = useNotificationsStore((s) => s.setNotifications);

  const lastNameRef = useRef<HTMLInputElement>(null);

  const handleFieldChange = (updated: Notification) => {
    editNotification(updated);
  };

  const handleAddRow = () => {
    addNotification(newNotification());
    setTimeout(() => lastNameRef.current?.focus(), 0);
  };

  const handleReset = () => {
    setNotifications(resetNotificationTimes(notifications));
  };

  useShortcuts({
    name: "notificationsView",
    enabled: true,
    keys: () => {
      const el = document.activeElement as HTMLElement | null;
      return el?.tagName === "INPUT" || el?.tagName === "TEXTAREA";
    },
  });

  return (
    <div>
      <div className="mb-6 flex max-w-5xl items-center justify-between">
        <h2 className="text-3xl font-semibold tracking-tight">Notifications</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw data-icon="inline-start" />
            Reset times
          </Button>
          <Button size="sm" onClick={handleAddRow}>
            <Plus data-icon="inline-start" />
            Add
          </Button>
        </div>
      </div>

      <div className="max-w-5xl rounded-xl bg-card px-4 py-3 shadow-soft">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Move</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="w-32">HH : MM</TableHead>
              <TableHead className="w-28">Repeats</TableHead>
              <TableHead className="w-14">Done</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {notifications.map((n, idx) => {
              const isLast = idx === notifications.length - 1;
              return (
                <TableRow key={n.id}>
                  <TableCell>
                    <div className="flex gap-0.5">
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => moveNotification(n.id, -1)}
                      >
                        <ChevronUp />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        disabled={isLast}
                        onClick={() => moveNotification(n.id, 1)}
                      >
                        <ChevronDown />
                      </Button>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Input
                      ref={isLast ? lastNameRef : undefined}
                      className="h-8"
                      autoComplete="off"
                      value={n.notificationName}
                      onChange={(e) =>
                        handleFieldChange({
                          ...n,
                          notificationName: e.target.value,
                        })
                      }
                    />
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-1">
                      <TimePartInput
                        label="Hours"
                        max={23}
                        value={n.timeH}
                        onChange={(timeH) => handleFieldChange({ ...n, timeH })}
                      />
                      <span className="font-mono text-muted-foreground">:</span>
                      <TimePartInput
                        label="Minutes"
                        max={59}
                        value={n.timeM}
                        onChange={(timeM) => handleFieldChange({ ...n, timeM })}
                      />
                    </div>
                  </TableCell>

                  <TableCell>
                    <RepeatsInput
                      minutes={n.repeatsInMinutes}
                      onChange={(repeatsInMinutes) =>
                        handleFieldChange({ ...n, repeatsInMinutes })
                      }
                    />
                  </TableCell>

                  <TableCell>
                    <Checkbox
                      checked={n.isComplete}
                      onCheckedChange={(checked) =>
                        editNotification({ ...n, isComplete: checked })
                      }
                    />
                  </TableCell>

                  <TableCell>
                    <Input
                      className="h-8"
                      autoComplete="off"
                      value={n.notificationDescription ?? ""}
                      onChange={(e) =>
                        handleFieldChange({
                          ...n,
                          notificationDescription: e.target.value || undefined,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Tab" && !e.shiftKey && isLast) {
                          e.preventDefault();
                          handleAddRow();
                        }
                      }}
                    />
                  </TableCell>

                  <TableCell>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      className="hover:text-destructive"
                      disabled={notifications.length === 1}
                      onClick={() => removeNotification(n.id)}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
