import { useBacklogStore } from "@/lib/stores/backlog-store";
import { useDayStore } from "@/lib/stores/day-store";
import { useTimelineStore } from "@/lib/stores/timeline-store";
import { isTimelineEvent } from "@/lib/timeline/timeline-models";
import { PLANNING_SERVER_URL } from "./planning-server";
import { buildServerState } from "./server-state";

export type PostResult = "started" | "busy" | "failed";

// Sends the current state to the planning server, which stores it and starts
// the agent on it. "busy" means the agent was already working and ignored us.
export const postState = async (): Promise<PostResult> => {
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
    const response = await fetch(`${PLANNING_SERVER_URL}/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });
    if (response.status === 409) return "busy";
    // 202 with the agent on, 204 when the server runs without one.
    return response.ok ? "started" : "failed";
  } catch {
    // The server is optional; the app works without it.
    return "failed";
  }
};
