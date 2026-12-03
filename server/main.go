// Planning server for Focused: stores the app state for the Claude agent and
// serves back the hints the agent wrote. Localhost only, no dependencies.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	stateFile    = "state.json"
	hintsFile    = "hints.json"
	maxStateSize = 5 << 20
	apiVersion   = 1
)

type server struct {
	dir string
	// nil when the agent is switched off.
	agent *runner
}

func main() {
	home, _ := os.UserHomeDir()
	addr := flag.String("addr", "127.0.0.1:7878", "listen address (keep it on localhost)")
	dir := flag.String("dir", filepath.Join(home, "Desktop", "focused-data"), "folder for state.json and hints.json")
	agent := flag.Bool("agent", true, "run `claude -p` when the state changes")
	agentCmd := flag.String("agent-cmd", "claude", "the claude executable")
	agentModel := flag.String("agent-model", "sonnet", "model for the agent, empty for the CLI default")
	prompt := flag.String("prompt", "agent-prompt.md", "the agent prompt file")
	debounce := flag.Duration("debounce", 30*time.Second, "quiet time after a change before the agent runs")
	minGap := flag.Duration("min-gap", 10*time.Minute, "least time between two agent runs")
	maxAge := flag.Duration("max-age", 30*time.Minute, "hints older than this get re-analysed on the next push, even if nothing changed")
	flag.Parse()

	if abs, err := filepath.Abs(*dir); err == nil {
		*dir = abs
	}
	if err := os.MkdirAll(*dir, 0o755); err != nil {
		log.Fatal(err)
	}
	s := &server{dir: *dir}
	if *agent {
		promptPath, err := filepath.Abs(*prompt)
		if err != nil {
			log.Fatal(err)
		}
		s.agent = &runner{
			dir: *dir, cmd: *agentCmd, model: *agentModel, prompt: promptPath,
			debounce: *debounce, minGap: *minGap, timeout: 5 * time.Minute, maxAge: *maxAge,
		}
		if existing, err := os.ReadFile(filepath.Join(*dir, stateFile)); err == nil {
			s.agent.seed(existing)
		}
		log.Printf("agent on: %s, prompt %s, after %s of quiet, at most every %s", *agentCmd, promptPath, *debounce, *minGap)
	}
	log.Printf("listening on http://%s, data in %s", *addr, *dir)
	log.Fatal(http.ListenAndServe(*addr, s.routes()))
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "ok")
	})
	mux.HandleFunc("/state", s.handleState)
	mux.HandleFunc("/hints", s.handleHints)
	return cors(mux)
}

// Only pages served from localhost may call the server from a browser.
func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			if !isLocalOrigin(origin) {
				http.Error(w, "forbidden origin", http.StatusForbidden)
				return
			}
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Set("Vary", "Origin")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func isLocalOrigin(origin string) bool {
	for _, prefix := range []string{"http://localhost", "http://127.0.0.1", "http://[::1]"} {
		if origin == prefix || strings.HasPrefix(origin, prefix+":") {
			return true
		}
	}
	return false
}

func (s *server) handleState(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxStateSize))
	if err != nil {
		http.Error(w, "body too large or unreadable", http.StatusRequestEntityTooLarge)
		return
	}
	var head struct {
		Version int    `json:"version"`
		SentAt  string `json:"sentAt"`
	}
	if err := json.Unmarshal(body, &head); err != nil || head.Version != apiVersion || head.SentAt == "" {
		http.Error(w, "expected a ServerState with version 1 and sentAt", http.StatusBadRequest)
		return
	}
	if err := writeAtomic(filepath.Join(s.dir, stateFile), body); err != nil {
		log.Printf("write state: %v", err)
		http.Error(w, "could not store state", http.StatusInternalServerError)
		return
	}
	note := "agent off"
	if s.agent != nil {
		note = s.agent.notify(body, r.URL.Query().Get("analyze") == "1")
		if note == "" {
			note = "unchanged, no agent run"
		}
	}
	log.Printf("push: stored state, %d bytes, %s", len(body), note)
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) handleHints(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	data, err := os.ReadFile(filepath.Join(s.dir, hintsFile))
	if errors.Is(err, os.ErrNotExist) {
		log.Printf("pull: no hints yet")
		http.NotFound(w, r)
		return
	}
	if err != nil {
		http.Error(w, "could not read hints", http.StatusInternalServerError)
		return
	}
	log.Printf("pull: served hints, %d bytes", len(data))
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}

// writeAtomic writes next to the target and renames, so a reader never sees a
// half-written file.
func writeAtomic(path string, data []byte) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), filepath.Base(path)+".tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}
