package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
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

// runner starts the planning agent (`claude -p`) when the app sends a state
// that really changed. It waits for a quiet moment first, never runs twice at
// once, and keeps a minimum gap between runs.
type runner struct {
	dir      string
	cmd      string
	model    string
	prompt   string
	debounce time.Duration
	minGap   time.Duration
	timeout  time.Duration
	// Hints older than this count as stale: the next state that arrives
	// starts a run even when nothing changed (time passing alone can make a
	// postpone suggestion worth giving).
	maxAge time.Duration

	mu       sync.Mutex
	seenHash string
	lastRun  time.Time
	timer    *time.Timer
	running  bool
	dirty    bool
	pending  bool // a run is scheduled
	skipGap  bool // the pending run was asked for by hand
}

// fingerprint hashes the parts of a state the agent cares about. Fields that
// move with the clock on every send (sentAt, the time left today) are left
// out, so an idle app sending the same state again does not start a run.
func fingerprint(body []byte) string {
	var state map[string]any
	if err := json.Unmarshal(body, &state); err != nil {
		return ""
	}
	delete(state, "sentAt")
	if day, ok := state["day"].(map[string]any); ok {
		delete(day, "now")
		delete(day, "minutesLeft")
		delete(day, "freeMinutes")
	}
	canonical, err := json.Marshal(state) // map keys are sorted
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(canonical)
	return hex.EncodeToString(sum[:])
}

// seed remembers the state that is already on disk, so restarting the server
// or reloading the app with nothing new does not start a run.
func (r *runner) seed(body []byte) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.seenHash = fingerprint(body)
}

// notify is called with every accepted state and says why a run was
// scheduled, or "" when none was. `force` is the Sync button: run now, even
// if nothing changed and the last run was recent.
func (r *runner) notify(body []byte, force bool) string {
	hash := fingerprint(body)
	if hash == "" {
		return ""
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	changed := hash != r.seenHash
	r.seenHash = hash
	switch {
	case force:
		r.skipGap = true
		r.scheduleLocked(0)
		return "asked for by hand, agent starts now"
	case changed:
		r.scheduleLocked(r.debounce)
		return "changed, agent starts after a quiet moment"
	case !r.pending && !r.running && r.hintsStale():
		r.scheduleLocked(r.debounce)
		return "unchanged but the hints are old, agent starts after a quiet moment"
	}
	return ""
}

func (r *runner) hintsStale() bool {
	if r.maxAge <= 0 {
		return false
	}
	info, err := os.Stat(filepath.Join(r.dir, hintsFile))
	return err != nil || time.Since(info.ModTime()) > r.maxAge
}

func (r *runner) scheduleLocked(after time.Duration) {
	if r.timer != nil {
		r.timer.Stop()
	}
	r.pending = true
	r.timer = time.AfterFunc(after, r.fire)
}

func (r *runner) fire() {
	r.mu.Lock()
	r.pending = false
	if r.running {
		r.dirty = true
		r.mu.Unlock()
		return
	}
	if wait := r.minGap - time.Since(r.lastRun); wait > 0 && !r.skipGap {
		r.scheduleLocked(wait)
		r.mu.Unlock()
		return
	}
	// The scheduled Claude task uses the same lock file, so the two never
	// run together.
	release, ok := acquireLock(filepath.Join(r.dir, lockFile), lockStale)
	if !ok {
		log.Printf("agent: another run holds %s, trying again later", lockFile)
		r.scheduleLocked(r.debounce)
		r.mu.Unlock()
		return
	}
	r.running = true
	r.skipGap = false
	r.lastRun = time.Now()
	r.mu.Unlock()

	r.execute()
	release()

	r.mu.Lock()
	r.running = false
	if r.dirty {
		r.dirty = false
		r.scheduleLocked(r.debounce)
	}
	r.mu.Unlock()
}

func (r *runner) execute() {
	prompt, err := os.ReadFile(r.prompt)
	if err != nil {
		log.Printf("agent: cannot read prompt %s: %v", r.prompt, err)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), r.timeout)
	defer cancel()

	// The prompt goes in on stdin: --allowedTools takes several values and
	// would swallow a trailing argument.
	args := []string{"-p", "--allowedTools", "Read,Write,Bash(mv:*)"}
	if r.model != "" {
		args = append(args, "--model", r.model)
	}
	c := exec.CommandContext(ctx, r.cmd, args...)
	c.Dir = r.dir
	c.Stdin = strings.NewReader(strings.ReplaceAll(string(prompt), "{{DATA_DIR}}", r.dir))

	started := time.Now()
	log.Printf("agent: running %s", r.cmd)
	out, err := c.CombinedOutput()
	reply := strings.TrimSpace(string(out))
	if len(reply) > 300 {
		reply = reply[:300] + "…"
	}
	if err != nil {
		log.Printf("agent: failed after %s: %v: %s", time.Since(started).Round(time.Second), err, reply)
		return
	}
	log.Printf("agent: response after %s: %s", time.Since(started).Round(time.Second), reply)
	r.logHints(started)
}

// logHints says what the agent left in hints.json, so a run that "succeeded"
// without writing anything is visible. Counts only, no task text.
func (r *runner) logHints(started time.Time) {
	path := filepath.Join(r.dir, hintsFile)
	info, err := os.Stat(path)
	if err != nil {
		log.Printf("agent: no hints.json after the run")
		return
	}
	if info.ModTime().Before(started) {
		log.Printf("agent: hints.json was not updated by this run")
		return
	}
	data, err := os.ReadFile(path)
	if err != nil {
		log.Printf("agent: cannot read hints.json: %v", err)
		return
	}
	var hints struct {
		Overview    []json.RawMessage `json:"overview"`
		Suggestions []json.RawMessage `json:"suggestions"`
	}
	if err := json.Unmarshal(data, &hints); err != nil {
		log.Printf("agent: hints.json is not valid JSON: %v", err)
		return
	}
	log.Printf("agent: hints.json updated, %d overview lines, %d suggestions", len(hints.Overview), len(hints.Suggestions))
}
