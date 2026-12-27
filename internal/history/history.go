// Package history keeps the list of finished conversions (per kind audio/video, the last Max entries) in the config folder.
package history

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"

	"github.com/p5lukas/p5converter/internal/build"
)

// Max is the number of entries kept per world; older ones drop out.
const Max = 100

type Check struct {
	Name string `json:"name"`
	OK   bool   `json:"ok"`
	Note string `json:"note"`
}

// Entry is one finished job (status: done, error, canceled, skipped).
type Entry struct {
	ID      string    `json:"id"`
	Batch   string    `json:"batch,omitempty"` // Album: gemeinsame Kennung der Lieder eines Starts (nur Audio)
	Kind    string    `json:"kind"`            // audio | video
	Name    string    `json:"name"`
	Input   string    `json:"input"`
	Output  string    `json:"output"`
	Status  string    `json:"status"`
	Ended   time.Time `json:"ended"`
	Seconds int       `json:"seconds"` // running time
	SizeIn  int64     `json:"sizeIn"`
	SizeOut int64     `json:"sizeOut"`
	Backend string    `json:"backend,omitempty"`
	Encoder string    `json:"encoder,omitempty"`
	Decoder string    `json:"decoder,omitempty"`
	// EncoderOK/DecoderOK: ffmpeg itself confirmed the hardware encoder/decoder (the green check marks)
	EncoderOK bool     `json:"encoderOk,omitempty"`
	DecoderOK bool     `json:"decoderOk,omitempty"`
	Error     string   `json:"error,omitempty"`
	Warnings  []string `json:"warnings,omitempty"`
	// Where: where each step ran (CPU or hardware); Fallbacks: every time a planned way did not work and another one was taken;
	// Enhance: what the picture options decided for this file.
	Where     []build.Place `json:"where,omitempty"`
	Fallbacks []string      `json:"fallbacks,omitempty"`
	Enhance   []string      `json:"enhance,omitempty"`
	Checks    []Check       `json:"checks,omitempty"`
	CheckBad  bool          `json:"checkFailed,omitempty"`
	Cmd       string        `json:"cmd,omitempty"` // only kept for errors
	Log       []string      `json:"log,omitempty"` // only kept for errors (last lines)
}

type Store struct {
	mu         sync.Mutex
	file       string
	persistent bool
	items      map[string][]Entry // per kind, newest first
}

// Open loads the history from dir/history.json. dir == "" or not writable: it stays in memory only.
func Open(dir string, persistent bool) *Store {
	s := &Store{items: map[string][]Entry{"audio": nil, "video": nil}, persistent: persistent && dir != ""}
	if s.persistent {
		s.file = filepath.Join(dir, "history.json")
		if b, err := os.ReadFile(s.file); err == nil {
			var m map[string][]Entry
			if json.Unmarshal(b, &m) == nil {
				for k, v := range m {
					if k == "audio" || k == "video" {
						if len(v) > Max {
							v = v[:Max]
						}
						s.items[k] = v
					}
				}
			}
		}
	}
	return s
}

func (s *Store) Persistent() bool { return s.persistent }

// Add puts e at the top of its world's list and drops entries beyond Max.
func (s *Store) Add(e Entry) {
	if e.Kind != "audio" && e.Kind != "video" {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	l := append([]Entry{e}, s.items[e.Kind]...)
	if len(l) > Max {
		l = l[:Max]
	}
	s.items[e.Kind] = l
	s.saveLocked()
}

// List returns a copy of one kind's entries, newest first; kind "all" (or empty) merges both kinds, newest first (at most 2×Max entries).
func (s *Store) List(kind string) []Entry {
	s.mu.Lock()
	defer s.mu.Unlock()
	if kind == "all" || kind == "" {
		all := append(append([]Entry{}, s.items["video"]...), s.items["audio"]...)
		sort.SliceStable(all, func(i, j int) bool { return all[i].Ended.After(all[j].Ended) })
		if len(all) > 2*Max {
			all = all[:2*Max]
		}
		return all
	}
	return append([]Entry{}, s.items[kind]...)
}

// Clear empties one kind's history; kind "all" (or empty) empties both.
func (s *Store) Clear(kind string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch kind {
	case "audio", "video":
		s.items[kind] = nil
	case "all", "":
		s.items["audio"], s.items["video"] = nil, nil
	default:
		return
	}
	s.saveLocked()
}

func (s *Store) saveLocked() {
	if !s.persistent {
		return
	}
	b, err := json.Marshal(s.items)
	if err != nil {
		return
	}
	tmp := s.file + ".tmp"
	if os.WriteFile(tmp, b, 0o644) == nil {
		os.Rename(tmp, s.file)
	}
}
