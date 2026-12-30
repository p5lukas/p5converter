package jobs

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/ffmpeg"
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

// runFakeJob runs one job against a fake ffmpeg (script body decides what fails) and returns the finished job and the calls.
func runFakeJob(t *testing.T, script string, v build.VideoOpts) (Job, []string) {
	t.Helper()
	real, err := ffmpeg.Locate("")
	if err != nil {
		t.Skip("ffmpeg nicht installiert")
	}
	dir := t.TempDir()
	src := filepath.Join(dir, "in.mkv")
	if out, err := exec.Command(real.FFmpeg, "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=1:size=320x240:rate=10", "-c:v", "libx264", src).CombinedOutput(); err != nil {
		t.Fatalf("Testvideo: %v %s", err, out)
	}
	logf := filepath.Join(dir, "calls.log")
	fake := filepath.Join(dir, "ffmpeg")
	body := "#!/bin/sh\necho \"$@\" >> " + logf + "\n" + script + "\nfor a; do last=$a; done\necho x > \"$last\"\nexit 0\n"
	if err := os.WriteFile(fake, []byte(body), 0o755); err != nil {
		t.Fatal(err)
	}
	m := New(ffmpeg.Tools{FFmpeg: fake, FFprobe: real.FFprobe}, hw.NewSampler(), 1)
	m.Submit(&Request{Kind: "video", Items: []Item{{Path: src}}, Video: v, Output: OutputOpts{Dir: filepath.Join(dir, "out"), Exists: "rename"}})
	var j Job
	for i := 0; i < 150; i++ {
		time.Sleep(100 * time.Millisecond)
		if s := m.Snapshot(); len(s) == 1 && (s[0].Status == "done" || s[0].Status == "error") {
			j = s[0]
			break
		}
	}
	b, _ := os.ReadFile(logf)
	return j, strings.Split(strings.TrimSpace(string(b)), "\n")
}

func TestAttemptsWithGPUFilters(t *testing.T) {
	m := &Manager{}
	j := &Job{Kind: "video", req: &Request{Kind: "video", Video: build.VideoOpts{Codec: "hevc", Backend: "qsv", HWDecode: true, GPUFilters: []string{"denoise"}, Enhance: build.Enhance{Denoise: "light"}}}}
	a := m.attemptsFor(j)
	if len(a) != 3 || a[0].mode != "full" || a[1].mode != "download" || a[2].hwdec {
		t.Errorf("Versuche mit GPU-Filtern: %+v", a)
	}
}

// The Quick Sync filter chain is refused: the job steps down to CPU filters, says so, and the plan shows the filter on the CPU.
func TestGPUFilterFallbackIsReported(t *testing.T) {
	v := build.VideoOpts{Container: "mkv", Codec: "hevc", Backend: "qsv", CRF: 24, HWDecode: true, GPUFilters: []string{"denoise"}, Enhance: build.Enhance{Denoise: "light"}}
	j, calls := runFakeJob(t, "case \"$*\" in *vpp_qsv*) echo 'Error initializing filter vpp_qsv' >&2; exit 1;; esac", v)
	if j.Status != "done" {
		t.Fatalf("Status %q, Fehler %q", j.Status, j.Error)
	}
	if len(calls) != 2 || !strings.Contains(calls[0], "denoise=20") || !strings.Contains(calls[1], "hqdn3d") {
		t.Fatalf("Aufrufe: %v", calls)
	}
	if len(j.Fallbacks) != 1 || !strings.Contains(j.Fallbacks[0], "alles auf der Hardware") || !strings.Contains(j.Fallbacks[0], "Filter auf der CPU") || !strings.Contains(j.Fallbacks[0], "vpp_qsv") {
		t.Errorf("Rückfall nicht benannt: %v", j.Fallbacks)
	}
	var found bool
	for _, p := range j.Where {
		if p.Step == "Rauschen mindern" {
			found = true
			if !p.CPU {
				t.Errorf("nach dem Rückfall rechnet die CPU: %+v", p)
			}
		}
	}
	if !found || j.Backend != "qsv" || j.Encoder != "hevc_qsv" {
		t.Errorf("Plan/Encoder: %+v %s %s", j.Where, j.Backend, j.Encoder)
	}
}

// With a software-only option the GPU chain is the same command as "download": it is not run twice, and the fallback text does not
// name a step that never ran.
func TestFallbackSkipsIdenticalAttempt(t *testing.T) {
	v := build.VideoOpts{Container: "mkv", Codec: "hevc", Backend: "qsv", CRF: 24, HWDecode: true, GPUFilters: []string{"denoise"}, Enhance: build.Enhance{Deband: true}}
	j, calls := runFakeJob(t, "case \"$*\" in *-hwaccel*) echo 'no hw' >&2; exit 1;; esac", v)
	if j.Status != "done" {
		t.Fatalf("Status %q, Fehler %q", j.Status, j.Error)
	}
	if len(calls) != 2 || !strings.Contains(calls[0], "hwdownload") || strings.Contains(calls[1], "-hwaccel") {
		t.Fatalf("Aufrufe: %v", calls)
	}
	if len(j.Fallbacks) != 1 || !strings.Contains(j.Fallbacks[0], "weiter mit: Lesen auf der CPU") {
		t.Errorf("Rückfälle: %v", j.Fallbacks)
	}
	if !j.HWDecodeFallback || j.Decoder != "software" {
		t.Errorf("Anzeige: %v %s", j.HWDecodeFallback, j.Decoder)
	}
}
