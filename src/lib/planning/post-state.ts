import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { isTimelineEvent } from "@/lib/timeline/timeline-models";
import { PLANNING_SERVER_URL } from "./planning-server";
import { buildServerState } from "./server-state";

// Sends the current state to the planning server. True when it was stored.
// `analyze` asks the server to run the agent now, even if nothing changed.
export const postState = async (analyze = false): Promise<boolean> => {
  const day = useDayStore.getState();
  const state = buildServerState({
    tasks: useBacklogStore.getState().tasks,
    queue: useBacklogStore.getState().queue,
    events: useTimelineStore.getState().items.filter(isTimelineEvent),
    endTime: day.endTime,
    iterationMinutes: day.iterationMinutes,
    spentTodayMinutes: day.spentMinutes,
  });
  try {
    const response = await fetch(
      `${PLANNING_SERVER_URL}/state${analyze ? "?analyze=1" : ""}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      }
    );
    return response.ok;
  } catch {
    // The server is optional; the app works without it.
    return false;
  }
};
