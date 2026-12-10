package server

import "testing"

func TestCheckStudyGuide(t *testing.T) {
	ok := []struct{ name, body, ext string }{
		{"Unit 1.pdf", "%PDF-1.7\n...", "pdf"},
		{"Guide.HTML", "<!doctype html><html></html>", "html"},
		{"old.htm", "<p>é</p>", "htm"},
	}
	for _, c := range ok {
		if ext, err := checkStudyGuide(c.name, []byte(c.body)); err != nil || ext != c.ext {
			t.Errorf("%s: got %q, %v", c.name, ext, err)
		}
	}
	bad := []struct{ name, body string }{
		{"fake.pdf", "just text"},
		{"binary.html", "<a>\x00\x01"},
		{"plain.html", "no markup at all"},
		{"notes.docx", "<p>hi</p>"},
		{"noext", "%PDF-1.4"},
	}
	for _, c := range bad {
		if _, err := checkStudyGuide(c.name, []byte(c.body)); err == nil {
			t.Errorf("%s should be refused", c.name)
		}
	}
}
