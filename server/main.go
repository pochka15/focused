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
	agent := flag.Bool("agent", true, "run `claude -p` when the app asks for it")
	agentCmd := flag.String("agent-cmd", "claude", "the claude executable")
	agentModel := flag.String("agent-model", "sonnet", "model for the agent, empty for the CLI default")
	prompt := flag.String("prompt", "agent-prompt.md", "the agent prompt file")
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
			timeout: 5 * time.Minute,
		}
		log.Printf("agent on: %s, prompt %s, runs when the app asks (POST /state)", *agentCmd, promptPath)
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

// handleState is one operation: store the state, then start the agent on it.
// While the agent is working the request is ignored (409) and the state file
// is left alone, because the agent is reading it.
func (s *server) handleState(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var release func()
	if s.agent != nil {
		var ok bool
		if release, ok = s.agent.claim(); !ok {
			log.Printf("push: agent is busy, ignored")
			http.Error(w, "agent is busy", http.StatusConflict)
			return
		}
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxStateSize))
	if err != nil {
		if release != nil {
			release()
		}
		http.Error(w, "body too large or unreadable", http.StatusRequestEntityTooLarge)
		return
	}
	var head struct {
		Version int    `json:"version"`
		SentAt  string `json:"sentAt"`
	}
	if err := json.Unmarshal(body, &head); err != nil || head.Version != apiVersion || head.SentAt == "" {
		if release != nil {
			release()
		}
		http.Error(w, "expected a ServerState with version 1 and sentAt", http.StatusBadRequest)
		return
	}
	if err := writeAtomic(filepath.Join(s.dir, stateFile), body); err != nil {
		if release != nil {
			release()
		}
		log.Printf("write state: %v", err)
		http.Error(w, "could not store state", http.StatusInternalServerError)
		return
	}
	if release == nil {
		log.Printf("push: stored state, %d bytes, agent off", len(body))
		w.WriteHeader(http.StatusNoContent)
		return
	}
	log.Printf("push: stored state, %d bytes, agent starts now", len(body))
	go s.agent.run(release)
	w.WriteHeader(http.StatusAccepted)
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
