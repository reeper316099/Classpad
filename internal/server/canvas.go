package server

// Importing a saved Canvas grades page into one class. Canvas wins for scores, points and due dates;
// the user's titles, notes and other fields are left alone, and nothing is ever deleted. The plan is
// worked out again at commit time, so it matches the data as it is then.

import (
	"fmt"
	"math"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/reeper316099/classpad/internal/grades"
	"github.com/reeper316099/classpad/internal/importers"
	"github.com/reeper316099/classpad/internal/jsv"
)

type canvasRequest struct {
	page       *importers.CanvasPage
	classID    string
	useGrading bool // take over Canvas's weights and drop rules
}

type canvasChange struct {
	id    string   // "" for a new assignment
	input *jsv.Obj // the whole new assignment, or the patch
	title string
	notes []string
}

type canvasPlan struct {
	class         *jsv.Obj
	adds, updates []canvasChange
	unchanged     int
	onlyHere      int      // in Classpad but not on the page
	scheme        *jsv.Obj // the grading setup to save, nil to keep the current one
	schemeNote    string
	before, after grades.GradeResult
	warnings      []string
}

// detectClass is the one class whose code or name the course title contains.
func detectClass(course string, classes []*jsv.Obj) string {
	title := " " + importers.NormTitle(course) + " "
	for _, key := range []string{"code", "name"} {
		var found []string
		for _, c := range classes {
			if k := importers.NormTitle(optStr(c, key)); k != "" && strings.Contains(title, " "+k+" ") {
				found = append(found, c.Str("id"))
			}
		}
		if len(found) == 1 {
			return found[0]
		}
	}
	return ""
}

// canvasDue is a due date as wall-clock time: as written when it carries the school's offset,
// otherwise in this computer's time zone.
func canvasDue(s string) string {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		return ""
	}
	if strings.HasSuffix(s, "Z") {
		t = t.Local()
	}
	return t.Format("2006-01-02T15:04")
}

func number(o *jsv.Obj, k string) (float64, bool) {
	if o == nil {
		return 0, false
	}
	f, ok := o.Get(k).(float64)
	return f, ok
}

// scoreOf is the stored score in points out of possible, when it can be said that way.
func scoreOf(a *jsv.Obj, possible float64) (float64, bool) {
	s := a.ObjAt("score")
	if v, ok := number(s, "earned"); ok {
		return v, true
	}
	if v, ok := number(s, "percent"); ok && possible > 0 {
		return v * possible / 100, true
	}
	return 0, false
}

func trimNum(f float64) string {
	return strings.TrimRight(strings.TrimRight(fmt.Sprintf("%.2f", f), "0"), ".")
}

type canvasCategories struct {
	byGroup map[string]string // Canvas group id → category id
}

// canvasScheme is the grading setup the page describes, keeping the class's letter scale and the
// ids of categories that have the same name. It returns nil when the current setup already matches.
func canvasScheme(p *importers.CanvasPage, class, current *jsv.Obj) (*jsv.Obj, canvasCategories) {
	cats := canvasCategories{byGroup: map[string]string{}}
	existing := map[string]*jsv.Obj{}
	for _, c := range current.Arr("categories") {
		if o, ok := c.(*jsv.Obj); ok {
			existing[importers.NormTitle(o.Str("name"))] = o
		}
	}
	mode := "points"
	var list []any
	same := true
	if p.Weighted {
		mode = "category_weights"
		for _, g := range p.Groups {
			c := jsv.O("id", "category-c"+g.ID, "name", g.Name, "weight", g.Weight, "countMode", "pooled")
			old := existing[importers.NormTitle(g.Name)]
			if old != nil {
				c.Set("id", old.Str("id"))
				if m := optStr(old, "countMode"); m != "" {
					c.Set("countMode", m)
				}
			}
			if g.DropLowest > 0 {
				c.Set("dropLowest", float64(g.DropLowest))
			}
			if old == nil {
				same = false
			} else {
				w, _ := number(old, "weight")
				d, _ := number(old, "dropLowest")
				same = same && w == g.Weight && int(d) == g.DropLowest
			}
			cats.byGroup[g.ID] = c.Str("id")
			list = append(list, c)
		}
		same = same && len(list) == len(current.Arr("categories"))
	}
	if same && current.Str("mode") == mode {
		return nil, cats
	}
	s := current.Clone()
	name := optStr(class, "code")
	if name == "" {
		name = class.Str("name")
	}
	s.Set("id", "class-"+class.Str("id")).Set("name", name+" (Canvas)").Set("mode", mode)
	if mode == "category_weights" {
		s.Set("categories", list)
	} else {
		s.Delete("categories")
	}
	return s, cats
}

func (c *Context) planCanvas(r *canvasRequest) (*canvasPlan, error) {
	class := c.Classes.Get(r.classID)
	if class == nil {
		return nil, apiErr(404, "NOT_FOUND", "choose a class for this page")
	}
	p := r.page
	plan := &canvasPlan{class: class}
	current := c.Config.Scheme(class.Str("gradingSchemeId"))

	scheme, cats := canvasScheme(p, class, current)
	if !r.useGrading {
		// keep the setup; only file items under categories that share a name with a Canvas group
		scheme = nil
		cats = canvasCategories{byGroup: map[string]string{}}
		for _, g := range p.Groups {
			for _, x := range current.Arr("categories") {
				if o, ok := x.(*jsv.Obj); ok && importers.NormTitle(o.Str("name")) == importers.NormTitle(g.Name) {
					cats.byGroup[g.ID] = o.Str("id")
				}
			}
		}
	}
	plan.scheme = scheme
	effective := current
	if scheme != nil {
		effective = scheme
		if p.Weighted {
			plan.schemeNote = fmt.Sprintf("Weighted categories from Canvas (%d), with its drop rules", len(p.Groups))
		} else {
			plan.schemeNote = "Total points, as Canvas grades this course"
		}
	}

	var mine []*jsv.Obj
	for _, a := range c.Assignments.List() {
		if a.Str("classId") == r.classID {
			mine = append(mine, a)
		}
	}
	prefix := "canvas:" + p.CourseID + ":"
	byRef, byTitle := map[string]*jsv.Obj{}, map[string][]*jsv.Obj{}
	for _, a := range mine {
		if ref := optStr(a, "importRef"); ref != "" {
			byRef[ref] = a
		}
		k := importers.NormTitle(a.Str("title"))
		byTitle[k] = append(byTitle[k], a)
	}
	used := map[string]bool{}
	found := make([]*jsv.Obj, len(p.Items))
	// ids first, so a title match never takes an assignment that belongs to another Canvas item
	for i, it := range p.Items {
		if a := byRef[prefix+it.ID]; a != nil {
			found[i], used[a.Str("id")] = a, true
		}
	}
	for i, it := range p.Items {
		if found[i] != nil {
			continue
		}
		for _, a := range byTitle[importers.NormTitle(it.Title)] {
			if !used[a.Str("id")] && !strings.HasPrefix(optStr(a, "importRef"), "canvas:") {
				found[i], used[a.Str("id")] = a, true
				break
			}
		}
	}

	now := Now().Local().Format("2006-01-02T15:04")
	after := map[string]*jsv.Obj{}
	for _, a := range mine {
		after[a.Str("id")] = a
	}
	for i, it := range p.Items {
		due := canvasDue(it.DueAt)
		extra := it.Points == 0 && it.Score != nil && *it.Score > 0
		leftOut := it.Excused || it.Omitted
		a := found[i]
		if a == nil {
			status := "complete"
			if !it.Turned && !leftOut && due > now {
				status = "not_started"
			}
			in := jsv.O("classId", r.classID, "title", it.Title, "status", status, "importRef", prefix+it.ID)
			var notes []string
			if due != "" {
				in.Set("due", due)
			}
			if id := cats.byGroup[it.GroupID]; id != "" {
				in.Set("categoryId", id)
			}
			switch {
			case extra:
				in.Set("extraCredit", true).Set("score", jsv.O("earned", *it.Score, "possible", *it.Score))
				notes = append(notes, "extra credit "+trimNum(*it.Score))
			case it.Points > 0:
				in.Set("pointsPossible", it.Points)
				if it.Score != nil {
					in.Set("score", jsv.O("earned", *it.Score))
					notes = append(notes, trimNum(*it.Score)+"/"+trimNum(it.Points))
				} else {
					notes = append(notes, "no score yet, "+trimNum(it.Points)+" points")
				}
			}
			if leftOut {
				in.Set("excused", true)
				notes = append(notes, "not counted")
			}
			plan.adds = append(plan.adds, canvasChange{input: in, title: it.Title, notes: notes})
			after["new:"+it.ID] = in.Clone().Set("id", "new:"+it.ID)
			continue
		}

		patch := jsv.NewObj()
		var notes []string
		possible, _ := number(a, "pointsPossible")
		if it.Points > 0 && it.Points != possible {
			patch.Set("pointsPossible", it.Points)
			if possible > 0 {
				notes = append(notes, "points "+trimNum(possible)+" → "+trimNum(it.Points))
			} else {
				notes = append(notes, "points "+trimNum(it.Points))
			}
			possible = it.Points
		}
		if it.Score != nil && (it.Points > 0 || extra) {
			old, has := scoreOf(a, possible)
			if !has || math.Abs(old-*it.Score) > 0.005 {
				score := jsv.O("earned", *it.Score)
				if extra {
					score.Set("possible", *it.Score)
					patch.Set("extraCredit", true)
				}
				patch.Set("score", score)
				patch.Set("status", "complete")
				if has {
					notes = append(notes, "score "+trimNum(old)+" → "+trimNum(*it.Score))
				} else {
					notes = append(notes, "new score "+trimNum(*it.Score))
				}
			}
		}
		if due != "" && !strings.HasPrefix(optStr(a, "due"), due) {
			// a date without a time is left as it is when the day agrees
			if optStr(a, "due") != due[:10] {
				patch.Set("due", due)
				notes = append(notes, "due "+strings.Replace(due, "T", " ", 1))
			}
		}
		if id := cats.byGroup[it.GroupID]; id != "" && id != optStr(a, "categoryId") {
			patch.Set("categoryId", id)
			notes = append(notes, "category")
		}
		if leftOut && !a.Bool("excused") {
			patch.Set("excused", true)
			notes = append(notes, "not counted")
		}
		if optStr(a, "importRef") == "" {
			patch.Set("importRef", prefix+it.ID)
		}
		next := a.Clone()
		for _, k := range patch.Keys() {
			next.Set(k, patch.Get(k))
		}
		after[a.Str("id")] = next
		if len(notes) == 0 {
			plan.unchanged++
			if patch.Len() == 0 {
				continue
			}
		}
		plan.updates = append(plan.updates, canvasChange{id: a.Str("id"), input: patch, title: a.Str("title"), notes: notes})
	}
	plan.onlyHere = len(mine) - len(used)

	// grades as they are and as they would be
	plan.before = c.gradeOf(class, c.Grading.itemsByClass())
	keys := make([]string, 0, len(after))
	for k := range after {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	items := make([]grades.GradeItem, 0, len(keys))
	for _, k := range keys {
		items = append(items, ToGradeItem(after[k]))
	}
	plan.after = grades.ComputeGrade(ToEngineScheme(effective, class), items)

	if p.Hidden > 0 {
		plan.warnings = append(plan.warnings, fmt.Sprintf("%d assignment(s) are not shown in the grade table and were left out", p.Hidden))
	}
	if slices.ContainsFunc(p.Groups, func(g importers.CanvasGroup) bool { return g.DropHighest > 0 || (g.NeverDrop > 0 && g.DropLowest > 0) }) {
		plan.warnings = append(plan.warnings, `Canvas has "drop highest" or "never drop" rules that Classpad can't copy, so grades may differ slightly`)
	}
	switch mode := effective.Str("mode"); mode {
	case "category_weights":
		ids := map[string]bool{}
		for _, x := range effective.Arr("categories") {
			if o, ok := x.(*jsv.Obj); ok {
				ids[o.Str("id")] = true
			}
		}
		n := 0
		for _, a := range after {
			if !ids[optStr(a, "categoryId")] {
				n++
			}
		}
		if n > 0 {
			plan.warnings = append(plan.warnings, fmt.Sprintf("%d assignment(s) will have no category and won't count until you choose one", n))
		}
	case "assignment_weights":
		if len(plan.adds) > 0 {
			plan.warnings = append(plan.warnings, "This class weights each assignment, so new ones won't count until they have a weight")
		}
	}
	return plan, nil
}

func gradeJSON(g grades.GradeResult) any {
	if g.Status != "graded" || g.PercentRounded == nil {
		return nil
	}
	o := jsv.O("percent", g.PercentRounded.Float64())
	if g.Letter != nil {
		o.Set("letter", *g.Letter)
	}
	return o
}

func changesJSON(list []canvasChange) []any {
	out := []any{}
	for _, x := range list {
		if len(x.notes) > 0 {
			out = append(out, jsv.O("title", x.title, "detail", strings.Join(x.notes, ", ")))
		}
	}
	return out
}

// canvasSummary is the "canvas" part of a preview.
func (c *Context) canvasSummary(r *canvasRequest) (*jsv.Obj, error) {
	out := jsv.O("course", r.page.Course, "classId", r.classID, "useGrading", r.useGrading)
	if r.classID == "" {
		return out, nil
	}
	plan, err := c.planCanvas(r)
	if err != nil {
		return nil, err
	}
	warnings := []any{}
	for _, w := range plan.warnings {
		warnings = append(warnings, w)
	}
	return out.Set("add", changesJSON(plan.adds)).Set("update", changesJSON(plan.updates)).
		Set("unchanged", float64(plan.unchanged)).Set("onlyInClasspad", float64(plan.onlyHere)).
		Set("grading", plan.schemeNote).Set("before", gradeJSON(plan.before)).Set("after", gradeJSON(plan.after)).
		Set("warnings", warnings), nil
}

func (s *ImportService) commitCanvas(r *canvasRequest, m manifest) error {
	plan, err := s.ctx.planCanvas(r)
	if err != nil {
		return err
	}
	for _, w := range plan.warnings {
		m.warn(w)
	}
	if plan.scheme != nil {
		id := plan.scheme.Str("id")
		list := []any{}
		var previous *jsv.Obj
		for _, x := range s.ctx.Config.Schemes() {
			if o, ok := x.(*jsv.Obj); ok && o.Str("id") == id {
				previous = o
				list = append(list, plan.scheme)
				continue
			}
			list = append(list, x)
		}
		if previous == nil {
			list = append(list, plan.scheme)
		}
		// recorded before writing, so a half-finished import can still be undone
		saved := jsv.O("id", id)
		if previous != nil {
			saved.Set("previous", deepClone(previous))
		}
		m.o.Set("scheme", saved)
		if _, err := s.ctx.Config.PutSchemes(list); err != nil {
			return err
		}
		if plan.class.Str("gradingSchemeId") != id {
			if err := s.touch("classes", r.classID, jsv.O("gradingSchemeId", id), m); err != nil {
				return err
			}
		}
	}
	for _, x := range plan.adds {
		e, err := s.ctx.Assignments.Create(x.input)
		if err != nil {
			return err
		}
		m.addCreated("assignments", e.Str("id"))
	}
	for _, x := range plan.updates {
		if err := s.touch("assignments", x.id, x.input, m); err != nil {
			return err
		}
	}
	return nil
}

// undoScheme puts back the grading setup an import replaced, or removes the one it added when no
// class uses it any more. Other setups are not touched.
func (s *ImportService) undoScheme(saved *jsv.Obj) error {
	id := saved.Str("id")
	previous := saved.ObjAt("previous")
	if previous == nil {
		for _, c := range s.ctx.Classes.List() {
			if c.Str("gradingSchemeId") == id {
				return nil
			}
		}
	}
	list := []any{}
	for _, x := range s.ctx.Config.Schemes() {
		if o, ok := x.(*jsv.Obj); ok && o.Str("id") == id {
			if previous != nil {
				list = append(list, previous)
			}
			continue
		}
		list = append(list, x)
	}
	_, err := s.ctx.Config.PutSchemes(list)
	return err
}
