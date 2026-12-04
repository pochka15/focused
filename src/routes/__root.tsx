import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { ClientOnlyDialog } from "@/components/shell/client-only-dialog";
import { Toaster } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RootController } from "@/lib/shortcuts/root-controller";
import { cn, tw } from "@/lib/utils";
import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { useNotificationsStore } from "@/lib/stores/notifications-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import type { FileRouteTypes } from "@/routeTree.gen";
import { ShortcutsProvider } from "@/shared-lib/shortcuts/shortcuts-provider";
import {
  createRootRoute,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import {
  Bell,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { ShortcutsHover } from "../components/shell/shortcuts-hover.tsx";
import { resetNotificationTimes } from "@/lib/notifications/notifications-utils.ts";

type FullPath = FileRouteTypes["fullPaths"];

const navbarStyles = tw`
  fixed top-4 bottom-4 left-4 z-20 hidden w-16 flex-col items-center
  justify-between rounded-full bg-sidebar py-4 shadow-soft sm:flex
`;

const NavItem = ({
  to,
  icon: Icon,
  label,
  shortcut,
  pathname,
  onNavigate,
}: {
  to: FullPath;
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  pathname: string;
  onNavigate: (to: FullPath) => void;
}) => {
  const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              active
                ? "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground"
                : "text-muted-foreground"
            )}
            onClick={() => onNavigate(to)}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side="right">
        {label}
        {shortcut && <span className="font-mono opacity-60">{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  );
};

const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={toggleTheme}
          />
        }
      >
        {theme === "dark" ? <Sun /> : <Moon />}
      </TooltipTrigger>
      <TooltipContent side="right">
        {theme === "dark" ? "Light mode" : "Dark mode"}
      </TooltipContent>
    </Tooltip>
  );
};

const NewDayButton = () => {
  const clearTimelineItems = useTimelineStore((s) => s.clearItems);
  const notifications = useNotificationsStore((s) => s.notifications);
  const setNotifications = useNotificationsStore((s) => s.setNotifications);
  const tasks = useBacklogStore((s) => s.tasks);
  const removeTask = useBacklogStore((s) => s.removeTask);
  const updateTask = useBacklogStore((s) => s.updateTask);
  const startNewDayCounters = useDayStore((s) => s.startNewDay);

  const startNewDay = () => {
    clearTimelineItems();
    startNewDayCounters();
    setNotifications(resetNotificationTimes(notifications));
    tasks.filter((t) => t.isDone).forEach((task) => removeTask(task.id));
    tasks
      .filter((t) => t.isPostponed && !t.isDone)
      .forEach((task) => updateTask({ ...task, isPostponed: false }));
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={startNewDay}
          />
        }
      >
        <CalendarPlus />
      </TooltipTrigger>
      <TooltipContent side="right">
        New day
        <span className="opacity-60">
          {" "}
          · clears done items, unpostpones tasks, resets times
        </span>
      </TooltipContent>
    </Tooltip>
  );
};

const NavbarContents = () => {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const go = (to: FullPath) => void navigate({ to });

  return (
    <nav className={navbarStyles}>
      <div className="flex flex-col items-center gap-2">
        <NavItem
          to="/"
          icon={CalendarDays}
          label="Timeline"
          shortcut="t"
          pathname={pathname}
          onNavigate={go}
        />
        <NavItem
          to="/backlog"
          icon={ClipboardList}
          label="Backlog"
          shortcut="b"
          pathname={pathname}
          onNavigate={go}
        />
        <NavItem
          to="/events"
          icon={CalendarClock}
          label="Events"
          shortcut="o"
          pathname={pathname}
          onNavigate={go}
        />
        <NavItem
          to="/notifications"
          icon={Bell}
          label="Notifications"
          shortcut="r"
          pathname={pathname}
          onNavigate={go}
        />
        <ShortcutsHover pathname={pathname} />
      </div>

      <div className="flex flex-col items-center gap-2">
        <NewDayButton />
        <ThemeToggle />
      </div>
    </nav>
  );
};

const RootLayout = () => (
  <ThemeProvider defaultTheme="dark">
    <TooltipProvider delay={300}>
      <ClientOnlyDialog />
      <Toaster position="bottom-right" offset={{ left: 104 }} />
      <ShortcutsProvider>
        <RootController>
          <NavbarContents />
          <main className="min-h-svh px-5 py-6 sm:py-8 sm:pr-10 sm:pl-30">
            <Outlet />
          </main>
        </RootController>
      </ShortcutsProvider>
    </TooltipProvider>
  </ThemeProvider>
);

export const Route = createRootRoute({
  component: RootLayout,
});
