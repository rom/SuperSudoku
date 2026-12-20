package web

import (
	"io/fs"
	"testing"
)

// Every module the client imports must be embedded, including the art
// helpers whose names start with "_" (skipped by a plain go:embed).
func TestEmbeddedClient(t *testing.T) {
	for _, p := range []string{
		"index.html", "js/main.js", "js/ui.js", "js/cinema.js", "js/board.js", "js/audio.js", "js/sudoku.js",
		"js/art/chars/_kitA.js", "js/art/chars/_kitB.js", "js/art/chars/_kitBoss.js",
		"js/art/scenes/_kitA.js", "js/art/scenes/_kitB.js",
		"i18n/en.json", "i18n/sv.json",
	} {
		if _, err := fs.Stat(FS(), p); err != nil {
			t.Errorf("%s not embedded: %v", p, err)
		}
	}
	if _, err := fs.Stat(FS(), "dev"); err == nil {
		t.Error("dev/ must not be embedded")
	}
}
