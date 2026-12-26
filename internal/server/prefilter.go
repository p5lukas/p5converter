package server

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/prefilter"
)

// enhanceAvail tells the UI which picture options this ffmpeg can do (an option whose filter is missing is not offered).
// missingFilters names the filters of e that this ffmpeg lacks. When the list of filters could not be read at all, nothing is
// reported missing: ffmpeg itself then says so with its own message, instead of every option being refused for good.
func (s *Server) missingFilters(e build.Enhance) []string {
	if len(s.flt) == 0 {
		return nil
	}
	return e.Missing(s.flt)
}

func (s *Server) enhanceAvail() map[string]bool {
	ok := func(e build.Enhance) bool { return len(s.missingFilters(e)) == 0 }
	return map[string]bool{
		"crop":         ok(build.Enhance{Crop: true}),
		"deint":        ok(build.Enhance{Deint: "auto"}),
		"denoise":      ok(build.Enhance{Denoise: "light"}),
		"denoiseStark": ok(build.Enhance{Denoise: "strong"}),
		"deband":       ok(build.Enhance{Deband: true}),
		"tonemap":      ok(build.Enhance{Tonemap: true}),
	}
}

// prefilterAnalyze looks at one file: black bars, interlacing / telecine, HDR (a few seconds of work, cached per file).
func (s *Server) prefilterAnalyze(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path string `json:"path"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	p := filepath.Clean(req.Path)
	if !s.allowed(p) {
		httpErr(w, 403, "Pfad nicht erlaubt")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 100*time.Second)
	defer cancel()
	info, err := s.Tools.Probe(ctx, p)
	if err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	if info.FirstVideo() == nil {
		httpErr(w, 400, "keine Videospur gefunden")
		return
	}
	writeJSON(w, prefilter.Analyze(ctx, s.Tools, p, info))
}

// previewSem: at most two test frames at once (a "strong" denoise on a big file keeps a core busy for seconds).
var previewSem = make(chan struct{}, 2)

// prefilterPreview renders ONE frame of the person's own file twice, as it is and with the chosen picture options (same filters and
// order as the conversion), so the effect can be judged before a long job. Several frames run through the filters and the last one
// is kept, because temporal denoise and deinterlacing need earlier frames. Answer: two JPEGs as data URLs.
func (s *Server) prefilterPreview(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path    string        `json:"path"`
		At      float64       `json:"at"`   // position in the file, 0..1
		Zoom    bool          `json:"zoom"` // enlarge the middle third (makes noise, bands and combs visible)
		Enhance build.Enhance `json:"enhance"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	p := filepath.Clean(req.Path)
	if !s.allowed(p) {
		httpErr(w, 403, "Pfad nicht erlaubt")
		return
	}
	if err := req.Enhance.Validate(); err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	if miss := s.missingFilters(req.Enhance); len(miss) > 0 {
		httpErr(w, 400, "Dein ffmpeg kann das nicht: Filter fehlt ("+strings.Join(miss, ", ")+")")
		return
	}
	select {
	case previewSem <- struct{}{}:
		defer func() { <-previewSem }()
	case <-r.Context().Done():
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 120*time.Second)
	defer cancel()
	info, err := s.Tools.Probe(ctx, p)
	if err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	vs := info.FirstVideo()
	if vs == nil {
		httpErr(w, 400, "keine Videospur gefunden")
		return
	}
	o := build.VideoOpts{Codec: "hevc", Enhance: req.Enhance}
	notes := prefilter.Resolve(ctx, s.Tools, p, info, &o)
	chain, more := build.PreviewFilters(o.Enhance, vs)
	notes = append(notes, more...)
	at := req.At
	if at < 0 || at > 1 {
		at = 0.4
	}
	dir, err := os.MkdirTemp("", "p5c-preview-")
	if err != nil {
		httpErr(w, 500, err.Error())
		return
	}
	defer os.RemoveAll(dir)
	show := "scale='min(960,iw)':-2:flags=lanczos"
	if req.Zoom {
		show = "scale='min(1920,iw)':-2:flags=lanczos,crop=iw/3:ih/3:iw/3:ih/3,scale=iw*2:ih*2:flags=neighbor"
	}
	render := func(name string, vf []string, frames int) (string, error) {
		out := filepath.Join(dir, name)
		args := []string{"-ss", fmt.Sprintf("%.2f", info.Duration*at), "-i", p, "-an", "-sn", "-vf", strings.Join(append(vf, show), ","),
			"-frames:v", fmt.Sprint(frames), "-q:v", "3", "-update", "1", out}
		if _, err := s.ffmpegRun(ctx, args...); err != nil {
			return "", err
		}
		b, err := os.ReadFile(out)
		if err != nil {
			return "", err
		}
		return "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(b), nil
	}
	before, err := render("before.jpg", nil, 1)
	if err != nil {
		httpErr(w, 500, "Vorschau (Original): "+err.Error())
		return
	}
	frames := 1
	if o.Enhance.Denoise != "" || o.Enhance.DeintMode != "" {
		frames = 12
	}
	after, err := render("after.jpg", chain, frames)
	if err != nil {
		httpErr(w, 500, "Vorschau (mit Einstellungen): "+err.Error())
		return
	}
	writeJSON(w, map[string]any{"before": before, "after": after, "notes": notes})
}

// fineInfo gives the UI the values of the x265 bundles (placeholders in the professional mode: one source of truth).
func fineInfo() map[string]any {
	out := map[string]any{}
	for _, n := range build.FineNames() {
		params, tune := build.FineBundle(n)
		out[n] = map[string]any{"params": params, "tune": tune}
	}
	return out
}
