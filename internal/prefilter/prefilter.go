// Package prefilter looks at a video file and tells what its picture would profit from: black bars to cut, interlacing or telecine
// to remove, HDR to convert. It only measures (short ffmpeg runs over a few spots of the file); build turns the result into filters.
package prefilter

import (
	"context"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"sync"
	"time"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/ffmpeg"
	"github.com/p5lukas/p5converter/internal/proc"
)

// Crop is the black-bar finding for one file.
type Crop struct {
	Found   bool   `json:"found"`
	Rect    string `json:"rect"` // "w:h:x:y"
	W       int    `json:"w"`
	H       int    `json:"h"`
	X       int    `json:"x"`
	Y       int    `json:"y"`
	Top     int    `json:"top"`
	Bottom  int    `json:"bottom"`
	Left    int    `json:"left"`
	Right   int    `json:"right"`
	Saved   int    `json:"saved"` // share of the picture area that goes away, in percent
	Samples int    `json:"samples"`
}

// Scan is the interlace finding: progressive | interlaced | telecine | unsure.
type Scan struct {
	Kind        string  `json:"kind"`
	Interlaced  float64 `json:"interlaced"`  // share of frames that look interlaced (0..1)
	Repeated    float64 `json:"repeated"`    // share of frames with a repeated field (telecine sign)
	Frames      int     `json:"frames"`      // frames looked at
	TaggedField string  `json:"taggedField"` // what the file claims (progressive, tt, bb …)
}

// Report is everything the UI shows for one file.
type Report struct {
	Crop Crop `json:"crop"`
	Scan Scan `json:"scan"`
	HDR  bool `json:"hdr"`
	// Transfer is the colour transfer tag of the file (smpte2084, arib-std-b67, bt709 …).
	Transfer string `json:"transfer"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
}

var (
	cropRe = regexp.MustCompile(`crop=(\d+):(\d+):(\d+):(\d+)`)
	idetMF = regexp.MustCompile(`Multi frame detection: TFF:\s*(\d+)\s+BFF:\s*(\d+)\s+Progressive:\s*(\d+)\s+Undetermined:\s*(\d+)`)
	idetRF = regexp.MustCompile(`Repeated Fields: Neither:\s*(\d+)\s+Top:\s*(\d+)\s+Bottom:\s*(\d+)`)
)

// spots are the places of the file (share of the duration) that are looked at; the start and end are skipped (logos, credits).
func spots(dur float64) []float64 {
	if dur <= 0 {
		return []float64{0}
	}
	if dur < 60 {
		return []float64{dur * 0.2, dur * 0.5, dur * 0.8}
	}
	return []float64{dur * 0.1, dur * 0.3, dur * 0.5, dur * 0.7, dur * 0.9}
}

func run(ctx context.Context, t ffmpeg.Tools, args ...string) (string, error) {
	cctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	cmd := proc.CommandContext(cctx, t.FFmpeg, append([]string{"-hide_banner", "-nostdin", "-v", "info"}, args...)...)
	b, err := cmd.CombinedOutput()
	return string(b), err
}

// DetectCrop measures the black bars at several spots and cuts only what is black everywhere (the union of the picture areas),
// so a dark scene cannot make the cut too deep. Small differences (under 1 % of the area) are not worth a cut.
func DetectCrop(ctx context.Context, t ffmpeg.Tools, path string, info *ffmpeg.Info) Crop {
	vs := info.FirstVideo()
	if vs == nil || vs.Width == 0 || vs.Height == 0 {
		return Crop{}
	}
	type rect struct{ w, h, x, y int }
	var mu sync.Mutex
	var rects []rect
	var wg sync.WaitGroup
	for _, at := range spots(info.Duration) {
		wg.Add(1)
		go func(at float64) {
			defer wg.Done()
			out, _ := run(ctx, t, "-ss", fmt.Sprintf("%.2f", at), "-i", path, "-t", "3", "-an", "-sn", "-vf", "cropdetect=limit=24:round=2:reset=0", "-f", "null", "-")
			ms := cropRe.FindAllStringSubmatch(out, -1)
			if len(ms) == 0 {
				return
			}
			m := ms[len(ms)-1] // cropdetect settles; the last line is the sure one
			var r rect
			r.w, _ = strconv.Atoi(m[1])
			r.h, _ = strconv.Atoi(m[2])
			r.x, _ = strconv.Atoi(m[3])
			r.y, _ = strconv.Atoi(m[4])
			mu.Lock()
			rects = append(rects, r)
			mu.Unlock()
		}(at)
	}
	wg.Wait()
	c := Crop{Samples: len(rects)}
	if len(rects) < 2 && len(spots(info.Duration)) > 1 {
		return c // one reading is no proof
	}
	x0, y0, x1, y1 := vs.Width, vs.Height, 0, 0
	for _, r := range rects {
		x0, y0 = min(x0, r.x), min(y0, r.y)
		x1, y1 = max(x1, r.x+r.w), max(y1, r.y+r.h)
	}
	if x1 <= x0 || y1 <= y0 {
		return c
	}
	// even numbers (4:2:0)
	x0, y0 = x0&^1, y0&^1
	x1, y1 = (x1+1)&^1, (y1+1)&^1
	x1, y1 = min(x1, vs.Width), min(y1, vs.Height)
	w, h := x1-x0, y1-y0
	area := float64(w*h) / float64(vs.Width*vs.Height)
	if area > 0.99 || area < 0.4 {
		return c // nothing to cut, or so much that it is surely wrong (a dark film)
	}
	c.Found, c.W, c.H, c.X, c.Y = true, w, h, x0, y0
	c.Rect = fmt.Sprintf("%d:%d:%d:%d", w, h, x0, y0)
	c.Top, c.Bottom, c.Left, c.Right = y0, vs.Height-y1, x0, vs.Width-x1
	c.Saved = int((1-area)*100 + 0.5)
	return c
}

// DetectScan looks at a few seconds from several spots with ffmpeg's idet and decides between progressive, interlaced and telecine.
func DetectScan(ctx context.Context, t ffmpeg.Tools, path string, info *ffmpeg.Info) Scan {
	vs := info.FirstVideo()
	s := Scan{Kind: "unsure"}
	if vs != nil {
		s.TaggedField = vs.FieldOrder
	}
	var mu sync.Mutex
	var tff, bff, prog, rep, tot int
	var wg sync.WaitGroup
	for _, at := range spots(info.Duration) {
		wg.Add(1)
		go func(at float64) {
			defer wg.Done()
			out, _ := run(ctx, t, "-ss", fmt.Sprintf("%.2f", at), "-i", path, "-t", "4", "-an", "-sn", "-vf", "idet", "-f", "null", "-")
			// ffmpeg prints the summary twice (the first, empty one belongs to the probing graph): the last one counts
			mfs, rfs := idetMF.FindAllStringSubmatch(out, -1), idetRF.FindAllStringSubmatch(out, -1)
			if len(mfs) == 0 || len(rfs) == 0 {
				return
			}
			mf, rf := mfs[len(mfs)-1], rfs[len(rfs)-1]
			n := func(s string) int { v, _ := strconv.Atoi(s); return v }
			mu.Lock()
			tff, bff, prog = tff+n(mf[1]), bff+n(mf[2]), prog+n(mf[3])
			rep += n(rf[2]) + n(rf[3])
			tot += n(rf[1]) + n(rf[2]) + n(rf[3])
			mu.Unlock()
		}(at)
	}
	wg.Wait()
	decided := tff + bff + prog
	if decided < 20 || tot < 20 {
		return s
	}
	s.Frames = decided
	s.Interlaced = float64(tff+bff) / float64(decided)
	s.Repeated = float64(rep) / float64(tot)
	// The file's own tag counts: modern interlaced files (H.264/HEVC, broadcast) say so, and a file that says "progressive" must
	// be nearly sure to be called interlaced. An untagged file (old MPEG-2 from DVDs) is judged by the measurement alone.
	need := 0.5
	switch s.TaggedField {
	case "progressive":
		need = 0.95
	case "tt", "bb", "tb", "bt":
		need = 0.3
	}
	switch {
	case s.Repeated > 0.12 && s.Interlaced > 0.15:
		s.Kind = "telecine"
	case s.Interlaced >= need:
		s.Kind = "interlaced"
	case s.Interlaced < 0.1:
		s.Kind = "progressive"
	}
	return s
}

var cache sync.Map // key → Report

type cacheKey struct {
	path string
	size int64
	mod  int64
}

// Analyze measures one file (cached by path, size and modification time, so the card and the job do not measure twice).
func Analyze(ctx context.Context, t ffmpeg.Tools, path string, info *ffmpeg.Info) Report {
	var key cacheKey
	if st, err := os.Stat(path); err == nil {
		key = cacheKey{path, st.Size(), st.ModTime().UnixNano()}
		if v, ok := cache.Load(key); ok {
			return v.(Report)
		}
	}
	r := Report{}
	if vs := info.FirstVideo(); vs != nil {
		r.HDR, r.Transfer, r.Width, r.Height = build.IsHDR(vs), vs.ColorTransfer, vs.Width, vs.Height
	}
	var wg sync.WaitGroup
	wg.Add(2)
	go func() { defer wg.Done(); r.Crop = DetectCrop(ctx, t, path, info) }()
	go func() { defer wg.Done(); r.Scan = DetectScan(ctx, t, path, info) }()
	wg.Wait()
	if ctx.Err() == nil && key.path != "" {
		cache.Store(key, r)
	}
	return r
}

// Resolve fills the per-file parts of the options (crop rectangle, deinterlace mode) and returns short notes about what it decided
// (shown on the job). Only what was asked for is measured.
func Resolve(ctx context.Context, t ffmpeg.Tools, path string, info *ffmpeg.Info, o *build.VideoOpts) []string {
	e := &o.Enhance
	e.CropRect, e.DeintMode = "", ""
	if o.Codec == "copy" || (!e.Crop && e.Deint != "auto") {
		return nil
	}
	r := Analyze(ctx, t, path, info)
	var notes []string
	if e.Crop {
		if r.Crop.Found {
			e.CropRect = r.Crop.Rect
			notes = append(notes, fmt.Sprintf("Schwarze Ränder entfernt: %d×%d statt %d×%d", r.Crop.W, r.Crop.H, r.Width, r.Height))
		} else {
			notes = append(notes, "Keine schwarzen Ränder gefunden – nichts abgeschnitten")
		}
	}
	if e.Deint == "auto" {
		switch r.Scan.Kind {
		case "interlaced":
			e.DeintMode = "bwdif"
			notes = append(notes, "Zeilensprung erkannt – wird entfernt (bwdif)")
		case "telecine":
			e.DeintMode = "ivtc"
			notes = append(notes, "Telecine erkannt – wird zurückgerechnet (23,976 Bilder/s)")
		case "unsure":
			notes = append(notes, "Zeilensprung: Prüfung nicht eindeutig – nichts geändert")
		default:
			notes = append(notes, "Kein Zeilensprung – nichts geändert")
		}
	}
	return notes
}

// Describe is a short German line for the UI about the scan.
func (s Scan) Describe() string {
	switch s.Kind {
	case "interlaced":
		return "Zeilensprung (interlaced)"
	case "telecine":
		return "Telecine (Film als 29,97 Bilder/s)"
	case "progressive":
		return "Vollbilder (progressiv)"
	}
	return "nicht eindeutig"
}
