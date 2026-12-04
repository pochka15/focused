import { EventsView } from "@/components/events/events-view";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/events")({
  component: EventsView,
});
