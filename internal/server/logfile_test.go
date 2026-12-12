package server

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFileLogWritesAndKeepsOneBlockPerEntry(t *testing.T) {
	l := &fileLog{dir: t.TempDir()}
	if err := l.write("error", "first line\nsecond line"); err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(l.path())
	s := string(b)
	if !strings.Contains(s, " ERROR first line\n    second line\n") {
		t.Fatalf("unexpected entry: %q", s)
	}
}

func TestFileLogRotatesAndKeepsAtMostThreeFiles(t *testing.T) {
	l := &fileLog{dir: t.TempDir()}
	big := strings.Repeat("x", logMaxLine-100)
	for i := 0; i < 600; i++ { // ~2.3 MB in all
		if err := l.write("info", big); err != nil {
			t.Fatal(err)
		}
	}
	files, _ := filepath.Glob(l.path() + "*")
	if len(files) != logKeepFiles {
		t.Fatalf("want %d files, got %d: %v", logKeepFiles, len(files), files)
	}
	for _, f := range files {
		st, _ := os.Stat(f)
		if st.Size() > logMaxBytes+logMaxLine+100 {
			t.Errorf("%s is %d bytes", f, st.Size())
		}
	}
}

func TestFileLogCutsLongMessagesAndIgnoresNil(t *testing.T) {
	l := &fileLog{dir: t.TempDir()}
	_ = l.write("warn", strings.Repeat("y", 50000))
	b, _ := os.ReadFile(l.path())
	if len(b) > logMaxLine+100 || !strings.Contains(string(b), "(cut)") {
		t.Fatalf("not cut: %d bytes", len(b))
	}
	var none *fileLog
	if err := none.write("error", "x"); err != nil {
		t.Fatal(err)
	}
}

func TestLogRoutes(t *testing.T) {
	a := newTestApp(t)
	s, _ := call(a, "POST", "/api/v1/log", `{"level":"error","message":"Something broke in Notes"}`, nil)
	if s != 204 {
		t.Fatalf("POST /log: %d", s)
	}
	s, b := call(a, "POST", "/api/v1/log", `{"level":"loud","message":"x"}`, nil)
	if s != 422 {
		t.Fatalf("bad level: %d %s", s, b)
	}
	s, b = call(a, "GET", "/api/v1/log/info", "", nil)
	if s != 200 || !strings.Contains(b, "classpad.log") || strings.Contains(b, `"bytes":0`) {
		t.Fatalf("info: %d %s", s, b)
	}
	data, _ := os.ReadFile(a.flog.path())
	if !strings.Contains(string(data), "WEB-ERROR Something broke in Notes") {
		t.Fatalf("log: %q", data)
	}
}

// What was in a failing request must not reach the log: only the method, path and error text.
func TestFailedRequestLogsNoBody(t *testing.T) {
	a := newTestApp(t)
	call(a, "POST", "/api/v1/semesters", `{"name":"PRIVATE-MARKER-123"}`, nil)
	call(a, "POST", "/api/v1/classes", `{"name":"x","semesterId":"nope","note":"PRIVATE-MARKER-123"}`, nil)
	if b, err := os.ReadFile(a.flog.path()); err == nil && strings.Contains(string(b), "PRIVATE-MARKER") {
		t.Fatalf("request body leaked into the log: %s", b)
	}
}
