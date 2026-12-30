package server

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"testing"

	"github.com/reeper316099/classpad/internal/importers"
)

func canvasFixture(t *testing.T) string {
	t.Helper()
	b, err := os.ReadFile("../../fixtures/synthetic/canvas-grades.html")
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func must(t *testing.T, a *App, method, path string, body any) map[string]any {
	t.Helper()
	text := ""
	if body != nil {
		b, _ := json.Marshal(body)
		text = string(b)
	}
	status, out := call(a, method, path, text, nil)
	if status >= 300 {
		t.Fatalf("%s %s: %d %s", method, path, status, out)
	}
	var v map[string]any
	_ = json.Unmarshal([]byte(out), &v)
	return v
}

func TestParseCanvas(t *testing.T) {
	p, err := importers.ParseCanvas(canvasFixture(t))
	if err != nil {
		t.Fatal(err)
	}
	if p.Course != "DEMO 101-001 Fall 2026 Intro to Examples" || p.CourseID != "777" || !p.Weighted {
		t.Errorf("page: %q %q %v", p.Course, p.CourseID, p.Weighted)
	}
	if len(p.Groups) != 2 || p.Groups[0].Name != "Homework" || p.Groups[0].DropLowest != 1 || p.Groups[1].Weight != 60 {
		t.Errorf("groups: %+v", p.Groups)
	}
	if len(p.Items) != 5 || p.Items[1].Title != "Reading check 2 & recap" || p.Items[2].Score != nil {
		t.Errorf("items: %+v", p.Items)
	}
	for _, bad := range []string{"", "<html><body>not canvas</body></html>", `{"assignment_groups":[}`, `"assignment_groups":[{"id":"1","assignments":[]}]`} {
		if _, err := importers.ParseCanvas(bad); err == nil {
			t.Errorf("%q should be refused", bad)
		}
	}
}

func TestCanvasImport(t *testing.T) {
	a := newTestApp(t)
	page := canvasFixture(t)
	sem := must(t, a, "POST", "/api/v1/semesters", map[string]any{"name": "Term", "isCurrent": true})
	cls := must(t, a, "POST", "/api/v1/classes", map[string]any{"name": "Examples", "code": "DEMO 101", "semesterId": sem["id"]})
	id := cls["id"].(string)
	// typed in by hand before the first import: matched by title, not duplicated
	mine := must(t, a, "POST", "/api/v1/assignments", map[string]any{"classId": id, "title": "midterm", "pointsPossible": 100, "quickNotes": "keep me"})
	before, _ := json.Marshal(a.Ctx.Config.Schemes())

	preview := func() (map[string]any, map[string]any) {
		p := must(t, a, "POST", "/api/v1/import/preview", map[string]any{"kind": "canvas", "text": page})
		return p, p["canvas"].(map[string]any)
	}
	p, c := preview()
	if c["classId"] != id || len(c["add"].([]any)) != 4 || len(c["update"].([]any)) != 1 {
		t.Fatalf("preview: %v", c)
	}
	// Homework drops the 6/10 → 90% × 40; Exams (88 + 2 extra)/100 × 60
	after := c["after"].(map[string]any)
	if after["percent"] != 90.0 {
		t.Errorf("projected grade: %v", after)
	}
	if raw, _ := json.Marshal(p); strings.Contains(string(raw), "Sam Sample") {
		t.Error("the student's name must not be read out of the page")
	}

	done := must(t, a, "POST", "/api/v1/import/commit", map[string]any{"previewId": p["previewId"]})
	got := a.Ctx.Assignments.Get(mine["id"].(string))
	if got.Str("title") != "midterm" || got.Str("quickNotes") != "keep me" || got.Str("due") != "2026-10-02T14:00" {
		t.Errorf("hand-typed assignment: %v %v %v", got.Str("title"), got.Str("quickNotes"), got.Str("due"))
	}
	if n := len(a.Ctx.Assignments.List()); n != 5 {
		t.Errorf("assignments: %d", n)
	}
	for _, x := range a.Ctx.Assignments.List() {
		if x.Str("title") == "Reading check 3" && x.Str("status") != "not_started" {
			t.Errorf("a future unsubmitted item should still be open: %s", x.Str("status"))
		}
	}
	grade := must(t, a, "GET", "/api/v1/grades/class/"+id, nil)["grade"].(map[string]any)
	if fmt.Sprint(grade["percentRounded"]) != "90" {
		t.Errorf("grade after import: %v", grade["percentRounded"])
	}

	// importing the same page again changes nothing
	_, c = preview()
	if len(c["add"].([]any)) != 0 || len(c["update"].([]any)) != 0 || c["unchanged"] != 5.0 || c["grading"] != "" {
		t.Errorf("second import: %v", c)
	}

	// a regraded score comes through, and only that
	page = strings.Replace(page, `"score":6.0`, `"score":10.0`, 1)
	_, c = preview()
	up := c["update"].([]any)
	if len(up) != 1 || up[0].(map[string]any)["detail"] != "score 6 → 10" {
		t.Errorf("regrade: %v", up)
	}

	must(t, a, "POST", "/api/v1/import/undo/"+done["importId"].(string), nil)
	if n := len(a.Ctx.Assignments.List()); n != 1 {
		t.Errorf("after undo: %d assignments", n)
	}
	if s := a.Ctx.Classes.Get(id).Str("gradingSchemeId"); s != "default" {
		t.Errorf("after undo: scheme %s", s)
	}
	if now, _ := json.Marshal(a.Ctx.Config.Schemes()); string(now) != string(before) {
		t.Errorf("after undo, schemes differ: %s", now)
	}
}

func TestCanvasNeedsAClass(t *testing.T) {
	a := newTestApp(t)
	p := must(t, a, "POST", "/api/v1/import/preview", map[string]any{"kind": "canvas", "text": canvasFixture(t)})
	if c := p["canvas"].(map[string]any); c["classId"] != "" {
		t.Fatalf("no class to detect: %v", c)
	}
	body, _ := json.Marshal(map[string]any{"previewId": p["previewId"]})
	if s, out := call(a, "POST", "/api/v1/import/commit", string(body), nil); s != 422 {
		t.Errorf("commit without a class: %d %s", s, out)
	}
}
