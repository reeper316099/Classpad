package server

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/reeper316099/classpad/internal/jsv"
	. "github.com/reeper316099/classpad/internal/schema"
)

// The log file lives in the data folder (logs/classpad.log) and stays there: nothing in Classpad sends
// it anywhere. It records what went wrong (an error message, which request failed, a crash's
// location), never what you wrote: no note text, grades or file contents are passed to it.
const (
	logDirName   = "logs"
	logFileName  = "classpad.log"
	logMaxBytes  = 512 * 1024 // rotate when the file grows past this
	logKeepFiles = 3          // classpad.log plus .1 and .2
	logMaxLine   = 4000       // longest single message kept
)

type fileLog struct {
	mu  sync.Mutex
	dir string
}

func (l *fileLog) path() string { return filepath.Join(l.dir, logDirName, logFileName) }

// write appends one entry. Newlines inside a message are indented so one entry stays one block.
func (l *fileLog) write(level, msg string) error {
	if l == nil || l.dir == "" {
		return nil
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(msg) > logMaxLine {
		msg = msg[:logMaxLine] + " …(cut)"
	}
	msg = strings.ReplaceAll(strings.TrimRight(msg, "\n"), "\n", "\n    ")
	if err := os.MkdirAll(filepath.Dir(l.path()), 0o755); err != nil {
		return err
	}
	l.rotate()
	f, err := os.OpenFile(l.path(), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = fmt.Fprintf(f, "%s %-5s %s\n", time.Now().UTC().Format(time.RFC3339), strings.ToUpper(level), msg)
	return err
}

// rotate moves classpad.log to .1 (and .1 to .2) once it is too big; the oldest is dropped.
func (l *fileLog) rotate() {
	st, err := os.Stat(l.path())
	if err != nil || st.Size() < logMaxBytes {
		return
	}
	for i := logKeepFiles - 1; i >= 1; i-- {
		from := l.path()
		if i > 1 {
			from = fmt.Sprintf("%s.%d", l.path(), i-1)
		}
		_ = os.Rename(from, fmt.Sprintf("%s.%d", l.path(), i))
	}
}

func (a *App) registerLog() {
	body := Obj(F("level", Enum("error", "warn", "info")), F("message", String().Min(1).Max(20000)))
	a.add("POST", "/log", func(q *request) (any, error) {
		b, err := parse(body, q.body)
		if err != nil {
			return nil, err
		}
		_ = a.flog.write("web-"+b.Str("level"), b.Str("message"))
		return jsv.Undefined, nil
	})
	a.add("GET", "/log/info", func(q *request) (any, error) {
		size := int64(0)
		if st, err := os.Stat(a.flog.path()); err == nil {
			size = st.Size()
		}
		return jsv.O("path", a.flog.path(), "bytes", float64(size)), nil
	})
}
