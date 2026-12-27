package server

import (
	"context"
	"encoding/json"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/prefilter"
)

// plan answers, before anything is started: where does each step of this conversion run (CPU or hardware) and why. It builds the
// same plan the job runner builds (same code), for the first file of the selection and the options on the page. Nothing is started.
func (s *Server) plan(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path  string          `json:"path"`
		Video build.VideoOpts `json:"video"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<17)).Decode(&req); err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	p := filepath.Clean(req.Path)
	if !s.allowed(p) {
		httpErr(w, 403, "Pfad nicht erlaubt")
		return
	}
	v := req.Video
	if v.Codec == "copy" || v.Codec == "" {
		writeJSON(w, map[string]any{"where": []build.Place{}, "cpu": []build.Place{}, "warnings": []string{}, "copy": true})
		return
	}
	if err := v.Enhance.Validate(); err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	if v.Backend == "" {
		v.Backend = "cpu"
	}
	if v.Backend != "cpu" {
		res := s.Det.Result()
		found := false
		for _, b := range res.Backends {
			if b.ID == v.Backend && b.Codecs[v.Codec] {
				found = true
				if v.Backend == "vaapi" && v.VaapiDevice == "" {
					v.VaapiDevice = b.Device
				}
				useDetected(&v, b)
			}
		}
		if !found {
			httpErr(w, 400, "Dieser Encoder ist auf diesem System nicht nutzbar")
			return
		}
	}
	ctx, cancel := context.WithTimeout(r.Context(), 100*time.Second)
	defer cancel()
	info, err := s.Tools.Probe(ctx, p)
	if err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	notes := prefilter.Resolve(ctx, s.Tools, p, info, &v)
	// the first run tries the whole chain on the hardware; BuildVideo moves to "download" by itself when a filter needs the CPU
	v.HWDecodeMode = ""
	v.PlanOnly = false // the file was looked at: real per-file values are in place now
	pl, err := build.BuildVideo(info, v, build.Overrides{}, p, filepath.Join(filepath.Dir(p), "plan.mkv"))
	if err != nil {
		httpErr(w, 400, err.Error())
		return
	}
	writeJSON(w, map[string]any{
		"where": pl.Where, "cpu": build.CPUSteps(pl.Where, v.Backend), "warnings": pl.Warnings, "notes": notes,
		"backend": pl.Backend, "encoder": pl.Encoder, "hwDecode": v.HWDecode && v.Backend != "cpu",
		"gpuFilters": strings.Join(v.GPUFilters, ","),
	})
}
