package server

import (
	"fmt"
	"path"
	"strings"
	"sync"
	"time"

	"github.com/reeper316099/classpad/internal/jsonstore"
	"github.com/reeper316099/classpad/internal/jsv"
)

// A notice tells the user that Classpad changed something about their data without being asked:
// a damaged file it repaired from a backup, a damaged file it had to set aside, or a hand edit it
// refused. Repairs used to be silent, so a restore could quietly drop recent edits.
//
// Notices are kept in memory for the life of the program (they are about this run) and stay until
// the user dismisses them. The store reports startup repairs before the rest of the app exists, so
// the listener is attached as soon as the store opens.

const (
	NoticeRestored    = "restored"     // a damaged file was replaced with the newest backup
	NoticeQuarantined = "quarantined"  // a damaged file was set aside and could not be restored
	NoticeEditRefused = "edit-refused" // a hand edit failed validation and was ignored
	maxNotices        = 50
)

type Notice struct {
	ID      string
	Kind    string
	File    string // path inside the data folder
	Message string // a sentence for the user
	Where   string // where the damaged copy was put, when it was kept
	At      time.Time
}

type Notices struct {
	mu    sync.Mutex
	list  []Notice
	seq   int
	onAdd func(Notice)
	nowFn func() time.Time
}

func NewNotices() *Notices { return &Notices{nowFn: time.Now} }

// OnAdd sets a function called for every notice, including those already recorded.
func (n *Notices) OnAdd(fn func(Notice)) {
	n.mu.Lock()
	n.onAdd = fn
	existing := append([]Notice{}, n.list...)
	n.mu.Unlock()
	for _, x := range existing {
		fn(x)
	}
}

func (n *Notices) List() []Notice {
	n.mu.Lock()
	defer n.mu.Unlock()
	return append([]Notice{}, n.list...)
}

func (n *Notices) Dismiss() {
	n.mu.Lock()
	n.list = nil
	n.mu.Unlock()
}

// add records a notice. A repeat of the same thing (same kind, file and text) is not shown twice.
func (n *Notices) add(x Notice) {
	n.mu.Lock()
	for _, e := range n.list {
		if e.Kind == x.Kind && e.File == x.File && e.Message == x.Message {
			n.mu.Unlock()
			return
		}
	}
	n.seq++
	x.ID = fmt.Sprintf("n%d", n.seq)
	x.At = n.nowFn()
	n.list = append(n.list, x)
	if len(n.list) > maxNotices {
		n.list = n.list[len(n.list)-maxNotices:]
	}
	fn := n.onAdd
	n.mu.Unlock()
	if fn != nil {
		fn(x)
	}
}

// Handle turns a store event into a notice. The store reports a damaged file as "quarantined" and,
// when it then finds a good backup, "restored"; the second one replaces the first.
func (n *Notices) Handle(e jsonstore.Event) {
	switch e.Kind {
	case jsonstore.EventQuarantined:
		n.add(Notice{
			Kind: NoticeQuarantined, File: e.Rel, Where: e.To,
			Message: fmt.Sprintf("%s was damaged and has been set aside. No backup of it could be used, so that part of Classpad starts empty.", friendlyFile(e.Rel)),
		})
	case jsonstore.EventRestored:
		n.replace(e.Rel, Notice{
			Kind: NoticeRestored, File: e.Rel,
			Message: fmt.Sprintf("%s was damaged, so Classpad restored it from its newest backup. Changes made after that backup are not in it.", friendlyFile(e.Rel)),
		})
	case jsonstore.EventInvalidEdit:
		msg := fmt.Sprintf("Your edit to %s was ignored because it is not valid", friendlyFile(e.Rel))
		if e.Line > 0 {
			msg += fmt.Sprintf(" (line %d)", e.Line)
		}
		if e.Message != "" {
			msg += ": " + strings.TrimRight(e.Message, ". ")
		}
		n.add(Notice{Kind: NoticeEditRefused, File: e.Rel, Message: msg + "."})
	}
}

// replace swaps the "set aside" notice for the same file for this one, keeping where the copy went.
func (n *Notices) replace(rel string, x Notice) {
	n.mu.Lock()
	for i, e := range n.list {
		if e.Kind == NoticeQuarantined && e.File == rel {
			x.Where = e.Where
			n.list = append(n.list[:i], n.list[i+1:]...)
			break
		}
	}
	n.mu.Unlock()
	n.add(x)
}

// friendlyFile names a data file the way a person would: the file name, quoted.
func friendlyFile(rel string) string {
	return "“" + path.Base(strings.ReplaceAll(rel, `\`, "/")) + "”"
}

// logLine is what goes in the log file: what happened and the kind of file, never a file's name
// (a note's file name is its title).
func (x Notice) logLine() string {
	parts := strings.Split(strings.Trim(strings.ReplaceAll(x.File, `\`, "/"), "/"), "/")
	if len(parts) > 1 && parts[0] == "data" {
		parts = parts[1:]
	}
	// a file inside a folder is named by the folder ("notes", "classes"); a file on its own is one of
	// the app's fixed collections ("semesters.json"), named without its extension
	kind := "a data"
	switch {
	case len(parts) > 1:
		kind = "a " + parts[0]
	case len(parts) == 1 && parts[0] != "":
		kind = "a " + strings.TrimSuffix(parts[0], path.Ext(parts[0]))
	}
	kind += " file"
	switch x.Kind {
	case NoticeRestored:
		return "repair: " + kind + " was damaged and restored from backup"
	case NoticeQuarantined:
		return "repair: " + kind + " was damaged and set aside, no usable backup"
	default:
		return "repair: a hand edit to " + kind + " was refused"
	}
}

func (a *App) registerNotices() {
	ctx := a.Ctx
	a.add("GET", "/notices", func(q *request) (any, error) {
		items := []any{}
		for _, x := range ctx.Notices.List() {
			items = append(items, jsv.O("id", x.ID, "kind", x.Kind, "file", x.File, "message", x.Message,
				"where", x.Where, "at", x.At.UTC().Format(time.RFC3339)))
		}
		return jsv.O("items", items), nil
	})
	a.add("DELETE", "/notices", func(q *request) (any, error) {
		ctx.Notices.Dismiss()
		return jsv.Undefined, nil
	})
}
