package main

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// A fake `claude` that records each run and what it got on stdin.
func fakeClaude(t *testing.T, dir string) string {
	t.Helper()
	path := filepath.Join(dir, "fake-claude")
	script := "#!/bin/sh\ncat >> " + filepath.Join(dir, "stdin.log") + "\necho run >> " + filepath.Join(dir, "runs.log") + "\necho '```json\n{\"overview\":[{\"kind\":\"focus\",\"text\":\"hi\"}]}\n```'\n"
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

func TestPostStateStartsAgentAndIgnoresRequestsWhileBusy(t *testing.T) {
	dir := t.TempDir()
	prompt := filepath.Join(dir, "prompt.md")
	if err := os.WriteFile(prompt, []byte("do it"), 0o644); err != nil {
		t.Fatal(err)
	}
	// The fake agent takes a moment, like the real one.
	cmd := filepath.Join(dir, "slow-claude")
	script := "#!/bin/sh\ncat >> " + filepath.Join(dir, "stdin.log") + "\nsleep 0.3\necho run >> " + filepath.Join(dir, "runs.log") + "\necho '{\"overview\":[],\"suggestions\":[]}'\n"
	if err := os.WriteFile(cmd, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	s := &server{dir: dir, agent: &runner{dir: dir, cmd: cmd, prompt: prompt, timeout: 5 * time.Second}}
	h := s.routes()

	first := `{"version":1,"sentAt":"A","tasks":[{"id":1}]}`
	if rec := do(h, "POST", "/state", first, ""); rec.Code != http.StatusAccepted {
		t.Fatalf("first push: status %d", rec.Code)
	}
	// Busy: turned away, and the file the agent reads stays as it was.
	if rec := do(h, "POST", "/state", `{"version":1,"sentAt":"B","tasks":[]}`, ""); rec.Code != http.StatusConflict {
		t.Fatalf("push while busy: status %d", rec.Code)
	}
	if got, _ := os.ReadFile(filepath.Join(dir, stateFile)); string(got) != first {
		t.Fatalf("state was overwritten while busy: %q", got)
	}

	waitRuns(t, dir, 1)
	waitFile(t, filepath.Join(dir, hintsFile))
	hints, _ := os.ReadFile(filepath.Join(dir, hintsFile))
	if !strings.Contains(string(hints), `"basedOnSentAt": "A"`) || !strings.Contains(string(hints), `"generatedAt"`) {
		t.Fatalf("hints.json not stamped by the server: %s", hints)
	}
	// Give the goroutine a moment to release, then the next push is accepted.
	deadline := time.Now().Add(2 * time.Second)
	for {
		rec := do(h, "POST", "/state", `{"version":1,"sentAt":"C","tasks":[]}`, "")
		if rec.Code == http.StatusAccepted {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("agent never freed up, last status %d", rec.Code)
		}
		time.Sleep(10 * time.Millisecond)
	}
	waitRuns(t, dir, 2)
	stdin, _ := os.ReadFile(filepath.Join(dir, "stdin.log"))
	if !strings.HasPrefix(string(stdin), "do it") || !strings.Contains(string(stdin), `"sentAt":"A"`) {
		t.Fatalf("prompt and state not sent on stdin: %q", stdin)
	}
}

func TestBadPostFreesTheAgent(t *testing.T) {
	dir := t.TempDir()
	s := &server{dir: dir, agent: &runner{dir: dir, cmd: "false", prompt: "x", timeout: time.Second}}
	h := s.routes()
	if rec := do(h, "POST", "/state", "nope", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("status %d", rec.Code)
	}
	release, ok := s.agent.claim()
	if !ok {
		t.Fatal("a rejected push must not keep the agent claimed")
	}
	release()
}

func waitFile(t *testing.T, path string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		if _, err := os.Stat(path); err == nil {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("%s never appeared", path)
}

func TestBuildHints(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	data, o, s, err := buildHints([]byte("```json\n{\"overview\":[{\"kind\":\"focus\"}]}\n```"), "S1", now)
	if err != nil || o != 1 || s != 0 {
		t.Fatalf("fenced reply: %v %d %d", err, o, s)
	}
	for _, want := range []string{`"version": 1`, `"generatedAt": "2026-12-04T12:00:00Z"`, `"basedOnSentAt": "S1"`, `"suggestions": []`} {
		if !strings.Contains(string(data), want) {
			t.Errorf("missing %s in %s", want, data)
		}
	}
	if _, _, _, err := buildHints([]byte("sorry, I cannot"), "S1", now); err == nil {
		t.Error("a reply without JSON should be rejected")
	}
}
