// Command install-mac builds Classpad from this checkout and installs it as
// /Applications/Classpad.app (macOS).
//
//	go run ./scripts/install-mac [-version 1.2.3] [-dest /Applications]
//
// It builds for this Mac's chip only (the universal build for releases is
// scripts/package-desktop.mjs), assembles the app in a temporary folder, swaps it into place, then
// removes everything it made: the temporary folder, the old copy of the app, build/, the web
// interface copied into cmd/classpad/web and apps/web/dist. Your data folder is never touched. If
// Classpad is running it stops without changing anything.
//
// The only Node step is the web interface itself (Vite), which Go cannot build.
package main

import (
	"flag"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
)

var (
	root, dest, target, staging, work string
	generatedExisted                  = map[string]bool{}
)

func main() {
	version := flag.String("version", "", "version x.y.z shown by macOS (default: the latest git tag)")
	flag.StringVar(&dest, "dest", "/Applications", "folder to install into")
	flag.Parse()
	if runtime.GOOS != "darwin" {
		die("this installs the macOS app; use scripts/package-desktop.mjs elsewhere")
	}
	var err error
	if root, err = os.Getwd(); err != nil || !exists(filepath.Join(root, "cmd/classpad")) {
		die("run this from the Classpad repository folder: go run ./scripts/install-mac")
	}
	home, _ := os.UserHomeDir()
	os.Setenv("PATH", os.Getenv("PATH")+":"+filepath.Join(home, "go/bin"))
	target = filepath.Join(dest, "Classpad.app")
	staging = filepath.Join(dest, ".Classpad-installing.app")

	// ---- checks before anything is built or changed
	if !exists(filepath.Join(root, "node_modules")) {
		die("run `npm ci` first (the web interface needs its packages)")
	}
	for _, tool := range []string{"go", "npx", "npm", "wails3", "codesign", "ditto"} {
		if _, err := exec.LookPath(tool); err != nil {
			if tool == "wails3" {
				die("wails3 is missing: go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0")
			}
			die(tool + " is missing")
		}
	}
	if exec.Command("pgrep", "-x", "Classpad").Run() == nil {
		die("Classpad is running. Quit it, then run this again (nothing was changed).")
	}
	v := *version
	if v == "" {
		out, _ := exec.Command("git", "describe", "--tags", "--abbrev=0").Output()
		v = strings.TrimPrefix(strings.TrimSpace(string(out)), "v")
		if !regexp.MustCompile(`^\d+\.\d+\.\d+$`).MatchString(v) {
			v = "0.0.0"
		}
	}
	if !regexp.MustCompile(`^\d+\.\d+\.\d+$`).MatchString(v) {
		die("version must be x.y.z, got " + v)
	}

	// remember what existed, so cleanup removes only what this run created
	for _, rel := range []string{"build", "apps/web/dist"} {
		generatedExisted[rel] = exists(filepath.Join(root, rel))
	}
	if work, err = os.MkdirTemp("", "classpad-install-"); err != nil {
		die(err.Error())
	}

	if err := install(v); err != nil {
		cleanup()
		die(err.Error())
	}
	cleanup()

	// ---- nothing may be left lying around
	var left []string
	for _, p := range []string{work, staging, filepath.Join(root, "build/classpad")} {
		if exists(p) {
			left = append(left, p)
		}
	}
	left = append(left, strayApps()...)
	if len(left) > 0 {
		die("left over:\n  " + strings.Join(left, "\n  "))
	}
	fmt.Printf("✔ Build files removed; Classpad.app in %s is the only copy.\n", dest)
}

func install(version string) error {
	// the web interface (Vite) and the shared packages it imports
	if err := run(root, nil, "npx", "tsc", "-b"); err != nil {
		return err
	}
	if err := run(root, nil, "npm", "run", "build", "-w", "@classpad/web"); err != nil {
		return err
	}
	web := filepath.Join(root, "cmd/classpad/web")
	if err := emptyDir(web); err != nil {
		return err
	}
	// source maps (12 MB) stay out of an installed build
	if err := copyTree(filepath.Join(root, "apps/web/dist"), web, func(p string) bool { return !strings.HasSuffix(p, ".map") }); err != nil {
		return err
	}

	// the program, for this Mac's chip
	arch := runtime.GOARCH
	bin := filepath.Join(work, "classpad")
	env := []string{"GOARCH=" + arch, "CGO_ENABLED=1", "CGO_CFLAGS=-mmacosx-version-min=13.0", "CGO_LDFLAGS=-mmacosx-version-min=13.0"}
	if err := run(root, env, "go", "build", "-trimpath", "-ldflags=-X main.version="+version+"-local -s -w", "-o", bin, "./cmd/classpad"); err != nil {
		return err
	}

	// the app bundle
	icns := filepath.Join(work, "icon.icns")
	if err := run(root, nil, "wails3", "generate", "icons", "-input", filepath.Join(root, "packaging/icons/icon.png"),
		"-macfilename", icns, "-windowsfilename", filepath.Join(work, "icon.ico")); err != nil {
		return err
	}
	app := filepath.Join(work, "Classpad.app")
	for _, d := range []string{"Contents/MacOS", "Contents/Resources"} {
		if err := os.MkdirAll(filepath.Join(app, d), 0o755); err != nil {
			return err
		}
	}
	if err := copyFile(bin, filepath.Join(app, "Contents/MacOS/Classpad"), 0o755); err != nil {
		return err
	}
	plist, err := os.ReadFile(filepath.Join(root, "packaging/darwin/Info.plist"))
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(app, "Contents/Info.plist"), []byte(strings.ReplaceAll(string(plist), "{{VERSION}}", version)), 0o644); err != nil {
		return err
	}
	if err := copyFile(icns, filepath.Join(app, "Contents/Resources/icon.icns"), 0o644); err != nil {
		return err
	}
	// ad-hoc signature, as in the release build (docs/PACKAGING.md)
	if err := run(root, nil, "codesign", "--force", "--deep", "--sign", "-", app); err != nil {
		return err
	}
	if err := run(root, nil, "codesign", "--verify", "--deep", "--strict", app); err != nil {
		return err
	}

	// swap it in: stage beside the target, move the old one aside, rename into place
	os.RemoveAll(staging)
	if err := run(root, nil, "ditto", app, staging); err != nil {
		return err
	}
	backup := filepath.Join(work, "previous", "Classpad.app")
	if err := os.MkdirAll(filepath.Dir(backup), 0o755); err != nil {
		return err
	}
	hadOld := exists(target)
	if hadOld {
		if err := run(root, nil, "mv", target, backup); err != nil {
			return err
		}
	}
	if err := os.Rename(staging, target); err != nil {
		if hadOld {
			_ = run(root, nil, "mv", backup, target) // put the old one back
		}
		return err
	}
	if err := run(root, nil, "codesign", "--verify", "--deep", "--strict", target); err != nil {
		return err
	}
	fmt.Printf("\n✔ Installed %s (version %s)\n", target, version)
	return nil
}

// cleanup removes what this run made (it is safe to call twice).
func cleanup() {
	os.RemoveAll(work)
	os.RemoveAll(staging)
	for rel, existed := range generatedExisted {
		if !existed {
			os.RemoveAll(filepath.Join(root, rel))
		}
	}
	_ = emptyDir(filepath.Join(root, "cmd/classpad/web"))
	os.Remove(filepath.Join(root, "build/classpad"))
}

// strayApps finds other Classpad app bundles near the repo, the temp folder and the destination.
func strayApps() []string {
	var out []string
	for _, base := range []string{root, os.TempDir(), dest} {
		base0 := strings.Count(filepath.Clean(base), string(filepath.Separator))
		_ = filepath.WalkDir(base, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if d.IsDir() && (d.Name() == "node_modules" || d.Name() == ".git" || strings.Count(p, string(filepath.Separator))-base0 > 4) {
				return filepath.SkipDir
			}
			// real bundles only: WebKit also keeps cache folders called *.app in the temp folder
			if d.IsDir() && strings.HasSuffix(d.Name(), ".app") {
				if strings.Contains(strings.ToLower(p), "classpad") && exists(filepath.Join(p, "Contents/Info.plist")) && p != target {
					out = append(out, p)
				}
				return filepath.SkipDir
			}
			return nil
		})
	}
	return out
}

func run(dir string, env []string, name string, args ...string) error {
	fmt.Printf("$ %s %s\n", name, strings.Join(args, " "))
	c := exec.Command(name, args...)
	c.Dir, c.Stdout, c.Stderr = dir, os.Stdout, os.Stderr
	c.Env = append(os.Environ(), env...)
	if err := c.Run(); err != nil {
		return fmt.Errorf("%s failed: %w", name, err)
	}
	return nil
}

func exists(p string) bool { _, err := os.Lstat(p); return err == nil }

// emptyDir removes everything in dir except README.txt (the placeholder the repo keeps there).
func emptyDir(dir string) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if e.Name() != "README.txt" {
			if err := os.RemoveAll(filepath.Join(dir, e.Name())); err != nil {
				return err
			}
		}
	}
	return nil
}

func copyTree(src, dst string, keep func(string) bool) error {
	return filepath.WalkDir(src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, p)
		out := filepath.Join(dst, rel)
		if d.IsDir() {
			return os.MkdirAll(out, 0o755)
		}
		if !keep(p) {
			return nil
		}
		return copyFile(p, out, 0o644)
	})
}

func copyFile(src, dst string, mode os.FileMode) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, mode)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

func die(msg string) {
	fmt.Fprintln(os.Stderr, "✖ "+msg)
	os.Exit(1)
}
