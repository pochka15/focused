package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const (
	lockFile  = "agent.lock"
	lockStale = 10 * time.Minute
)

// acquireLock creates the lock file, or reports false when a fresh one exists.
// A lock older than `stale` is a crashed run and is taken over.
func acquireLock(path string, stale time.Duration) (release func(), ok bool) {
	for attempt := 0; attempt < 2; attempt++ {
		f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
		if err == nil {
			fmt.Fprintf(f, "server %d %s\n", os.Getpid(), time.Now().Format(time.RFC3339))
			f.Close()
			return func() { os.Remove(path) }, true
		}
		info, statErr := os.Stat(path)
		if statErr != nil || time.Since(info.ModTime()) < stale {
			if statErr == nil {
				return nil, false
			}
			continue
		}
		os.Remove(path)
	}
	return nil, false
}

// runner runs the planning agent (`claude -p`) when the app asks for it. One
// run at a time: while the agent works, further requests are turned away.
type runner struct {
	dir     string
	cmd     string
	model   string
	prompt  string
	timeout time.Duration

	mu      sync.Mutex
	running bool
}

// claim reserves the agent for one run. It reports false when a run is
// already going (here, or by the scheduled task holding the lock file). The
// returned release must be called when the run is over.
func (r *runner) claim() (release func(), ok bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.running {
		return nil, false
	}
	unlock, ok := acquireLock(filepath.Join(r.dir, lockFile), lockStale)
	if !ok {
		return nil, false
	}
	r.running = true
	return func() {
		unlock()
		r.mu.Lock()
		r.running = false
		r.mu.Unlock()
	}, true
}

// run executes the agent and then releases the claim. Call it in a goroutine.
func (r *runner) run(release func()) {
	defer release()
	r.execute()
}

// execute sends the prompt plus the stored state to `claude -p` (no tools, no
// MCP servers: each tool round trip costs seconds), takes the JSON it replies
// with and stores it as hints.json.
func (r *runner) execute() {
	prompt, err := os.ReadFile(r.prompt)
	if err != nil {
		log.Printf("agent: cannot read prompt %s: %v", r.prompt, err)
		return
	}
	state, err := os.ReadFile(filepath.Join(r.dir, stateFile))
	if err != nil {
		log.Printf("agent: cannot read %s: %v", stateFile, err)
		return
	}
	var head struct {
		SentAt string `json:"sentAt"`
	}
	if err := json.Unmarshal(state, &head); err != nil {
		log.Printf("agent: %s is not valid JSON: %v", stateFile, err)
		return
	}
	full := string(prompt) + "\n\n## The state\n\n" + string(state) + "\n"

	ctx, cancel := context.WithTimeout(context.Background(), r.timeout)
	defer cancel()

	// The prompt goes in on stdin, since --tools takes several values and
	// would swallow a trailing argument.
	args := []string{"-p", "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence"}
	if r.model != "" {
		args = append(args, "--model", r.model)
	}
	c := exec.CommandContext(ctx, r.cmd, args...)
	c.Dir = r.dir
	c.Stdin = strings.NewReader(full)
	var stderr strings.Builder
	c.Stderr = &stderr

	started := time.Now()
	log.Printf("agent: running %s", r.cmd)
	out, err := c.Output()
	took := time.Since(started).Round(100 * time.Millisecond)
	if err != nil {
		log.Printf("agent: failed after %s: %v: %s", took, err, clip(stderr.String()))
		return
	}
	hints, overview, suggestions, err := buildHints(out, head.SentAt, time.Now())
	if err != nil {
		log.Printf("agent: unusable reply after %s: %v: %s", took, err, clip(string(out)))
		return
	}
	if err := writeAtomic(filepath.Join(r.dir, hintsFile), hints); err != nil {
		log.Printf("agent: cannot write %s: %v", hintsFile, err)
		return
	}
	log.Printf("agent: hints.json written after %s, %d overview lines, %d suggestions", took, overview, suggestions)
}

func clip(s string) string {
	s = strings.TrimSpace(s)
	if len(s) > 300 {
		return s[:300] + "…"
	}
	return s
}

// buildHints turns the agent's reply into the contents of hints.json: the
// reply must be one JSON object (code fences around it are tolerated), and
// the server stamps version, generatedAt and basedOnSentAt itself.
func buildHints(reply []byte, sentAt string, now time.Time) (data []byte, overview, suggestions int, err error) {
	text := strings.TrimSpace(string(reply))
	start, end := strings.Index(text, "{"), strings.LastIndex(text, "}")
	if start < 0 || end < start {
		return nil, 0, 0, fmt.Errorf("no JSON object in the reply")
	}
	var hints struct {
		Overview    []json.RawMessage `json:"overview"`
		Suggestions []json.RawMessage `json:"suggestions"`
	}
	if err := json.Unmarshal([]byte(text[start:end+1]), &hints); err != nil {
		return nil, 0, 0, err
	}
	if hints.Overview == nil {
		hints.Overview = []json.RawMessage{}
	}
	if hints.Suggestions == nil {
		hints.Suggestions = []json.RawMessage{}
	}
	data, err = json.MarshalIndent(map[string]any{
		"version":       apiVersion,
		"generatedAt":   now.UTC().Format(time.RFC3339),
		"basedOnSentAt": sentAt,
		"overview":      hints.Overview,
		"suggestions":   hints.Suggestions,
	}, "", "  ")
	return data, len(hints.Overview), len(hints.Suggestions), err
}
