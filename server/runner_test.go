package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestFingerprintIgnoresClockFields(t *testing.T) {
	a := `{"version":1,"sentAt":"A","day":{"now":"10:00","minutesLeft":400,"freeMinutes":300,"plannedMinutes":60},"tasks":[{"id":1}]}`
	b := `{"version":1,"sentAt":"B","day":{"now":"10:15","minutesLeft":385,"freeMinutes":285,"plannedMinutes":60},"tasks":[{"id":1}]}`
	c := `{"version":1,"sentAt":"B","day":{"now":"10:15","minutesLeft":385,"freeMinutes":285,"plannedMinutes":75},"tasks":[{"id":1}]}`
	if fingerprint([]byte(a)) != fingerprint([]byte(b)) {
		t.Error("clock-only differences should not change the fingerprint")
	}
	if fingerprint([]byte(a)) == fingerprint([]byte(c)) {
		t.Error("a real difference should change the fingerprint")
	}
	if fingerprint([]byte("nope")) != "" {
		t.Error("invalid JSON should give an empty fingerprint")
	}
}

// A fake `claude` that records each run and what it got on stdin.
func fakeClaude(t *testing.T, dir string) string {
	t.Helper()
	path := filepath.Join(dir, "fake-claude")
	script := "#!/bin/sh\ncat >> " + filepath.Join(dir, "stdin.log") + "\necho run >> " + filepath.Join(dir, "runs.log") + "\n"
	if err := os.WriteFile(path, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	return path
}

func runs(dir string) int {
	data, _ := os.ReadFile(filepath.Join(dir, "runs.log"))
	return strings.Count(string(data), "run")
}

func waitRuns(t *testing.T, dir string, want int) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		if runs(dir) >= want {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("expected %d runs, got %d", want, runs(dir))
}

func TestRunnerRunsOnceForRepeatedStateAndAgainOnChange(t *testing.T) {
	dir := t.TempDir()
	prompt := filepath.Join(dir, "prompt.md")
	if err := os.WriteFile(prompt, []byte("do the thing in {{DATA_DIR}}"), 0o644); err != nil {
		t.Fatal(err)
	}
	r := &runner{
		dir: dir, cmd: fakeClaude(t, dir), prompt: prompt,
		debounce: 30 * time.Millisecond, minGap: 0, timeout: 5 * time.Second,
	}
	one := []byte(`{"version":1,"sentAt":"A","tasks":[{"id":1}]}`)
	oneLater := []byte(`{"version":1,"sentAt":"B","tasks":[{"id":1}]}`)
	two := []byte(`{"version":1,"sentAt":"C","tasks":[{"id":2}]}`)

	r.seed(one)
	r.notify(oneLater, false) // same as what is on disk: nothing to do
	time.Sleep(150 * time.Millisecond)
	if runs(dir) != 0 {
		t.Fatalf("unchanged state started a run")
	}

	r.notify(two, false)
	r.notify(two, false) // a burst counts once
	waitRuns(t, dir, 1)
	time.Sleep(150 * time.Millisecond)
	if got := runs(dir); got != 1 {
		t.Fatalf("expected 1 run, got %d", got)
	}
	stdin, _ := os.ReadFile(filepath.Join(dir, "stdin.log"))
	if string(stdin) != "do the thing in "+dir {
		t.Fatalf("prompt not sent on stdin: %q", stdin)
	}

	r.notify(one, false)
	waitRuns(t, dir, 2)
}

func TestRunnerKeepsMinimumGap(t *testing.T) {
	dir := t.TempDir()
	prompt := filepath.Join(dir, "prompt.md")
	if err := os.WriteFile(prompt, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	r := &runner{
		dir: dir, cmd: fakeClaude(t, dir), prompt: prompt,
		debounce: 10 * time.Millisecond, minGap: 400 * time.Millisecond, timeout: 5 * time.Second,
	}
	start := time.Now()
	r.notify([]byte(`{"version":1,"sentAt":"A","tasks":[{"id":1}]}`), false)
	waitRuns(t, dir, 1)
	r.notify([]byte(`{"version":1,"sentAt":"B","tasks":[{"id":2}]}`), false)
	waitRuns(t, dir, 2)
	// The gap counts from the start of the first run.
	if time.Since(start) < 400*time.Millisecond {
		t.Fatalf("second run came too soon: %s after the first started", time.Since(start))
	}
}

func TestLockBlocksAndGoesStale(t *testing.T) {
	path := filepath.Join(t.TempDir(), "agent.lock")
	release, ok := acquireLock(path, time.Minute)
	if !ok {
		t.Fatal("first lock should succeed")
	}
	if _, ok := acquireLock(path, time.Minute); ok {
		t.Fatal("a fresh lock must block")
	}
	old := time.Now().Add(-time.Hour)
	if err := os.Chtimes(path, old, old); err != nil {
		t.Fatal(err)
	}
	release2, ok := acquireLock(path, time.Minute)
	if !ok {
		t.Fatal("a stale lock should be taken over")
	}
	release2()
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("release should remove the lock")
	}
	_ = release
}

func TestForcedAndStaleRuns(t *testing.T) {
	dir := t.TempDir()
	prompt := filepath.Join(dir, "prompt.md")
	if err := os.WriteFile(prompt, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	r := &runner{
		dir: dir, cmd: fakeClaude(t, dir), prompt: prompt,
		debounce: 20 * time.Millisecond, minGap: time.Hour, timeout: 5 * time.Second,
		maxAge: time.Hour,
	}
	state := []byte(`{"version":1,"sentAt":"A","tasks":[{"id":1}]}`)
	r.seed(state)

	// No hints.json yet, so the hints count as stale.
	if r.notify(state, false) == "" {
		t.Fatal("stale hints should start a run")
	}
	waitRuns(t, dir, 1)
	time.Sleep(50 * time.Millisecond)

	// Fresh hints and an unchanged state: nothing.
	if err := os.WriteFile(filepath.Join(dir, hintsFile), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}
	if got := r.notify(state, false); got != "" {
		t.Fatalf("fresh hints should not start a run, got %q", got)
	}

	// Sync button: runs now despite the one-hour gap.
	if r.notify(state, true) == "" {
		t.Fatal("forced run should be scheduled")
	}
	waitRuns(t, dir, 2)
}
