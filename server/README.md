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
| POST   | `/state` | Body is a `ServerState` (version 1). Writes `state.json`. 204 |
| GET    | `/hints` | `hints.json` as is, 404 until the agent wrote one           |
| GET    | `/health`| 200                                                         |

Browsers may call it only from `http://localhost:*`, `http://127.0.0.1:*` or
`http://[::1]:*`. Files are written to a temp file and renamed.

## Files in the data folder

- `state.json`: written by this server, read by the agent.
- `hints.json`: written by the agent, served by this server.

The types are in `src/lib/planning/planning-types.ts`; the agent's instructions
are in `agent-prompt.md`. Task names, notes and tackle comments end up in these
files, so keep company data rules in mind.

## The agent

When the app posts a state that really changed (the clock-driven numbers and
`sentAt` are ignored), the server waits for 30 s of quiet and then runs
`claude -p` in the data folder with `agent-prompt.md` as the prompt. It uses
your logged-in Claude session, so no API key. Two more things start a run: the app's Sync button (`POST /state?analyze=1`,
runs now, ignoring the 10 minute gap) and any push that arrives while the
hints are older than 30 minutes (`-max-age`), because time passing alone can
make a new postpone suggestion worth giving. Runs never overlap and otherwise
start at least 10 minutes apart; a state that is the same as the one already on disk
(restart, app reload) starts nothing. Progress is logged as `agent: ...`.

```bash
go run . -agent=false          # store and serve only, no runs
go run . -agent-model haiku    # default is sonnet; "" for the CLI default
go run . -debounce 10s -min-gap 2m -agent-cmd /path/to/claude -prompt other.md
```

To change the agent's behaviour, edit `agent-prompt.md`; the next run uses it.
The server must run from this folder (or pass `-prompt`) to find the file.

## Optional: scheduled backup

A scheduled Claude task (for example every 3 hours, only runs while the Claude
app is open) can run the same prompt. It must use the same lock file so it
never overlaps with a server run. Task prompt, with your own data folder:

```text
Data folder: <DATA_DIR>. Lock file: <DATA_DIR>/agent.lock.
1. If the lock file was modified less than 10 minutes ago
   (find <lock> -mmin -10), reply "busy" and stop.
2. touch the lock file.
3. Read <path to this repo>/server/agent-prompt.md and follow it, using
   <DATA_DIR> wherever it says {{DATA_DIR}}.
4. Finally rm -f the lock file.
```
