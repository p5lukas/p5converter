package server

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"

	"github.com/p5lukas/p5converter/internal/logs"
	"github.com/p5lukas/p5converter/internal/lossless"
)

// „Verlustfrei prüfen“ (Audio): auf Knopfdruck wird für gewählte Dateien geprüft, ob sie wirklich verlustfrei sind (echtes FLAC, unversehrt,
// echte Bittiefe, Spektrum ohne MP3/AAC-Abbruch). Es wird nichts verändert und nichts geschrieben; die Analyse selbst steht in internal/lossless.
// Wie die Ordnersuche und der Schnelltest läuft ein Lauf auf dem Server weiter, wenn man die Seite verlässt.

const (
	lossMaxFiles = 500
	lossMaxRuns  = 5
	lossParallel = 2
)

// LossFile ist der Stand einer Datei im Lauf.
type LossFile struct {
	Path     string           `json:"path"`
	Name     string           `json:"name"`
	Status   string           `json:"status"` // wartet | läuft | fertig | fehler
	Progress float64          `json:"progress"`
	Error    string           `json:"error,omitempty"`
	Result   *lossless.Result `json:"result,omitempty"`

	spec *lossless.Spectrum
}

// LossRun ist ein ganzer Lauf.
type LossRun struct {
	ID     string      `json:"id"`
	Status string      `json:"status"` // läuft | fertig | abgebrochen
	Files  []*LossFile `json:"files"`

	cancel context.CancelFunc
}

type lossStore struct {
	mu   sync.Mutex
	seq  int
	runs map[string]*LossRun
	ord  []string
}

func (st *lossStore) snapshot(r *LossRun) *LossRun {
	c := *r
	c.Files = make([]*LossFile, len(r.Files))
	for i, f := range r.Files {
		g := *f
		g.spec = nil
		c.Files[i] = &g
	}
	return &c
}

func (s *Server) lossStart(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths []string `json:"paths"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&req) != nil || len(req.Paths) == 0 {
		httpErr(w, 400, "Keine Dateien angegeben")
		return
	}
	if len(req.Paths) > lossMaxFiles {
		httpErr(w, 400, "Zu viele Dateien auf einmal (höchstens "+strconv.Itoa(lossMaxFiles)+")")
		return
	}
	run := &LossRun{Status: "läuft"}
	for _, p := range req.Paths {
		p = filepath.Clean(p)
		if !s.allowed(p) {
			httpErr(w, 403, "Pfad nicht freigegeben: "+p)
			return
		}
		fi, err := os.Stat(p)
		if err != nil || fi.IsDir() {
			httpErr(w, 404, "Datei nicht gefunden: "+filepath.Base(p))
			return
		}
		run.Files = append(run.Files, &LossFile{Path: p, Name: filepath.Base(p), Status: "wartet"})
	}
	ctx, cancel := context.WithCancel(context.Background())
	run.cancel = cancel
	s.loss.mu.Lock()
	if s.loss.runs == nil {
		s.loss.runs = map[string]*LossRun{}
	}
	s.loss.seq++
	run.ID = strconv.Itoa(s.loss.seq)
	s.loss.runs[run.ID] = run
	s.loss.ord = append(s.loss.ord, run.ID)
	for len(s.loss.ord) > lossMaxRuns {
		old := s.loss.runs[s.loss.ord[0]]
		if old != nil && old.Status == "läuft" {
			break
		}
		delete(s.loss.runs, s.loss.ord[0])
		s.loss.ord = s.loss.ord[1:]
	}
	s.loss.mu.Unlock()
	go s.lossRun(ctx, run)
	writeJSON(w, map[string]string{"id": run.ID})
}

func (s *Server) lossSet(run *LossRun, f func()) {
	s.loss.mu.Lock()
	f()
	s.loss.mu.Unlock()
}

func (s *Server) lossRun(ctx context.Context, run *LossRun) {
	defer run.cancel()
	tools := lossless.Tools{FFmpeg: s.Tools.FFmpeg, FFprobe: s.Tools.FFprobe}
	sem := make(chan struct{}, lossParallel)
	var wg sync.WaitGroup
	for _, f := range run.Files {
		sem <- struct{}{}
		if ctx.Err() != nil {
			<-sem
			break
		}
		wg.Add(1)
		go func(f *LossFile) {
			defer wg.Done()
			defer func() { <-sem }()
			s.lossSet(run, func() { f.Status = "läuft" })
			res, spec, err := lossless.Analyze(ctx, tools, f.Path, func(p float64) { s.lossSet(run, func() { f.Progress = p }) })
			s.lossSet(run, func() {
				switch {
				case ctx.Err() != nil:
					f.Status = "wartet"
				case err != nil:
					f.Status, f.Error = "fehler", err.Error()
					logs.Get("jobs").Warnf("Verlustfrei-Prüfung %s: %v", f.Name, err)
				default:
					f.Status, f.Result, f.spec, f.Progress = "fertig", res, spec, 1
				}
			})
		}(f)
	}
	wg.Wait()
	s.lossSet(run, func() {
		if ctx.Err() != nil {
			run.Status = "abgebrochen"
		} else {
			run.Status = "fertig"
		}
	})
}

func (s *Server) lossGet(w http.ResponseWriter, r *http.Request) {
	s.loss.mu.Lock()
	defer s.loss.mu.Unlock()
	run := s.loss.runs[r.PathValue("id")]
	if run == nil {
		httpErr(w, 404, "Unbekannte Prüfung")
		return
	}
	writeJSON(w, s.loss.snapshot(run))
}

// lossDetail liefert das Spektrogramm einer Datei (groß, deshalb getrennt)
func (s *Server) lossDetail(w http.ResponseWriter, r *http.Request) {
	s.loss.mu.Lock()
	defer s.loss.mu.Unlock()
	run := s.loss.runs[r.PathValue("id")]
	n, err := strconv.Atoi(r.PathValue("n"))
	if run == nil || err != nil || n < 0 || n >= len(run.Files) {
		httpErr(w, 404, "Unbekannte Datei")
		return
	}
	f := run.Files[n]
	if f.spec == nil {
		httpErr(w, 404, "Für diese Datei gibt es kein Spektrogramm")
		return
	}
	writeJSON(w, f.spec)
}

func (s *Server) lossCancel(w http.ResponseWriter, r *http.Request) {
	s.loss.mu.Lock()
	run := s.loss.runs[r.PathValue("id")]
	s.loss.mu.Unlock()
	if run != nil {
		run.cancel()
	}
	writeJSON(w, map[string]bool{"ok": true})
}
