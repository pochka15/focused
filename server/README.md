# Focused planning server

Stores the app state for the Claude agent and serves back the hints it wrote.
Go standard library only, bound to localhost.

```bash
go run .                       # 127.0.0.1:7878, data in ~/Desktop/focused-data
go run . -dir /some/folder -addr 127.0.0.1:9000
go test ./...
```

The frontend reads `VITE_PLANNING_SERVER_URL` (default `http://127.0.0.1:7878`).

## Endpoints

| Method | Path     | What                                                        |
| ------ | -------- | ----------------------------------------------------------- |
| POST   | `/state` | Body is a `ServerState` (version 1). Writes `state.json`, then starts the agent: 202. 409 and nothing stored while the agent is busy. 204 with `-agent=false` |
| GET    | `/hints` | `hints.json` as is, 404 until the agent wrote one           |
| GET    | `/health`| 200                                                         |

Browsers may call it only from `http://localhost:*`, `http://127.0.0.1:*` or
`http://[::1]:*`. Files are written to a temp file and renamed.

## Files in the data folder

- `state.json`: written by this server, passed to the agent in the prompt.
- `hints.json`: built from the agent's reply, served by this server.
- `agent.lock`: exists while a run is going.

The types are in `src/lib/planning/planning-types.ts`; the agent's instructions
are in `agent-prompt.md`. Task names, notes and tackle comments end up in these
files, so keep company data rules in mind.

## The agent

Nothing runs on its own. The app's AI button (or its shortcut) is one
operation: `POST /state` stores the state in `state.json` and starts
`claude -p` with `agent-prompt.md` plus the state as the prompt (no tools, no MCP servers, one model round trip). The server takes the JSON it answers with, stamps `version`, `generatedAt` and `basedOnSentAt`, and writes `hints.json` itself. It uses
your logged-in Claude session, so no API key. While a run is going, every
further `POST /state` gets 409 and is ignored (the agent is reading
`state.json`). The app then polls `GET /hints` once a second, up to 30 s, and
treats a new `generatedAt` as done. Progress is logged as `agent: ...`.

```bash
go run . -agent=false          # store and serve only, no runs
go run . -agent-model haiku    # default is sonnet; "" for the CLI default
go run . -agent-cmd /path/to/claude -prompt other.md
```

To change the agent's behaviour, edit `agent-prompt.md`; the next run uses it.
The server must run from this folder (or pass `-prompt`) to find the file.
