package jobs

import (
	"context"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/hw"
)

func TestAttemptsWithPictureFilters(t *testing.T) {
	m := &Manager{}
	mk := func(backend string, e build.Enhance) *Job {
		return &Job{Kind: "video", req: &Request{Kind: "video", Video: build.VideoOpts{Codec: "hevc", Backend: backend, HWDecode: true, Enhance: e}}}
	}
	// without filters: the all-on-GPU attempt comes first
	if a := m.attemptsFor(mk("qsv", build.Enhance{})); len(a) != 3 || a[0].mode != "full" {
		t.Errorf("ohne Filter: %+v", a)
	}
	// with filters: no all-on-GPU attempt, frames come back first
	a := m.attemptsFor(mk("qsv", build.Enhance{Denoise: "light"}))
	if len(a) != 2 || a[0].mode != "download" || !a[0].hwdec || a[1].hwdec {
		t.Errorf("mit Filter: %+v", a)
	}
	// the CPU keeps its single attempt
	if a := m.attemptsFor(mk("cpu", build.Enhance{Denoise: "light"})); len(a) != 1 {
		t.Errorf("cpu: %+v", a)
	}
}

// A real job with picture options: the black bars are measured per file, cut, and the job says what it did.
func TestJobWithPictureOptions(t *testing.T) {
	real, _, _ := testMedia(t)
	dir := t.TempDir()
	src := filepath.Join(dir, "balken.mkv")
	if out, err := exec.Command(real.FFmpeg, "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=12:size=640x360:rate=12",
		"-vf", "drawbox=0:0:640:50:black:fill,drawbox=0:310:640:50:black:fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", src).CombinedOutput(); err != nil {
		t.Fatalf("%v %s", err, out)
	}
	m := New(real, hw.NewSampler(), 1)
	m.Submit(&Request{Kind: "video", Items: []Item{{Path: src}}, Output: OutputOpts{Exists: "rename", VerifyTracks: true},
		Video: build.VideoOpts{Container: "mkv", Codec: "hevc", Backend: "cpu", CRF: 35, Preset: "ultrafast",
			Enhance: build.Enhance{Fine: "film", Crop: true, Deint: "auto", Denoise: "light", Deband: true}}})
	js := waitJobs(m, 1, func(j Job) bool { return j.Status == "done" || j.Status == "error" })
	if len(js) != 1 || js[0].Status != "done" {
		t.Fatalf("Auftrag: %+v", js)
	}
	if len(js[0].Enhance) != 2 || !strings.Contains(js[0].Enhance[0], "640×260") {
		t.Errorf("Hinweise: %v", js[0].Enhance)
	}
	info, err := real.Probe(context.Background(), js[0].Output)
	if err != nil {
		t.Fatal(err)
	}
	if v := info.FirstVideo(); v == nil || v.Height != 260 || v.BitDepth != 10 {
		t.Errorf("Ausgabe: %+v", v)
	}
}
