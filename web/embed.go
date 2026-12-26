// Package web embeds the single-page UI.
package web

import "embed"

//go:embed index.html app.js info.js settings.js auth.js icons.js rename.js flow.js trkplan.js tracks.js tracks-rules.js verify.js quality.js crf.js convert.js convert-tracks.js library.js bench.js lossless.js enhance.js statschart.js wizard.js clip.js rain.js logs.js history.js style.css favicon.ico favicon-32.png favicon-48.png icon.png icon-192.png icon-512.png apple-touch-icon.png img
var FS embed.FS
