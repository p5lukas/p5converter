package prefilter

import (
	"context"
	"os/exec"
	"path/filepath"
	"testing"

	"github.com/p5lukas/p5converter/internal/build"
	"github.com/p5lukas/p5converter/internal/ffmpeg"
)

func tools(t *testing.T) ffmpeg.Tools {
	t.Helper()
	tl, err := ffmpeg.Locate("")
	if err != nil {
		t.Skip("ffmpeg nicht installiert")
	}
	return tl
}

func mk(t *testing.T, tl ffmpeg.Tools, out string, args ...string) *ffmpeg.Info {
	t.Helper()
	if b, err := exec.Command(tl.FFmpeg, append([]string{"-hide_banner", "-v", "error", "-y"}, append(args, out)...)...).CombinedOutput(); err != nil {
		t.Fatalf("ffmpeg: %v\n%s", err, b)
	}
	info, err := tl.Probe(context.Background(), out)
	if err != nil {
		t.Fatal(err)
	}
	return info
}

func TestDetectCrop(t *testing.T) {
	tl := tools(t)
	d := t.TempDir()
	bars := filepath.Join(d, "bars.mp4")
	info := mk(t, tl, bars, "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=12", "-vf", "drawbox=0:0:640:50:black:fill,drawbox=0:310:640:50:black:fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an")
	c := DetectCrop(context.Background(), tl, bars, info)
	if !c.Found || c.Rect != "640:260:0:50" || c.Top != 50 || c.Bottom != 50 || c.Left != 0 || c.Saved < 25 || c.Saved > 30 {
		t.Errorf("Ränder oben/unten: %+v", c)
	}
	side := filepath.Join(d, "side.mp4")
	info = mk(t, tl, side, "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=12", "-vf", "drawbox=0:0:80:360:black:fill,drawbox=560:0:80:360:black:fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an")
	c = DetectCrop(context.Background(), tl, side, info)
	if !c.Found || c.Left != 80 || c.Right != 80 || c.Top != 0 {
		t.Errorf("Ränder links/rechts: %+v", c)
	}
	plain := filepath.Join(d, "plain.mp4")
	info = mk(t, tl, plain, "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an")
	if c = DetectCrop(context.Background(), tl, plain, info); c.Found {
		t.Errorf("ohne Ränder: %+v", c)
	}
	// a nearly black film must not be cut down to nothing
	dark := filepath.Join(d, "dark.mp4")
	info = mk(t, tl, dark, "-f", "lavfi", "-i", "color=c=black:s=640x360:r=24:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an")
	if c = DetectCrop(context.Background(), tl, dark, info); c.Found {
		t.Errorf("schwarzer Film: %+v", c)
	}
}

func TestDetectScan(t *testing.T) {
	tl := tools(t)
	d := t.TempDir()
	cases := []struct {
		name string
		args []string
		want string
	}{
		{"progressiv", []string{"-f", "lavfi", "-i", "testsrc=s=640x360:r=24:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an"}, "progressive"},
		// idet takes fine synthetic patterns for combing; the file says "progressive", so nothing is changed
		{"progressiv-testbild", []string{"-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an"}, "unsure"},
		{"interlaced", []string{"-f", "lavfi", "-i", "testsrc2=s=640x360:r=50:d=12", "-vf", "tinterlace=mode=interleave_top,fieldorder=tff", "-r", "25", "-c:v", "libx264", "-flags", "+ildct+ilme", "-pix_fmt", "yuv420p", "-an"}, "interlaced"},
		{"telecine", []string{"-f", "lavfi", "-i", "testsrc2=s=640x360:r=24000/1001:d=12", "-vf", "telecine=pattern=23", "-c:v", "libx264", "-flags", "+ildct+ilme", "-pix_fmt", "yuv420p", "-an"}, "telecine"},
	}
	for _, c := range cases {
		out := filepath.Join(d, c.name+".mp4")
		info := mk(t, tl, out, c.args...)
		if s := DetectScan(context.Background(), tl, out, info); s.Kind != c.want {
			t.Errorf("%s: %+v", c.name, s)
		}
	}
}

func TestResolveAndCache(t *testing.T) {
	tl := tools(t)
	d := t.TempDir()
	f := filepath.Join(d, "bars.mp4")
	info := mk(t, tl, f, "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=12", "-vf", "drawbox=0:0:640:50:black:fill,drawbox=0:310:640:50:black:fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an")
	o := build.VideoOpts{Codec: "hevc", Enhance: build.Enhance{Crop: true, Deint: "auto", CropRect: "stale", DeintMode: "stale"}}
	notes := Resolve(context.Background(), tl, f, info, &o)
	if o.Enhance.CropRect != "640:260:0:50" || o.Enhance.DeintMode != "" || len(notes) != 2 {
		t.Errorf("Resolve: %+v %v", o.Enhance, notes)
	}
	// nothing asked, nothing measured, stale values are cleared
	o = build.VideoOpts{Codec: "hevc", Enhance: build.Enhance{CropRect: "1:1:0:0", DeintMode: "bwdif"}}
	if n := Resolve(context.Background(), tl, f, info, &o); n != nil || o.Enhance.CropRect != "" || o.Enhance.DeintMode != "" {
		t.Errorf("ohne Wunsch: %+v %v", o.Enhance, n)
	}
	// copy does not measure
	o = build.VideoOpts{Codec: "copy", Enhance: build.Enhance{Crop: true}}
	if n := Resolve(context.Background(), tl, f, info, &o); n != nil || o.Enhance.CropRect != "" {
		t.Errorf("copy: %+v %v", o.Enhance, n)
	}
}

func TestAnalyzeHDR(t *testing.T) {
	tl := tools(t)
	f := filepath.Join(t.TempDir(), "hdr.mkv")
	info := mk(t, tl, f, "-f", "lavfi", "-i", "testsrc2=s=320x180:r=24:d=12", "-vf", "format=yuv420p10le", "-c:v", "libx265", "-crf", "30", "-preset", "ultrafast",
		"-x265-params", "colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:log-level=error", "-an")
	r := Analyze(context.Background(), tl, f, info)
	if !r.HDR || r.Transfer != "smpte2084" || r.Width != 320 {
		t.Errorf("HDR: %+v", r)
	}
}
