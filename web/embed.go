// Package web embeds the browser client.
//
// Everything the browser needs is listed below; the dev/ directory
// (component preview pages) and test/ (Node tests) are deliberately not
// embedded. js is embedded with "all:" because the art modules share
// helpers in files whose names start with "_".
package web

import (
	"embed"
	"io/fs"
)

//go:embed index.html manifest.webmanifest favicon.svg css all:js i18n fonts
var files embed.FS

// FS returns the client files rooted at the web directory.
func FS() fs.FS { return files }
