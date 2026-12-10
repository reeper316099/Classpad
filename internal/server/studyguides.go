package server

import (
	"bytes"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"github.com/reeper316099/classpad/internal/jsv"
	. "github.com/reeper316099/classpad/internal/schema"
)

// Study guides are PDF or single-file HTML documents kept with a class. They are ordinary
// attachments (content-addressed files); the class lists their ids in studyGuideIds.

var reAttachmentHash = regexp.MustCompile(`attachment://([0-9a-f]{64})\.[a-z0-9]{1,8}`)

// checkStudyGuide accepts only real PDF or HTML files and returns the normalised extension.
func checkStudyGuide(filename string, data []byte) (string, error) {
	ext := ExtOf(filename)
	head := data
	if len(head) > 4096 {
		head = head[:4096]
	}
	switch ext {
	case "pdf":
		if !bytes.Contains(head[:min(len(head), 1024)], []byte("%PDF-")) {
			return "", apiErr(400, "BAD_STUDY_GUIDE", "that file is not a PDF")
		}
		return "pdf", nil
	case "html", "htm":
		if bytes.IndexByte(head, 0) >= 0 || !utf8.Valid(head[:utf8Boundary(head)]) || bytes.IndexByte(head, '<') < 0 {
			return "", apiErr(400, "BAD_STUDY_GUIDE", "that file is not an HTML page")
		}
		return ext, nil
	}
	return "", apiErr(400, "BAD_STUDY_GUIDE", "study guides must be PDF or HTML files")
}

// utf8Boundary trims a cut-off multi-byte character from the end of a sample.
func utf8Boundary(b []byte) int {
	n := len(b)
	for i := 1; i <= 3 && i <= n; i++ {
		if utf8.RuneStart(b[n-i]) {
			if !utf8.FullRune(b[n-i:]) {
				return n - i
			}
			break
		}
	}
	return n
}

// attachmentReferenced reports whether anything still points at the attachment.
func (a *App) attachmentReferenced(att *jsv.Obj) bool {
	id, hash := att.Str("id"), att.Str("hash")
	for _, c := range a.Ctx.Classes.List() {
		if optStr(c, "syllabusAttachmentId") == id {
			return true
		}
		for _, g := range c.Strings("studyGuideIds") {
			if g == id {
				return true
			}
		}
	}
	for _, x := range a.Ctx.Assignments.List() {
		for _, g := range x.Strings("attachmentIds") {
			if g == id {
				return true
			}
		}
	}
	for _, n := range a.Ctx.Notes.List() {
		if strings.Contains(n.Str("markdown"), hash) {
			return true
		}
	}
	return false
}

type storageFile struct {
	att    *jsv.Obj
	source string
	shared bool
}

// classStorage lists every file a class uses and the size of its note text.
func (a *App) classStorage(classID string) (files []storageFile, noteBytes int, err error) {
	c := a.Ctx.Classes.Get(classID)
	if c == nil {
		return nil, 0, notFound("class", classID)
	}
	byID, byHash := map[string]*jsv.Obj{}, map[string]*jsv.Obj{}
	for _, x := range a.Ctx.Attachments.List() {
		byID[x.Str("id")], byHash[x.Str("hash")] = x, x
	}
	seen := map[string]bool{}
	add := func(x *jsv.Obj, source string) {
		if x == nil || seen[x.Str("id")] {
			return
		}
		seen[x.Str("id")] = true
		files = append(files, storageFile{att: x, source: source})
	}
	add(byID[optStr(c, "syllabusAttachmentId")], "syllabus")
	for _, g := range c.Strings("studyGuideIds") {
		add(byID[g], "study-guide")
	}
	for _, x := range a.Ctx.Assignments.List() {
		if x.Str("classId") == classID {
			for _, g := range x.Strings("attachmentIds") {
				add(byID[g], "assignment")
			}
		}
	}
	for _, n := range a.Ctx.Notes.List() {
		if optStr(n, "classId") != classID {
			continue
		}
		md := n.Str("markdown")
		noteBytes += len(md)
		for _, m := range reAttachmentHash.FindAllStringSubmatch(md, -1) {
			add(byHash[m[1]], "note")
		}
	}
	// a file also used by another class is counted in full for each, and flagged
	use := map[string]int{}
	for _, o := range a.Ctx.Classes.List() {
		if o.Str("id") == classID {
			continue
		}
		if x := optStr(o, "syllabusAttachmentId"); x != "" {
			use[x]++
		}
		for _, g := range o.Strings("studyGuideIds") {
			use[g]++
		}
	}
	for _, x := range a.Ctx.Assignments.List() {
		if x.Str("classId") != classID {
			for _, g := range x.Strings("attachmentIds") {
				use[g]++
			}
		}
	}
	for _, n := range a.Ctx.Notes.List() {
		if optStr(n, "classId") != classID {
			for _, m := range reAttachmentHash.FindAllStringSubmatch(n.Str("markdown"), -1) {
				if x := byHash[m[1]]; x != nil {
					use[x.Str("id")]++
				}
			}
		}
	}
	for i := range files {
		files[i].shared = use[files[i].att.Str("id")] > 0
	}
	sort.SliceStable(files, func(i, j int) bool { return files[i].att.Num("size") > files[j].att.Num("size") })
	return files, noteBytes, nil
}

func (a *App) registerStudyGuides() {
	ctx := a.Ctx
	upload := Obj(F("filename", String().Min(1).Max(255)), F("dataBase64", String().Min(1)))

	a.add("POST", "/classes/:id/study-guides", func(q *request) (any, error) {
		id, err := q.paramID()
		if err != nil {
			return nil, err
		}
		c := ctx.Classes.Get(id)
		if c == nil {
			return nil, notFound("class", id)
		}
		b, err := parse(upload, q.body)
		if err != nil {
			return nil, err
		}
		data := unb64(b.Str("dataBase64"))
		if _, err := checkStudyGuide(b.Str("filename"), data); err != nil {
			return nil, err
		}
		rec, _, err := a.atts.Add(b.Str("filename"), data)
		if err != nil {
			return nil, err
		}
		ids := []any{}
		for _, g := range c.Strings("studyGuideIds") {
			if g == rec.Str("id") {
				return rec, nil // already on this class
			}
			ids = append(ids, g)
		}
		ids = append(ids, rec.Str("id"))
		if _, err := ctx.Classes.Update(id, jsv.O("studyGuideIds", ids)); err != nil {
			return nil, err
		}
		return rec, nil
	})

	a.add("DELETE", "/classes/:id/study-guides/:attId", func(q *request) (any, error) {
		id, err := q.paramID()
		if err != nil {
			return nil, err
		}
		c := ctx.Classes.Get(id)
		if c == nil {
			return nil, notFound("class", id)
		}
		attID := q.params["attId"]
		keep, had := []any{}, false
		for _, g := range c.Strings("studyGuideIds") {
			if g == attID {
				had = true
			} else {
				keep = append(keep, g)
			}
		}
		if !had {
			return nil, notFound("study guide", attID)
		}
		if _, err := ctx.Classes.Update(id, jsv.O("studyGuideIds", keep)); err != nil {
			return nil, err
		}
		if att := ctx.Attachments.Get(attID); att != nil && !a.attachmentReferenced(att) {
			if err := a.atts.Remove(att); err != nil {
				return nil, err
			}
		}
		return jsv.Undefined, nil
	})

	a.add("GET", "/classes/:id/storage", func(q *request) (any, error) {
		id, err := q.paramID()
		if err != nil {
			return nil, err
		}
		files, noteBytes, err := a.classStorage(id)
		if err != nil {
			return nil, err
		}
		list := make([]any, 0, len(files))
		by := map[string]float64{}
		var total float64
		for _, f := range files {
			size := f.att.Num("size")
			total += size
			by[f.source] += size
			list = append(list, jsv.O("id", f.att.Str("id"), "filename", f.att.Str("filename"),
				"size", size, "source", f.source, "shared", f.shared))
		}
		return jsv.O("files", list, "fileBytes", total, "noteTextBytes", float64(noteBytes),
			"totalBytes", total+float64(noteBytes),
			"bySource", jsv.O("syllabus", by["syllabus"], "study-guide", by["study-guide"],
				"assignment", by["assignment"], "note", by["note"])), nil
	})
}
