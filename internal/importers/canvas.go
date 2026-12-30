package importers

// Canvas LMS "Grades" pages, saved from a browser. The page carries the assignment groups (weights,
// drop rules, points, due dates) and the student's scores as JSON in its ENV script; titles and group
// names come from the grade table. The page also holds the student's name, which is never read out.

import (
	"encoding/json"
	"errors"
	"html"
	"regexp"
	"strings"
)

// CanvasGroup is one assignment group of a course.
type CanvasGroup struct {
	ID          string
	Name        string
	Weight      float64
	DropLowest  int
	DropHighest int
	NeverDrop   int // how many assignments the group protects from dropping
}

// CanvasItem is one assignment with the student's result.
type CanvasItem struct {
	ID      string
	GroupID string
	Title   string
	Points  float64
	DueAt   string // RFC 3339, or ""
	Score   *float64
	Excused bool
	Omitted bool // left out of the final grade
	Turned  bool // submitted or graded
}

// CanvasPage is what a grades page says about one course.
type CanvasPage struct {
	Course   string // the course as the page names it
	CourseID string
	Weighted bool // grade is weighted by assignment group
	Groups   []CanvasGroup
	Items    []CanvasItem
	Hidden   int // assignments the page lists no row for
}

// ErrNotCanvas means the file is not a saved Canvas grades page.
var ErrNotCanvas = errors.New("this doesn't look like a saved Canvas Grades page. In Canvas, open the course, " +
	"choose Grades, then save that page (Cmd+S or Ctrl+S) as HTML and import that file")

// flexID accepts an id written as a string or a number.
type flexID string

func (f *flexID) UnmarshalJSON(b []byte) error {
	*f = flexID(strings.Trim(string(b), `"`))
	return nil
}

var (
	reCanvasRow      = regexp.MustCompile(`(?i)<tr\b[^>]*\bid="submission_(\d+)"[^>]*>`)
	reCanvasTitle    = regexp.MustCompile(`(?is)<th\b[^>]*\bclass="[^"]*\btitle\b[^"]*"[^>]*>.*?<a\b[^>]*>(.*?)</a>`)
	reCanvasContext  = regexp.MustCompile(`(?is)<div\b[^>]*\bclass="[^"]*\bcontext\b[^"]*"[^>]*>(.*?)</div>`)
	reCanvasPage     = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	reCanvasCourse   = regexp.MustCompile(`/courses/(\d+)/`)
	reCanvasWeighted = regexp.MustCompile(`"group_weighting_scheme":\s*"percent"`)
	reTag            = regexp.MustCompile(`(?s)<[^>]*>`)
)

func htmlText(s string) string {
	return strings.Join(strings.Fields(html.UnescapeString(reTag.ReplaceAllString(s, " "))), " ")
}

// envArray decodes the first `"key": [...]` in the page that fits out.
func envArray[T any](page, key string) []T {
	marker := `"` + key + `":`
	for rest := page; ; {
		i := strings.Index(rest, marker)
		if i < 0 {
			return nil
		}
		rest = rest[i+len(marker):]
		var out []T
		if json.NewDecoder(strings.NewReader(rest)).Decode(&out) == nil && len(out) > 0 {
			return out
		}
	}
}

// ParseCanvas reads a saved grades page.
func ParseCanvas(page string) (*CanvasPage, error) {
	type rawGroup struct {
		ID     flexID  `json:"id"`
		Weight float64 `json:"group_weight"`
		Rules  struct {
			DropLowest  int      `json:"drop_lowest"`
			DropHighest int      `json:"drop_highest"`
			NeverDrop   []flexID `json:"never_drop"`
		} `json:"rules"`
		Assignments []struct {
			ID     flexID   `json:"id"`
			Points *float64 `json:"points_possible"`
			DueAt  *string  `json:"due_at"`
			Omit   bool     `json:"omit_from_final_grade"`
		} `json:"assignments"`
	}
	type rawSubmission struct {
		ID      flexID   `json:"assignment_id"`
		Score   *float64 `json:"score"`
		Excused bool     `json:"excused"`
		State   string   `json:"workflow_state"`
		URL     string   `json:"assignment_url"`
	}
	groups := envArray[rawGroup](page, "assignment_groups")
	if groups == nil {
		return nil, ErrNotCanvas
	}

	out := &CanvasPage{Weighted: reCanvasWeighted.MatchString(page)}
	if m := reCanvasPage.FindStringSubmatch(page); m != nil {
		// "Grades for <student>: <course>": keep only the course
		if _, course, ok := strings.Cut(htmlText(m[1]), ": "); ok {
			out.Course = course
		}
	}

	subs := map[flexID]rawSubmission{}
	for _, s := range envArray[rawSubmission](page, "submissions") {
		subs[s.ID] = s
		if m := reCanvasCourse.FindStringSubmatch(s.URL); m != nil && out.CourseID == "" {
			out.CourseID = m[1]
		}
	}

	type row struct{ title, group string }
	rows := map[string]row{}
	starts := reCanvasRow.FindAllStringSubmatchIndex(page, -1)
	for i, at := range starts {
		end := len(page)
		if i+1 < len(starts) {
			end = starts[i+1][0]
		}
		seg := page[at[1]:end]
		var r row
		if m := reCanvasTitle.FindStringSubmatch(seg); m != nil {
			r.title = htmlText(m[1])
		}
		if m := reCanvasContext.FindStringSubmatch(seg); m != nil {
			r.group = htmlText(m[1])
		}
		if r.title != "" {
			rows[page[at[2]:at[3]]] = r
		}
	}

	for _, g := range groups {
		name := ""
		for _, a := range g.Assignments {
			r, ok := rows[string(a.ID)]
			if !ok {
				out.Hidden++
				continue
			}
			if name == "" {
				name = r.group
			}
			s := subs[a.ID]
			item := CanvasItem{ID: string(a.ID), GroupID: string(g.ID), Title: r.title, Score: s.Score,
				Excused: s.Excused, Omitted: a.Omit,
				Turned: s.Score != nil || s.State == "submitted" || s.State == "graded" || s.State == "pending_review"}
			if a.Points != nil && *a.Points > 0 {
				item.Points = *a.Points
			}
			if a.DueAt != nil {
				item.DueAt = *a.DueAt
			}
			out.Items = append(out.Items, item)
		}
		if name != "" {
			out.Groups = append(out.Groups, CanvasGroup{ID: string(g.ID), Name: name, Weight: g.Weight,
				DropLowest: g.Rules.DropLowest, DropHighest: g.Rules.DropHighest, NeverDrop: len(g.Rules.NeverDrop)})
		}
	}
	if len(out.Items) == 0 {
		return nil, ErrNotCanvas
	}
	return out, nil
}
