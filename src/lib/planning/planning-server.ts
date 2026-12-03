// Local Go server that stores the app state for the agent and serves back the
// agent's latest hints. See server/README.md.
export const PLANNING_SERVER_URL =
  import.meta.env.VITE_PLANNING_SERVER_URL ?? "http://127.0.0.1:7878";
