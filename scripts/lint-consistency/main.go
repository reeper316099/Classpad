// Command lint-consistency checks the web interface's source for the things that make an app feel
// unfinished: colors outside the token file, corner radii off the scale, debug leftovers, placeholder
// or "undefined" text a user could see, and icon-only buttons with no accessible name.
//
//	go run ./scripts/lint-consistency [-strict] [-root apps/web/src]
//
// It prints one line per finding (path:line: rule: message). It exits 0 unless -strict is given, so
// CI can show warnings first and become blocking once the code is clean. Add `lint-ok` in a comment
// on the same line to accept a finding on purpose (and say why).
package main

import (
	"flag"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

type finding struct {
	path string
	line int
	rule string
	msg  string
}

var (
	reHex    = regexp.MustCompile(`#[0-9a-fA-F]{6}\b`)
	reRadius = regexp.MustCompile(`(?:border-radius:\s*|borderRadius:\s*)(\d+(?:\.\d+)?)(px|%)?`)
	reDebug  = regexp.MustCompile(`\bconsole\.(log|debug|info)\(`)
	// text between tags, or the first argument of toast(), that a user would read
	reJSXText  = regexp.MustCompile(`>[^<>{}]*\b(TODO|FIXME|lorem ipsum|undefined|NaN)\b[^<>{}]*<`)
	reToast    = regexp.MustCompile("toast\\(\\s*[`'\"][^`'\"]*\\b(undefined|null|NaN|TODO|FIXME)\\b")
	reIconBtn  = regexp.MustCompile(`(?s)<button\b((?:[^>]|=>)*)>\s*<Icon\b[^>]*/>\s*</button>`)
	radiusFine = map[string]bool{"0": true, "2": true, "3": true, "4": true, "6": true, "8": true, "12": true}
)

func main() {
	strict := flag.Bool("strict", false, "exit 1 when anything is found")
	root := flag.String("root", "apps/web/src", "folder to check")
	flag.Parse()

	var found []finding
	err := filepath.WalkDir(*root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		slash := filepath.ToSlash(p)
		if d.IsDir() {
			if d.Name() == "node_modules" || d.Name() == "dev" {
				return filepath.SkipDir // dev/ holds the component gallery, which is not shipped
			}
			return nil
		}
		ext := filepath.Ext(p)
		if ext != ".css" && ext != ".ts" && ext != ".tsx" {
			return nil
		}
		base := filepath.Base(p)
		if strings.Contains(base, ".test.") || strings.HasSuffix(base, ".d.ts") {
			return nil
		}
		data, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		text := string(data)
		tokens := base == "tokens.css" || strings.HasSuffix(slash, "lib/color.ts")
		for i, line := range strings.Split(text, "\n") {
			if strings.Contains(line, "lint-ok") {
				continue
			}
			n := i + 1
			if !tokens && reHex.MatchString(line) {
				found = append(found, finding{slash, n, "color", "hard-coded color; use a token (var(--...)) or lib/color.ts"})
			}
			for _, m := range reRadius.FindAllStringSubmatch(line, -1) {
				if m[2] != "%" && !radiusFine[m[1]] {
					found = append(found, finding{slash, n, "radius", m[1] + "px is off the scale (4, 6, 8, 12); use var(--radius-*)"})
				}
			}
			if ext != ".css" {
				if reDebug.MatchString(line) {
					found = append(found, finding{slash, n, "debug", "console.log/debug/info left in"})
				}
				if reJSXText.MatchString(line) || reToast.MatchString(line) {
					found = append(found, finding{slash, n, "text", "placeholder or undefined text a user could see"})
				}
			}
		}
		if ext == ".tsx" {
			for _, m := range reIconBtn.FindAllStringSubmatchIndex(text, -1) {
				attrs := text[m[2]:m[3]]
				if !strings.Contains(attrs, "aria-label") && !strings.Contains(attrs, "aria-labelledby") {
					line := strings.Count(text[:m[0]], "\n") + 1
					found = append(found, finding{slash, line, "a11y", "icon-only button has no aria-label"})
				}
			}
		}
		return nil
	})
	if err != nil {
		fmt.Fprintln(os.Stderr, "✖", err)
		os.Exit(2)
	}
	sort.Slice(found, func(i, j int) bool {
		if found[i].path != found[j].path {
			return found[i].path < found[j].path
		}
		return found[i].line < found[j].line
	})
	for _, f := range found {
		fmt.Printf("%s:%d: %s: %s\n", f.path, f.line, f.rule, f.msg)
	}
	if len(found) == 0 {
		fmt.Println("✔ consistency lint: nothing to fix")
		return
	}
	fmt.Printf("\n%d finding(s)\n", len(found))
	if *strict {
		os.Exit(1)
	}
}
