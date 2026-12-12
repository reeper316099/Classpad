package server

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/reeper316099/classpad/internal/jsonstore"
)

func TestNoticeRestoredReplacesQuarantined(t *testing.T) {
	n := NewNotices()
	n.Handle(jsonstore.Event{Kind: jsonstore.EventQuarantined, Rel: "data/semesters.json", To: "quarantine/x-semesters.json"})
	n.Handle(jsonstore.Event{Kind: jsonstore.EventRestored, Rel: "data/semesters.json", From: "backup"})
	got := n.List()
	if len(got) != 1 || got[0].Kind != NoticeRestored {
		t.Fatalf("want one restored notice, got %+v", got)
	}
	if got[0].Where != "quarantine/x-semesters.json" {
		t.Errorf("the damaged copy's location was lost: %q", got[0].Where)
	}
	if !strings.Contains(got[0].Message, "“semesters.json”") || !strings.Contains(got[0].Message, "not in it") {
		t.Errorf("message: %s", got[0].Message)
	}
}

func TestNoticeQuarantinedAloneSaysStartsEmpty(t *testing.T) {
	n := NewNotices()
	n.Handle(jsonstore.Event{Kind: jsonstore.EventQuarantined, Rel: "data/classes/fall.json", To: "quarantine/y"})
	got := n.List()
	if len(got) != 1 || got[0].Kind != NoticeQuarantined || !strings.Contains(got[0].Message, "starts empty") {
		t.Fatalf("%+v", got)
	}
}

func TestNoticeRefusedEditNamesFileAndLine(t *testing.T) {
	n := NewNotices()
	n.Handle(jsonstore.Event{Kind: jsonstore.EventInvalidEdit, Rel: "data/tasks.json", Message: "Unexpected token.", Line: 12})
	m := n.List()[0].Message
	if !strings.Contains(m, "“tasks.json”") || !strings.Contains(m, "line 12") || !strings.Contains(m, "Unexpected token") {
		t.Fatalf("%s", m)
	}
}

func TestNoticesIgnoreOtherEventsAndRepeats(t *testing.T) {
	n := NewNotices()
	n.Handle(jsonstore.Event{Kind: jsonstore.EventExternalChange, Rel: "a.json"})
	n.Handle(jsonstore.Event{Kind: jsonstore.EventWatchError})
	ev := jsonstore.Event{Kind: jsonstore.EventInvalidEdit, Rel: "a.json", Message: "bad"}
	n.Handle(ev)
	n.Handle(ev)
	if len(n.List()) != 1 {
		t.Fatalf("%+v", n.List())
	}
}

func TestNoticesAreCappedAndCanBeDismissed(t *testing.T) {
	n := NewNotices()
	for i := 0; i < maxNotices+20; i++ {
		n.Handle(jsonstore.Event{Kind: jsonstore.EventInvalidEdit, Rel: filepath.Join("d", string(rune('a'+i%26))+strings.Repeat("x", i)), Message: "bad"})
	}
	if len(n.List()) != maxNotices {
		t.Fatalf("got %d", len(n.List()))
	}
	n.Dismiss()
	if len(n.List()) != 0 {
		t.Fatal("not dismissed")
	}
}

func TestNoticeOnAddSeesEarlierAndLaterNotices(t *testing.T) {
	n := NewNotices()
	n.Handle(jsonstore.Event{Kind: jsonstore.EventQuarantined, Rel: "data/a.json"})
	var seen int
	n.OnAdd(func(Notice) { seen++ })
	n.Handle(jsonstore.Event{Kind: jsonstore.EventQuarantined, Rel: "data/b.json"})
	if seen != 2 {
		t.Fatalf("saw %d", seen)
	}
}

func TestNoticeLogLineNeverHasTheFileName(t *testing.T) {
	for _, x := range []Notice{
		{Kind: NoticeRestored, File: "notes/My secret diary.md"},
		{Kind: NoticeQuarantined, File: "data/classes/Biology 101.json"},
		{Kind: NoticeEditRefused, File: "data/journal/2026.json"},
	} {
		l := x.logLine()
		if strings.Contains(l, "diary") || strings.Contains(l, "Biology") || strings.Contains(l, "2026") || strings.Contains(l, ".md") || strings.Contains(l, ".json") {
			t.Errorf("file name leaked into the log line: %s", l)
		}
		if !strings.HasPrefix(l, "repair: ") {
			t.Errorf("%s", l)
		}
	}
}

// The whole path: a real damaged file, the app reopened, the user told, the log kept clean.
func TestDamagedFileIsRestoredAndTheUserIsTold(t *testing.T) {
	dir := t.TempDir()
	a, err := NewApp(AppOptions{DataDir: dir, Token: "secret"})
	if err != nil {
		t.Fatal(err)
	}
	if s, b := call(a, "POST", "/api/v1/semesters", `{"name":"Fall Term","start":"2026-09-01","end":"2026-12-20"}`, nil); s != 200 {
		t.Fatalf("%d %s", s, b)
	}
	a.Close()
	if _, err := jsonstore.CreateBackup(dir, "test", 20); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "data", "semesters.json")
	if err := os.WriteFile(file, []byte("{ this is not json"), 0o644); err != nil {
		t.Fatal(err)
	}

	a2, err := NewApp(AppOptions{DataDir: dir, Token: "secret"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { a2.Close() })

	if s, b := call(a2, "GET", "/api/v1/semesters", "", nil); s != 200 || !strings.Contains(b, "Fall Term") {
		t.Fatalf("the data should be back: %d %s", s, b)
	}
	s, b := call(a2, "GET", "/api/v1/notices", "", nil)
	if s != 200 || !strings.Contains(b, `"kind":"restored"`) || !strings.Contains(b, "semesters.json") ||
		!strings.Contains(b, "quarantine/") {
		t.Fatalf("notices: %d %s", s, b)
	}
	log, _ := os.ReadFile(a2.flog.path())
	if !strings.Contains(string(log), "repair: a semesters") && !strings.Contains(string(log), "repair: ") {
		t.Fatalf("nothing logged: %q", log)
	}
	if strings.Contains(string(log), "semesters.json") || !strings.Contains(string(log), "a semesters file") {
		t.Fatalf("the file name is in the log: %s", log)
	}
	if s, _ := call(a2, "DELETE", "/api/v1/notices", "", nil); s != 204 {
		t.Fatalf("dismiss: %d", s)
	}
	if _, b := call(a2, "GET", "/api/v1/notices", "", nil); !strings.Contains(b, `"items":[]`) {
		t.Fatalf("still there: %s", b)
	}
}

func TestACleanStartHasNoNotices(t *testing.T) {
	a := newTestApp(t)
	if _, b := call(a, "GET", "/api/v1/notices", "", nil); !strings.Contains(b, `"items":[]`) {
		t.Fatalf("%s", b)
	}
}

// The worst case: damaged, and no backup that works. The user must be told that part starts empty.
func TestDamagedFileWithNoUsableBackupIsReported(t *testing.T) {
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "data"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "data", "semesters.json"), []byte("{ broken"), 0o644); err != nil {
		t.Fatal(err)
	}
	a, err := NewApp(AppOptions{DataDir: dir, Token: "secret"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { a.Close() })
	_, b := call(a, "GET", "/api/v1/notices", "", nil)
	if !strings.Contains(b, `"kind":"quarantined"`) || !strings.Contains(b, "starts empty") || !strings.Contains(b, "quarantine/") {
		t.Fatalf("%s", b)
	}
}
