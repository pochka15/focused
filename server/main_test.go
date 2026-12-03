package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func newTestServer(t *testing.T) (*server, http.Handler) {
	t.Helper()
	s := &server{dir: t.TempDir()}
	return s, s.routes()
}

func do(h http.Handler, method, path, body, origin string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestPostStateWritesFile(t *testing.T) {
	s, h := newTestServer(t)
	body := `{"version":1,"sentAt":"2026-12-03T13:40:00Z","tasks":[]}`
	if rec := do(h, "POST", "/state", body, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("status %d", rec.Code)
	}
	got, err := os.ReadFile(filepath.Join(s.dir, stateFile))
	if err != nil || string(got) != body {
		t.Fatalf("file %q err %v", got, err)
	}
}

func TestPostStateRejectsBadInput(t *testing.T) {
	_, h := newTestServer(t)
	for _, body := range []string{`nope`, `{"version":2,"sentAt":"x"}`, `{"version":1}`} {
		if rec := do(h, "POST", "/state", body, ""); rec.Code != http.StatusBadRequest {
			t.Errorf("%q: status %d", body, rec.Code)
		}
	}
}

func TestHints(t *testing.T) {
	s, h := newTestServer(t)
	if rec := do(h, "GET", "/hints", "", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("missing hints: status %d", rec.Code)
	}
	want := `{"version":1}`
	if err := os.WriteFile(filepath.Join(s.dir, hintsFile), []byte(want), 0o644); err != nil {
		t.Fatal(err)
	}
	rec := do(h, "GET", "/hints", "", "")
	if rec.Code != http.StatusOK || rec.Body.String() != want {
		t.Fatalf("status %d body %q", rec.Code, rec.Body.String())
	}
}

func TestCORS(t *testing.T) {
	_, h := newTestServer(t)
	rec := do(h, "OPTIONS", "/state", "", "http://localhost:5174")
	if rec.Code != http.StatusNoContent || rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5174" {
		t.Fatalf("preflight: %d %v", rec.Code, rec.Header())
	}
	if rec := do(h, "GET", "/hints", "", "https://evil.example"); rec.Code != http.StatusForbidden {
		t.Fatalf("foreign origin: status %d", rec.Code)
	}
	if isLocalOrigin("http://localhost.evil.example") {
		t.Fatal("prefix match must not accept lookalike hosts")
	}
}
